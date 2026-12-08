<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * GotenbergService
 *
 * Client HTTP para a API do Gotenberg (Chromium headless).
 * Encapsula a comunicação multipart para converter HTML em PDF
 * e para fazer o merge de múltiplos PDFs em um único arquivo.
 *
 * Estratégia de Gráficos: O HTML (index.html) e os arquivos PNG
 * dos gráficos são enviados juntos no mesmo request multipart.
 * O Blade referencia os gráficos com <img src="chart_1.png">,
 * e o Chromium interno do Gotenberg resolve essas referências.
 */
class GotenbergService
{
    private string $baseUrl;

    public function __construct()
    {
        $this->baseUrl = rtrim(config('services.gotenberg.url', 'http://gotenberg:3000'), '/');
    }

    /**
     * Converte um HTML em PDF, enviando os arquivos de gráficos
     * como recursos anexos no mesmo request multipart.
     *
     * @param string $htmlContent  Conteúdo HTML da view Blade renderizada.
     * @param array  $chartFiles   Array de ['filename' => 'chart_1.png', 'path' => '/tmp/chart_xxx.png']
     * @param string $orientation  'Landscape' ou 'Portrait'
     * @param string|null $headerHtml  HTML para o cabeçalho nativo do Gotenberg
     * @param string|null $footerHtml  HTML para o rodapé nativo do Gotenberg
     * @return string              Bytes binários do PDF gerado.
     */
    public function htmlToPdf(string $htmlContent, array $chartFiles = [], string $orientation = 'Landscape', ?string $headerHtml = null, ?string $footerHtml = null): string
    {
        $request = Http::timeout(290)->asMultipart();

        // Sempre anexa o HTML principal como index.html
        $request = $request->attach('files', $htmlContent, 'index.html');

        // Anexa cabeçalho e rodapé nativos se fornecidos
        if ($headerHtml) {
            $request = $request->attach('files', $headerHtml, 'header.html');
        }
        if ($footerHtml) {
            $request = $request->attach('files', $footerHtml, 'footer.html');
        }

        // Anexa cada PNG de gráfico para que o Chromium resolva <img src="chart_1.png">
        foreach ($chartFiles as $chart) {
            if (file_exists($chart['path'])) {
                $request = $request->attach('files', file_get_contents($chart['path']), $chart['filename']);
            }
        }

        $response = $request->post("{$this->baseUrl}/forms/chromium/convert/html", [
            'paperOrientation' => $orientation,
            'marginTop'        => '25mm', // Aumentado para o cabeçalho nativo
            'marginBottom'     => '20mm', // Aumentado para o rodapé nativo
            'marginLeft'       => '10mm',
            'marginRight'      => '10mm',
            'printBackground'  => 'true',
        ]);

        if ($response->failed()) {
            Log::error('Gotenberg htmlToPdf falhou', [
                'status'  => $response->status(),
                'body'    => $response->body(),
            ]);
            throw new \RuntimeException('Gotenberg falhou ao converter HTML para PDF. Status: ' . $response->status());
        }

        return $response->body();
    }

    /**
     * Limite seguro de arquivos por chamada HTTP ao Gotenberg,
     * evitando estouro de descritores de arquivo (ulimit -n) e memória.
     */
    public const DEFAULT_MAX_FILES_PER_MERGE = 100;

    /**
     * Faz o merge de múltiplos PDFs em um único arquivo e retorna os bytes.
     * Mantido por compatibilidade; para relatórios grandes prefira mergePdfsToFile().
     *
     * @param array $pdfPaths Array de caminhos absolutos para os PDFs parciais (chunks).
     * @param int   $batchSize Quantidade máxima de PDFs enviados por chamada ao Gotenberg.
     * @return string         Bytes binários do PDF final unificado.
     */
    public function mergePdfs(array $pdfPaths, int $batchSize = self::DEFAULT_MAX_FILES_PER_MERGE): string
    {
        $tempDir = storage_path('app/temp');
        if (!is_dir($tempDir)) {
            mkdir($tempDir, 0775, true);
        }

        $tempOutput = $tempDir . '/merge_out_' . uniqid('', true) . '.pdf';

        try {
            $this->mergePdfsToFile($pdfPaths, $tempOutput, $batchSize);

            $content = file_get_contents($tempOutput);
            if ($content === false) {
                throw new \RuntimeException("Não foi possível ler o PDF final gerado em: {$tempOutput}");
            }

            return $content;
        } finally {
            if (file_exists($tempOutput)) {
                @unlink($tempOutput);
            }
        }
    }

    /**
     * Faz o merge hierárquico (em lotes) de múltiplos PDFs gravando o resultado
     * diretamente em $destinationPath via streaming (sink), sem manter todos os
     * arquivos abertos nem carregar o PDF final inteiro na RAM.
     *
     * @param array  $pdfPaths        Array ordenado de caminhos absolutos dos chunks PDF.
     * @param string $destinationPath Caminho absoluto onde o PDF final será gravado.
     * @param int    $batchSize       Limite máximo de arquivos por requisição ao Gotenberg.
     */
    public function mergePdfsToFile(
        array $pdfPaths,
        string $destinationPath,
        int $batchSize = self::DEFAULT_MAX_FILES_PER_MERGE
    ): void {
        $currentPaths = array_values($pdfPaths);

        if (empty($currentPaths)) {
            throw new \InvalidArgumentException('Nenhum arquivo PDF informado para merge.');
        }

        if ($batchSize < 2) {
            throw new \InvalidArgumentException('O tamanho do lote de merge deve ser no mínimo 2.');
        }

        $destDir = dirname($destinationPath);
        if (!is_dir($destDir)) {
            mkdir($destDir, 0775, true);
        }

        // Caso trivial: apenas 1 chunk, copia diretamente sem acionar o Gotenberg
        if (count($currentPaths) === 1) {
            if (!file_exists($currentPaths[0])) {
                throw new \RuntimeException("Chunk PDF não encontrado para merge: {$currentPaths[0]}");
            }
            if (!copy($currentPaths[0], $destinationPath)) {
                throw new \RuntimeException("Falha ao copiar PDF único para destino: {$destinationPath}");
            }
            return;
        }

        $tempDir = storage_path('app/temp');
        if (!is_dir($tempDir)) {
            mkdir($tempDir, 0775, true);
        }

        $uniquePrefix = 'merge_tmp_' . uniqid('', true);
        $tempFiles = [];
        $round = 0;

        try {
            // Reduz em árvore enquanto houver mais arquivos do que o limite seguro por chamada
            while (count($currentPaths) > $batchSize) {
                $batches = array_chunk($currentPaths, $batchSize);
                $nextRoundPaths = [];

                Log::info('Gotenberg mergePdfsToFile: iniciando rodada intermediária', [
                    'round'          => $round,
                    'total_arquivos' => count($currentPaths),
                    'total_lotes'    => count($batches),
                    'batch_size'     => $batchSize,
                ]);

                foreach ($batches as $batchIndex => $batchPaths) {
                    if (count($batchPaths) === 1) {
                        $nextRoundPaths[] = $batchPaths[0];
                        continue;
                    }

                    $tempOutput = "{$tempDir}/{$uniquePrefix}_r{$round}_b{$batchIndex}.pdf";
                    $tempFiles[] = $tempOutput;

                    $this->mergeSingleBatchToFile($batchPaths, $tempOutput);
                    $nextRoundPaths[] = $tempOutput;
                }

                $currentPaths = $nextRoundPaths;
                $round++;
            }

            // Rodada final: grava diretamente no arquivo de destino
            $this->mergeSingleBatchToFile($currentPaths, $destinationPath);
        } finally {
            foreach ($tempFiles as $tempFile) {
                if (file_exists($tempFile)) {
                    @unlink($tempFile);
                }
            }
        }
    }

    /**
     * Executa uma única chamada multipart ao /forms/pdfengines/merge do Gotenberg
     * gravando a resposta diretamente em $destinationPath.
     */
    protected function mergeSingleBatchToFile(array $pdfPaths, string $destinationPath): void
    {
        $request = Http::timeout(290)->sink($destinationPath)->asMultipart();
        $handles = [];

        try {
            foreach ($pdfPaths as $index => $path) {
                if (!file_exists($path)) {
                    throw new \RuntimeException("Chunk PDF não encontrado para merge: {$path}");
                }

                // Nomes ordenados numericamente para garantir a sequência correta no merge
                $filename = str_pad((string) $index, 5, '0', STR_PAD_LEFT) . '_chunk.pdf';

                $handle = fopen($path, 'r');
                if ($handle === false) {
                    throw new \RuntimeException("Não foi possível abrir o chunk PDF para leitura: {$path}");
                }
                $handles[] = $handle;

                $request = $request->attach('files', $handle, $filename);
            }

            $response = $request->post("{$this->baseUrl}/forms/pdfengines/merge");
        } finally {
            foreach ($handles as $handle) {
                if (is_resource($handle)) {
                    fclose($handle);
                }
            }
        }

        if ($response->failed()) {
            $errorBody = $response->body();

            if (file_exists($destinationPath)) {
                @unlink($destinationPath);
            }

            Log::error('Gotenberg mergeSingleBatchToFile falhou', [
                'status'     => $response->status(),
                'body'       => $errorBody,
                'num_chunks' => count($pdfPaths),
            ]);
            throw new \RuntimeException('Gotenberg falhou ao fazer merge dos PDFs. Status: ' . $response->status());
        }

        if (!file_exists($destinationPath) || filesize($destinationPath) === 0) {
            throw new \RuntimeException("Gotenberg retornou PDF vazio ao fazer merge para: {$destinationPath}");
        }
    }
}
