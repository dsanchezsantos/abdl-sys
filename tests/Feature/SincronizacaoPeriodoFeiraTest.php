<?php

namespace Tests\Feature;

use App\Enums\FeiraStatus;
use App\Jobs\SincronizarPeriodoFeiraJob;
use App\Models\Feira;
use App\Models\User;
use App\Services\NowigoService;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use Tests\TestCase;

class SincronizacaoPeriodoFeiraTest extends TestCase
{
    use RefreshDatabase;

    public function test_store_and_update_normalize_feira_dates_to_full_day_bounds(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->post(route('feiras.store'), [
                'nome' => 'Feira Saquarema 2026',
                'data_inicio' => '2026-11-11',
                'data_fim' => '2026-11-20',
                'endpoint_url' => 'https://feiradolivro-saquarema2026.nowigo.com.br/app/sale.mdl',
                'evento_id_api' => '1129',
                'user_id_api' => '58053',
            ])
            ->assertSessionHasNoErrors();

        $feira = Feira::firstOrFail();
        $this->assertEquals('2026-11-11 00:00:00', $feira->data_inicio->format('Y-m-d H:i:s'));
        $this->assertEquals('2026-11-20 23:59:59', $feira->data_fim->format('Y-m-d H:i:s'));

        $this->actingAs($user)
            ->patch(route('feiras.update', $feira->id), [
                'data_inicio' => '2026-11-12',
                'data_fim' => '2026-11-21',
            ])
            ->assertSessionHasNoErrors();

        $feira->refresh();
        $this->assertEquals('2026-11-12 00:00:00', $feira->data_inicio->format('Y-m-d H:i:s'));
        $this->assertEquals('2026-11-21 23:59:59', $feira->data_fim->format('Y-m-d H:i:s'));
    }

    public function test_nowigo_service_uses_end_of_day_by_default_and_respects_period_override(): void
    {
        Cache::flush();

        // Simula feira já existente no banco com data_fim salva às 00:00:00
        $feira = Feira::create([
            'nome' => 'Feira Legada',
            'data_inicio' => '2026-11-11 00:00:00',
            'data_fim' => '2026-11-20 00:00:00',
            'endpoint_url' => 'https://feiradolivro-teste.nowigo.com.br/app/sale.mdl',
            'api_username' => 'feiramaster',
            'api_password' => 'segredo',
            'evento_id_api' => '1129',
            'user_id_api' => '58053',
            'status' => FeiraStatus::EM_ANDAMENTO,
        ]);

        $capturedQueries = [];

        Http::fake([
            'https://feiradolivro-teste.nowigo.com.br/app/signin.mdl' => Http::response('OK', 200, [
                'Set-Cookie' => 'JSESSIONID=SESSION_OK; Path=/; HttpOnly',
            ]),
            'https://feiradolivro-teste.nowigo.com.br/app/sale.mdl*' => function (Request $request) use (&$capturedQueries) {
                $capturedQueries[] = $request->data();
                return Http::response([
                    'pagination' => ['totalItems' => 0, 'totalPages' => 0],
                    'data' => [],
                    'success' => true,
                ], 200);
            },
        ]);

        $service = new NowigoService($feira);

        // 1. Chamada padrão deve usar 23:59:59 no data_fim mesmo estando 00:00:00 no banco
        $service->buscarPagina(1, 100);
        $this->assertEquals('11/11/2026 00:00:00', $capturedQueries[0]['dateTimeBegin']);
        $this->assertEquals('20/11/2026 23:59:59', $capturedQueries[0]['dateTimeEnd']);

        // 2. Chamada com período sobrescrito (backfill do dia 20)
        $service->buscarPagina(
            1,
            100,
            Carbon::parse('2026-11-20')->startOfDay(),
            Carbon::parse('2026-11-20')->endOfDay()
        );
        $this->assertEquals('20/11/2026 00:00:00', $capturedQueries[1]['dateTimeBegin']);
        $this->assertEquals('20/11/2026 23:59:59', $capturedQueries[1]['dateTimeEnd']);
    }

    public function test_artisan_command_dry_run_probes_api_without_dispatching_job(): void
    {
        Cache::flush();
        Queue::fake();

        $feira = Feira::create([
            'nome' => 'Feira Dry Run',
            'data_inicio' => '2026-11-11 00:00:00',
            'data_fim' => '2026-11-20 00:00:00',
            'endpoint_url' => 'https://feiradolivro-teste.nowigo.com.br/app/sale.mdl',
            'api_username' => 'feiramaster',
            'api_password' => 'segredo',
            'evento_id_api' => '1129',
            'user_id_api' => '58053',
            'status' => FeiraStatus::CONCLUIDA,
        ]);

        Http::fake([
            'https://feiradolivro-teste.nowigo.com.br/app/signin.mdl' => Http::response('OK', 200, [
                'Set-Cookie' => 'JSESSIONID=SESSION_DRY; Path=/; HttpOnly',
            ]),
            'https://feiradolivro-teste.nowigo.com.br/app/sale.mdl*' => Http::response([
                'pagination' => ['totalItems' => 21959, 'totalPages' => 220],
                'data' => [['sellNumber' => '999', 'dateHour' => '20/11/2026 20:52:34']],
                'success' => true,
            ], 200),
        ]);

        $this->artisan('feira:sync-periodo', [
            'feira_id' => $feira->id,
            '--inicio' => '20/11/2026',
            '--fim' => '20/11/2026',
            '--dry-run' => true,
        ])
            ->expectsOutputToContain('Total de itens no período: 21959')
            ->expectsOutputToContain('Total de páginas (100/página): 220')
            ->assertExitCode(0);

        Queue::assertNothingPushed();
        $this->assertFalse($feira->fresh()->is_sincronizando);
    }

    public function test_artisan_command_dispatches_backfill_job_and_blocks_concurrent_sync(): void
    {
        Queue::fake();

        $feira = Feira::create([
            'nome' => 'Feira Backfill',
            'data_inicio' => '2026-11-11 00:00:00',
            'data_fim' => '2026-11-20 00:00:00',
            'endpoint_url' => 'https://feiradolivro-teste.nowigo.com.br/app/sale.mdl',
            'api_username' => 'feiramaster',
            'api_password' => 'segredo',
            'evento_id_api' => '1129',
            'user_id_api' => '58053',
            'status' => FeiraStatus::CONCLUIDA,
            'is_sincronizando' => false,
        ]);

        $this->artisan('feira:sync-periodo', [
            'feira_id' => $feira->id,
            '--inicio' => '2026-11-20',
            '--fim' => '2026-11-20',
        ])->assertExitCode(0);

        Queue::assertPushed(SincronizarPeriodoFeiraJob::class);
        $this->assertTrue($feira->fresh()->is_sincronizando);

        // Segunda tentativa simultânea deve ser bloqueada
        $this->artisan('feira:sync-periodo', [
            'feira_id' => $feira->id,
            '--inicio' => '2026-11-20',
            '--fim' => '2026-11-20',
        ])->assertExitCode(1);
    }
}

