<?php

namespace Tests\Unit;

use App\Services\GotenbergService;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class GotenbergServiceMergeTest extends TestCase
{
    protected string $testDir;

    protected function setUp(): void
    {
        parent::setUp();

        $this->testDir = storage_path('app/temp/phpunit_gotenberg_' . uniqid('', true));
        mkdir($this->testDir, 0775, true);
    }

    protected function tearDown(): void
    {
        if (is_dir($this->testDir)) {
            foreach (glob($this->testDir . '/*') ?: [] as $file) {
                @unlink($file);
            }
            @rmdir($this->testDir);
        }

        parent::tearDown();
    }

    public function test_merge_pdfs_to_file_splits_into_hierarchical_batches_and_cleans_temp_files(): void
    {
        // Cria 7 arquivos dummy e força batchSize = 3
        // Rodada 0: [0,1,2] -> tmp0, [3,4,5] -> tmp1, [6] -> carregado direto (2 chamadas)
        // Rodada final: [tmp0, tmp1, 6] -> destino final (1 chamada)
        // Total esperado: 3 chamadas HTTP, nenhuma passando de 3 arquivos
        $chunks = [];
        for ($i = 0; $i < 7; $i++) {
            $path = "{$this->testDir}/chunk_{$i}.pdf";
            file_put_contents($path, "%PDF-1.4 chunk {$i}");
            $chunks[] = $path;
        }

        $callFileCounts = [];

        Http::fake([
            '*/forms/pdfengines/merge' => function (Request $request) use (&$callFileCounts) {
                $parts = $request->data();
                $callFileCounts[] = count($parts);

                return Http::response('%PDF-1.4 merged-batch-' . count($callFileCounts), 200);
            },
        ]);

        $destination = "{$this->testDir}/final.pdf";
        $service = new GotenbergService();
        $service->mergePdfsToFile($chunks, $destination, 3);

        $this->assertFileExists($destination);
        $this->assertEquals('%PDF-1.4 merged-batch-3', file_get_contents($destination));
        $this->assertEquals([3, 3, 3], $callFileCounts);

        // Garante que nenhum arquivo temporário merge_tmp_* sobrou em storage/app/temp
        $leftovers = glob(storage_path('app/temp/merge_tmp_*.pdf')) ?: [];
        $this->assertEmpty($leftovers);
    }

    public function test_merge_pdfs_to_file_copies_single_chunk_without_http_call(): void
    {
        Http::fake();

        $chunk = "{$this->testDir}/only_chunk.pdf";
        file_put_contents($chunk, '%PDF-1.4 single-chunk-content');

        $destination = "{$this->testDir}/final_single.pdf";
        $service = new GotenbergService();
        $service->mergePdfsToFile([$chunk], $destination, 100);

        $this->assertFileExists($destination);
        $this->assertEquals('%PDF-1.4 single-chunk-content', file_get_contents($destination));
        Http::assertNothingSent();
    }
}

