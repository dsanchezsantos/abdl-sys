<?php

namespace App\Console\Commands;

use App\Jobs\SincronizarPeriodoFeiraJob;
use App\Models\Feira;
use App\Services\NowigoService;
use Carbon\Carbon;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class SincronizarPeriodoFeira extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'feira:sync-periodo
        {feira_id : ID da feira no banco de dados}
        {--inicio= : Data inicial (YYYY-MM-DD ou DD/MM/YYYY)}
        {--fim= : Data final (YYYY-MM-DD ou DD/MM/YYYY)}
        {--dry-run : Apenas consulta a API e exibe quantos registros/páginas existem sem enfileirar}';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Sincroniza em segundo plano (backfill) apenas as vendas de um período específico de uma feira, sem apagar dados existentes.';

    /**
     * Execute the console command.
     */
    public function handle(): int
    {
        $feiraId = (int) $this->argument('feira_id');
        $inicioOpt = $this->option('inicio');
        $fimOpt = $this->option('fim');
        $dryRun = (bool) $this->option('dry-run');

        if (empty($inicioOpt) || empty($fimOpt)) {
            $this->error('Informe --inicio e --fim (ex.: --inicio=2026-11-20 --fim=2026-11-20).');
            return self::FAILURE;
        }

        try {
            $begin = $this->parseDateOption($inicioOpt)->startOfDay();
            $end = $this->parseDateOption($fimOpt)->endOfDay();
        } catch (\Throwable $e) {
            $this->error("Formato de data inválido: {$e->getMessage()}. Use YYYY-MM-DD ou DD/MM/YYYY.");
            return self::FAILURE;
        }

        if ($end->lt($begin)) {
            $this->error('A data final (--fim) não pode ser anterior à data inicial (--inicio).');
            return self::FAILURE;
        }

        $feira = Feira::find($feiraId);
        if (!$feira) {
            $this->error("Feira #{$feiraId} não encontrada.");
            return self::FAILURE;
        }

        $this->info("Feira #{$feira->id} — {$feira->nome}");
        $this->line("Período: {$begin->format('d/m/Y H:i:s')} até {$end->format('d/m/Y H:i:s')}");

        if ($dryRun) {
            $this->comment('Modo --dry-run ativo: consultando página 1 na API Nowigo...');
            try {
                $nowigo = new NowigoService($feira);
                $probe = $nowigo->buscarPagina(1, 100, $begin, $end);
                $pagination = $probe['pagination'] ?? [];
                $totalItems = (int) ($pagination['totalItems'] ?? 0);
                $totalPages = (int) ($pagination['totalPages'] ?? 0);
                $firstDate = $probe['data'][0]['dateHour'] ?? 'N/A';

                $this->info("Total de itens no período: {$totalItems}");
                $this->info("Total de páginas (100/página): {$totalPages}");
                $this->info("Data do primeiro item retornado: {$firstDate}");
                $this->comment('Nenhum job foi enfileirado (--dry-run).');
                return self::SUCCESS;
            } catch (\Throwable $e) {
                $this->error("Erro ao consultar API Nowigo: {$e->getMessage()}");
                return self::FAILURE;
            }
        }

        $dispatched = DB::transaction(function () use ($feiraId, $begin, $end) {
            $locked = Feira::where('id', $feiraId)->lockForUpdate()->first();

            if (!$locked || $locked->is_sincronizando) {
                return false;
            }

            $locked->update([
                'is_sincronizando' => true,
            ]);

            SincronizarPeriodoFeiraJob::dispatch(
                $locked->id,
                $begin->format('Y-m-d H:i:s'),
                $end->format('Y-m-d H:i:s')
            );

            return true;
        });

        if (!$dispatched) {
            $this->warn("A Feira #{$feiraId} já está em processo de sincronização. Aguarde concluir antes de iniciar o backfill.");
            return self::FAILURE;
        }

        $this->info("Backfill enfileirado com sucesso para a Feira #{$feiraId}!");
        $this->line('Acompanhe o progresso no Horizon ou nos logs do worker.');

        return self::SUCCESS;
    }

    protected function parseDateOption(string $value): Carbon
    {
        $value = trim($value);

        if (preg_match('/^\d{2}\/\d{2}\/\d{4}$/', $value)) {
            return Carbon::createFromFormat('d/m/Y', $value);
        }

        return Carbon::parse($value);
    }
}

