<?php

namespace App\Jobs;

use App\Models\Feira;
use App\Services\NowigoService;
use Carbon\Carbon;
use Illuminate\Bus\Batch;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Throwable;

class SincronizarPeriodoFeiraJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    protected int $feiraId;
    protected string $dateBegin;
    protected string $dateEnd;
    protected ?int $usuarioId;

    /**
     * Create a new job instance.
     */
    public function __construct(
        int $feiraId,
        string $dateBegin,
        string $dateEnd,
        ?int $usuarioId = null
    ) {
        $this->feiraId = $feiraId;
        $this->dateBegin = $dateBegin;
        $this->dateEnd = $dateEnd;
        $this->usuarioId = $usuarioId;
    }

    /**
     * Execute the job.
     */
    public function handle(): void
    {
        $feira = Feira::findOrFail($this->feiraId);
        $begin = Carbon::parse($this->dateBegin);
        $end = Carbon::parse($this->dateEnd);

        try {
            $nowigo = new NowigoService($feira);

            Log::info("Iniciando Backfill de período para a Feira #{$feira->id} ({$begin->format('d/m/Y H:i:s')} até {$end->format('d/m/Y H:i:s')})");

            // 1. Smart Probe (Página 1 do período informado)
            $perPage = 100;
            $page1 = $nowigo->buscarPagina(1, $perPage, $begin, $end);

            $pagination = $page1['pagination'] ?? [];
            $totalItems = (int) ($pagination['totalItems'] ?? 0);
            $totalPages = (int) ($pagination['totalPages'] ?? 0);

            Log::info("Backfill Feira #{$feira->id}: Total de itens no período: {$totalItems}, Páginas: {$totalPages}");

            if ($totalItems === 0 || $totalPages === 0) {
                $feira->update([
                    'is_sincronizando' => false,
                    'ultima_sincronizacao_em' => now(),
                ]);

                Log::info("Backfill Feira #{$feira->id}: Nenhum registro encontrado no período informado.");
                return;
            }

            // Respeita limite de teste configurado em .env, se houver
            $limit = config('services.nowigo.limit_pages');
            if ($limit && $totalPages > $limit) {
                Log::warning("MODO DE TESTE ATIVO: Limitando backfill de {$totalPages} para {$limit} páginas.");
                $totalPages = (int) $limit;
            }

            $usuarioId = $this->usuarioId;

            // 2. Criar Batch na fila sync-nowigo sem apagar vendas já importadas
            $batch = Bus::batch([])
                ->onQueue('sync-nowigo')
                ->name("Backfill Feira #{$feira->id} ({$begin->format('d/m/Y')} a {$end->format('d/m/Y')})")
                ->allowFailures()
                ->then(function (Batch $batch) use ($feira, $usuarioId) {
                    Log::info("Backfill finalizado com SUCESSO para a Feira #{$feira->id}. Recalculando estatísticas...");
                    CalcularEstatisticasFeiraJob::dispatch($feira->id);

                    if ($usuarioId) {
                        $usuario = \App\Models\User::find($usuarioId);
                        if ($usuario) {
                            $usuario->notify(new \App\Notifications\SincronizacaoFeiraNotification($feira, 'sucesso'));
                        }
                    }
                })
                ->catch(function (Batch $batch, Throwable $e) use ($feira) {
                    Log::error("ERRO crítico no backfill da Feira #{$feira->id}: " . $e->getMessage());
                })
                ->finally(function (Batch $batch) use ($feira, $usuarioId) {
                    $statusIntegridade = $batch->hasFailures() ? 'FALHA_PARCIAL' : 'INTEGRO';

                    $feira->update([
                        'is_sincronizando' => false,
                        'ultima_sincronizacao_em' => now(),
                        'status_integridade' => $statusIntegridade,
                    ]);

                    Log::info("Backfill CONCLUÍDO ({$statusIntegridade}) para a Feira #{$feira->id}");

                    if ($statusIntegridade === 'FALHA_PARCIAL' && $usuarioId) {
                        $usuario = \App\Models\User::find($usuarioId);
                        if ($usuario) {
                            $usuario->notify(new \App\Notifications\SincronizacaoFeiraNotification($feira, 'falha_parcial'));
                        }
                    }
                })
                ->dispatch();

            $feira->update(['ultimo_batch_id' => $batch->id]);

            // 3. Enfileiramento em Chunks (Memória Controlada)
            $jobs = [];
            $chunkSize = 50;
            $memoryThreshold = 80 * 1024 * 1024; // 80MB

            for ($i = 1; $i <= $totalPages; $i++) {
                $jobs[] = new ProcessarPaginaVendaJob(
                    $this->feiraId,
                    $i,
                    $perPage,
                    $begin->format('Y-m-d H:i:s'),
                    $end->format('Y-m-d H:i:s')
                );

                if (count($jobs) >= $chunkSize || memory_get_usage(true) > $memoryThreshold) {
                    $batch->add($jobs);
                    $jobs = [];

                    if (function_exists('gc_collect_cycles')) {
                        gc_collect_cycles();
                    }
                }
            }

            if (!empty($jobs)) {
                $batch->add($jobs);
            }
        } catch (Throwable $e) {
            Log::error("FALHA NO BACKFILL (Feira #{$feira->id}): " . $e->getMessage());

            DB::table('erros_integracao')->insert([
                'id_feira' => $this->feiraId,
                'pagina' => 0,
                'payload_recebido' => json_encode([
                    'context' => 'Falha na orquestração do Backfill de período',
                    'inicio' => $this->dateBegin,
                    'fim' => $this->dateEnd,
                ]),
                'mensagem_erro' => "ERRO NO BACKFILL: " . $e->getMessage(),
                'status' => 'PENDENTE',
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            $feira->update([
                'is_sincronizando' => false,
                'status_integridade' => 'FALHA_PARCIAL',
            ]);

            throw $e;
        }
    }
}

