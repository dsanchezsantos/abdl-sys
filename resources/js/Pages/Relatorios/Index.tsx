import AppLayout from '@/Layouts/AppLayout';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { useEffect, useState } from 'react';

type Relatorio = {
    id: number;
    nome: string;
    id_label?: string;
    created_at: string;
    status: 'concluido' | 'processando' | 'erro' | 'falha' | 'fila';
    tipo: string;
    feira_nome: string;
    download_url?: string;
    preview_url?: string | null;
};

type Feira = {
    id: number;
    nome: string;
};

type Props = {
    relatorios: {
        data: Relatorio[];
        current_page: number;
        last_page: number;
        per_page: number;
        total: number;
        from: number;
        to: number;
        links: Array<{ url: string | null; label: string; active: boolean }>;
    };
    feiras: Feira[];
    filters: {
        feira_id?: string;
    };
};

const TIPOS_RELATORIO = [
    { id: 'cartao', label: 'Transações por Cartão' },
    { id: 'vendas', label: 'Vendas Agrupadas' },
    { id: 'editoras', label: 'Consolidado por Editora / Representante' },
];

export default function Index({ relatorios, feiras, filters }: Props) {
    const [searchTerm, setSearchTerm] = useState('');
    const [isGenerating, setIsGenerating] = useState(false);
    const [filterFeiraId, setFilterFeiraId] = useState(filters?.feira_id || '');
    const [requestOpen, setRequestOpen] = useState(false);
    const [previewRel, setPreviewRel] = useState<Relatorio | null>(null);
    const [isSharing, setIsSharing] = useState(false);

    useEffect(() => {
        if (!previewRel) return;

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setPreviewRel(null);
            }
        };

        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        window.addEventListener('keydown', handleKeyDown);

        return () => {
            document.body.style.overflow = previousOverflow;
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [previewRel]);

    const handleSharePdf = async (rel: Relatorio) => {
        if (!rel.download_url || !navigator.share) return;
        setIsSharing(true);
        try {
            const response = await fetch(rel.download_url);
            const blob = await response.blob();
            const safeName = `${rel.nome.replace(/[^a-zA-Z0-9_-]+/g, '_')}.pdf`;
            const file = new File([blob], safeName, { type: 'application/pdf' });

            if (navigator.canShare && navigator.canShare({ files: [file] })) {
                await navigator.share({
                    title: rel.nome,
                    files: [file],
                });
            } else {
                await navigator.share({
                    title: rel.nome,
                    url: rel.download_url,
                });
            }
        } catch {
            // Usuário cancelou ou navegador não suportou o compartilhamento do arquivo
        } finally {
            setIsSharing(false);
        }
    };

    const { data, setData, post, processing } = useForm({
        id_feira: feiras.length > 0 ? feiras[0].id : '',
        tipo: TIPOS_RELATORIO[0].id,
    });

    // Verifica se existe algum relatório em processamento ou na fila
    const anyProcessing = relatorios.data.some(r => r.status === 'processando' || r.status === 'fila');

    // Monitoramento por Polling (Efeito Reativo)
    useEffect(() => {
        let interval: any;

        if (anyProcessing) {
            setIsGenerating(true);
            interval = setInterval(() => {
                router.reload({
                    only: ['relatorios'],
                    onSuccess: (page: any) => {
                        // Se não houver mais nada processando, paramos o polling
                        const stillProcessing = page.props.relatorios.data.some((r: any) => r.status === 'processando' || r.status === 'fila');
                        if (!stillProcessing) {
                            setIsGenerating(false);
                            clearInterval(interval);
                        }
                    }
                });
            }, 5000);
        } else {
            setIsGenerating(false);
        }

        return () => {
            if (interval) clearInterval(interval);
        };
    }, [anyProcessing]);

    const handleFilterFeiraChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const val = e.target.value;
        setFilterFeiraId(val);
        router.get(route('relatorios.index'), { feira_id: val }, {
            preserveState: true,
            replace: true
        });
    };

    const handleGenerate = (e: React.FormEvent) => {
        e.preventDefault();
        post(route('relatorios.store'), {
            preserveScroll: true,
            onStart: () => setIsGenerating(true),
        });
    };

    return (
        <AppLayout activeItem="relatorios">
            <Head title="Relatórios" />

            {/* Banner de Sincronização em Background */}
            {isGenerating && (
                <div className="bg-primary px-4 sm:px-8 py-3 flex flex-wrap items-center justify-between gap-2 animate-pulse sticky top-16 lg:top-0 z-30 shadow-lg">
                    <div className="flex items-center gap-3 text-white">
                        <span className="material-symbols-outlined animate-spin text-[20px]">sync</span>
                        <p className="text-xs font-extrabold uppercase tracking-widest">
                            Processamento de Relatório em Andamento... A lista será atualizada automaticamente.
                        </p>
                    </div>
                    <div className="text-[10px] font-black text-white/60 bg-white/10 px-2 py-1 rounded border border-white/10">
                        POLLING ATIVO (5S)
                    </div>
                </div>
            )}

            {/* TopNavBar */}
            <header className={`flex justify-between items-center px-4 sm:px-8 py-4 sticky top-16 lg:top-0 z-30 bg-surface/80 backdrop-blur-xl transition-all ${isGenerating ? 'mt-0' : ''}`}>
                <div className="flex items-center gap-6">
                    <h1 className="text-on-surface font-extrabold text-xl font-headline uppercase tracking-tight">Centro de Relatórios</h1>
                </div>
            </header>

            {/* Main Content Area */}
            <main className="p-4 sm:p-8 flex-grow">

                <div className="grid grid-cols-12 gap-6 sm:gap-8">
                    {/* Configuration Panel (Acordeão fechado por padrão) */}
                    <section className="col-span-12 lg:col-span-4 flex flex-col gap-6">
                        <div className="bg-surface-container-low rounded-xl shadow-sm border border-outline-variant/15 overflow-hidden">
                            <button
                                type="button"
                                onClick={() => setRequestOpen((open) => !open)}
                                aria-expanded={requestOpen}
                                className="w-full flex items-center justify-between gap-3 p-4 sm:p-6 text-left focus:outline-none"
                            >
                                <div className="flex items-center gap-3">
                                    <div className="p-2 pb-1 bg-primary-container rounded-lg text-white">
                                        <span className="material-symbols-outlined text-[20px]">settings_suggest</span>
                                    </div>
                                    <div>
                                        <h3 className="text-base sm:text-xl font-bold font-headline text-on-surface">Nova Solicitação</h3>
                                        {isGenerating && (
                                            <span className="text-[10px] font-bold text-primary uppercase tracking-wider animate-pulse">
                                                Aguardando fila...
                                            </span>
                                        )}
                                    </div>
                                </div>
                                <span
                                    className={`material-symbols-outlined text-[22px] text-primary/60 transition-transform duration-200 ${requestOpen ? 'rotate-180' : ''
                                        }`}
                                >
                                    expand_more
                                </span>
                            </button>

                            {requestOpen && (
                                <form onSubmit={handleGenerate} className="border-t border-outline-variant/15 px-4 sm:px-6 pb-5 sm:pb-6 pt-5 flex flex-col gap-6">
                                    <div className="space-y-5">
                                        <div className="flex flex-col gap-2">
                                            <label className="text-xs font-bold text-primary tracking-widest uppercase px-1">Selecione a Feira</label>
                                            <select
                                                value={data.id_feira}
                                                onChange={e => setData('id_feira', e.target.value)}
                                                className="w-full bg-surface-container-lowest border border-outline-variant/30 rounded-lg py-3 px-4 font-body text-sm text-on-surface focus:border-primary/50 focus:ring-0 transition-all cursor-pointer"
                                            >
                                                {feiras.map(f => (
                                                    <option key={f.id} value={f.id}>{f.nome}</option>
                                                ))}
                                                {feiras.length === 0 && <option value="">Nenhuma feira cadastrada</option>}
                                            </select>
                                        </div>
                                        <div className="flex flex-col gap-2">
                                            <label className="text-xs font-bold text-primary tracking-widest uppercase px-1">Tipo de Documento</label>
                                            <select
                                                value={data.tipo}
                                                onChange={e => setData('tipo', e.target.value)}
                                                className="w-full bg-surface-container-lowest border border-outline-variant/30 rounded-lg py-3 px-4 font-body text-sm text-on-surface focus:border-primary/50 focus:ring-0 transition-all cursor-pointer"
                                            >
                                                {TIPOS_RELATORIO.map(t => (
                                                    <option key={t.id} value={t.id}>{t.label}</option>
                                                ))}
                                            </select>
                                        </div>
                                    </div>
                                    <div className="mt-2">
                                        <button
                                            disabled={processing || isGenerating || feiras.length === 0}
                                            className="w-full bg-gradient-to-br from-primary to-primary-container text-white py-3.5 sm:py-4 rounded-lg font-headline font-extrabold text-sm sm:text-base flex items-center justify-center gap-2.5 shadow-lg hover:brightness-110 active:scale-[0.98] transition-all disabled:opacity-50 disabled:grayscale"
                                        >
                                            <span className="material-symbols-outlined text-[22px] sm:text-[24px]">
                                                {isGenerating ? 'hourglass_top' : 'picture_as_pdf'}
                                            </span>
                                            {isGenerating ? 'Aguardando Fila...' : 'Gerar Relatório (PDF)'}
                                        </button>
                                        {isGenerating && (
                                            <p className="text-[10px] text-center mt-3 text-primary font-bold uppercase tracking-widest animate-pulse">
                                                Um relatório já está sendo processado
                                            </p>
                                        )}
                                    </div>
                                </form>
                            )}
                        </div>
                    </section>

                    {/* Table Section */}
                    <section className="col-span-12 lg:col-span-8 flex flex-col gap-6">
                        <div className="flex items-center justify-between flex-wrap gap-4">
                            <div className="flex items-center gap-3">
                                <h3 className="text-2xl font-bold font-headline">Os Meus Relatórios</h3>
                                <span className="bg-surface-container-highest text-primary text-xs font-bold px-2 py-0.5 rounded-full">{relatorios.total} Totais</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <label className="text-xs font-bold text-primary uppercase tracking-wider">Filtrar Feira:</label>
                                <select
                                    value={filterFeiraId}
                                    onChange={handleFilterFeiraChange}
                                    className="bg-surface-container-lowest border border-outline-variant/30 rounded-lg py-1.5 text-xs text-on-surface focus:border-primary/50 focus:ring-0 transition-all cursor-pointer font-body"
                                >
                                    <option value="">Todas as Feiras</option>
                                    {feiras.map(f => (
                                        <option key={f.id} value={f.id}>{f.nome}</option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        {relatorios.data && relatorios.data.length > 0 ? (
                            <div className="bg-surface-container-lowest rounded-xl shadow-sm border border-outline-variant/10 overflow-hidden">
                                {/* Visualização em Cards (Mobile) */}
                                <div className="md:hidden divide-y divide-outline-variant/10">
                                    {relatorios.data.map((rel) => {
                                        const isBusy = rel.status === 'processando' || rel.status === 'fila';
                                        return (
                                            <div key={rel.id} className="p-4 space-y-3 bg-white">
                                                <div className="flex items-start justify-between gap-2">
                                                    <div className={`min-w-0 space-y-0.5 ${isBusy ? 'opacity-70' : ''}`}>
                                                        <p className="font-bold text-sm text-on-surface font-body break-words">
                                                            {rel.nome}
                                                        </p>
                                                        <p className="text-[10px] text-primary font-bold uppercase tracking-tight opacity-60 break-words">
                                                            {rel.feira_nome}{rel.id_label ? ` • ${rel.id_label}` : ''}
                                                        </p>
                                                    </div>
                                                    <div className="shrink-0">
                                                        {rel.status === 'concluido' ? (
                                                            <span className="bg-green-100 text-green-700 text-[10px] font-extrabold uppercase tracking-tighter px-2.5 py-1 rounded-full whitespace-nowrap">Concluído</span>
                                                        ) : isBusy ? (
                                                            <div className="flex items-center gap-1.5 bg-amber-50 px-2.5 py-1 rounded-full">
                                                                <div className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></div>
                                                                <span className="text-amber-700 text-[10px] font-extrabold uppercase tracking-tighter whitespace-nowrap">
                                                                    {rel.status === 'fila' ? 'Na Fila' : 'Processando'}
                                                                </span>
                                                            </div>
                                                        ) : (
                                                            <span className="bg-red-100 text-red-700 text-[10px] font-extrabold uppercase tracking-tighter px-2.5 py-1 rounded-full whitespace-nowrap">Falha</span>
                                                        )}
                                                    </div>
                                                </div>

                                                <div className="flex items-center justify-between gap-2 pt-0.5">
                                                    <span className={`text-xs text-on-surface-variant font-body ${isBusy ? 'opacity-60' : ''}`}>
                                                        {new Date(rel.created_at).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                                                    </span>
                                                    {rel.status === 'concluido' ? (
                                                        <button
                                                            type="button"
                                                            onClick={() => setPreviewRel(rel)}
                                                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-bold bg-primary/10 text-primary hover:bg-primary/15 transition-all active:scale-95 shrink-0"
                                                        >
                                                            <span className="material-symbols-outlined text-[16px]" style={{ fontVariationSettings: "'FILL' 1" }}>visibility</span>
                                                            Abrir PDF
                                                        </button>
                                                    ) : (
                                                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-outline-variant shrink-0">
                                                            <span className="material-symbols-outlined text-[16px]">block</span>
                                                            Indisponível
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>

                                {/* Visualização em Tabela (Tablet / Desktop) */}
                                <div className="hidden md:block overflow-x-auto">
                                    <table className="w-full min-w-[640px] text-left border-collapse">
                                        <thead>
                                            <tr className="bg-surface-container-low/50">
                                                <th className="px-6 py-4 text-xs font-bold text-primary tracking-widest uppercase">Nome / Feira</th>
                                                <th className="px-6 py-4 text-xs font-bold text-primary tracking-widest uppercase text-center">Data Solicitação</th>
                                                <th className="px-6 py-4 text-xs font-bold text-primary tracking-widest uppercase text-center">Estado</th>
                                                <th className="px-6 py-4 text-xs font-bold text-primary tracking-widest uppercase text-right">Ações</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-outline-variant/10">
                                            {relatorios.data.map((rel) => (
                                                <tr key={rel.id} className="hover:bg-surface-container-low transition-colors group">
                                                    <td className="px-6 py-5">
                                                        <div className={`flex flex-col ${rel.status === 'processando' || rel.status === 'fila' ? 'opacity-60' : ''}`}>
                                                            <span className="font-bold text-on-surface font-body">{rel.nome}</span>
                                                            <span className="text-xs text-primary font-bold uppercase tracking-tighter opacity-60">
                                                                {rel.feira_nome} • {rel.id_label}
                                                            </span>
                                                        </div>
                                                    </td>
                                                    <td className={`px-6 py-5 text-center text-sm text-on-surface-variant font-body ${rel.status === 'processando' || rel.status === 'fila' ? 'opacity-60' : ''}`}>
                                                        {new Date(rel.created_at).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                                                    </td>
                                                    <td className="px-6 py-5 text-center">
                                                        {rel.status === 'concluido' ? (
                                                            <span className="bg-green-100 text-green-700 text-[10px] font-extrabold uppercase tracking-tighter px-3 py-1 rounded-full">Concluído</span>
                                                        ) : rel.status === 'processando' || rel.status === 'fila' ? (
                                                            <div className="flex items-center justify-center gap-2">
                                                                <div className="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></div>
                                                                <span className="text-amber-700 text-[10px] font-extrabold uppercase tracking-tighter">
                                                                    {rel.status === 'fila' ? 'Na Fila' : 'Processando'}
                                                                </span>
                                                            </div>
                                                        ) : (
                                                            <span className="bg-red-100 text-red-700 text-[10px] font-extrabold uppercase tracking-tighter px-3 py-1 rounded-full">Falha</span>
                                                        )}
                                                    </td>
                                                    <td className="px-6 py-5 text-right">
                                                        {rel.status === 'concluido' ? (
                                                            <button
                                                                type="button"
                                                                onClick={() => setPreviewRel(rel)}
                                                                className="text-primary hover:bg-primary/10 transition-all p-2 rounded-lg group-hover:scale-110 inline-block"
                                                                title="Visualizar / Baixar PDF"
                                                            >
                                                                <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>picture_as_pdf</span>
                                                            </button>
                                                        ) : (
                                                            <button className="text-outline-variant cursor-not-allowed p-2">
                                                                <span className="material-symbols-outlined">block</span>
                                                            </button>
                                                        )}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                                {relatorios.links && relatorios.links.length > 3 && (
                                    <div className="px-4 sm:px-6 py-4 border-t border-outline-variant/10 bg-surface-container-low/30 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-[10px] font-bold text-primary/60 uppercase tracking-widest">
                                        <span>
                                            Exibindo {relatorios.from || 0}-{relatorios.to || 0} de {relatorios.total} relatórios
                                        </span>
                                        <div className="flex flex-wrap items-center gap-1">
                                            {relatorios.links.map((link, idx) => {
                                                if (link.label.includes('Previous')) {
                                                    return (
                                                        <Link
                                                            key={idx}
                                                            href={link.url || '#'}
                                                            className={`p-1 rounded border border-slate-200 text-primary transition-all active:scale-95 flex items-center justify-center ${!link.url ? 'opacity-40 cursor-default pointer-events-none' : 'hover:bg-white'}`}
                                                        >
                                                            <span className="material-symbols-outlined text-[14px]">chevron_left</span>
                                                        </Link>
                                                    );
                                                }
                                                if (link.label.includes('Next')) {
                                                    return (
                                                        <Link
                                                            key={idx}
                                                            href={link.url || '#'}
                                                            className={`p-1 rounded border border-slate-200 text-primary transition-all active:scale-95 flex items-center justify-center ${!link.url ? 'opacity-40 cursor-default pointer-events-none' : 'hover:bg-white'}`}
                                                        >
                                                            <span className="material-symbols-outlined text-[14px]">chevron_right</span>
                                                        </Link>
                                                    );
                                                }
                                                return (
                                                    <Link
                                                        key={idx}
                                                        href={link.url || '#'}
                                                        className={`px-2.5 py-1 rounded border transition-all active:scale-95 ${link.active ? 'bg-primary text-white border-primary shadow' : 'bg-white text-primary border-slate-200 hover:bg-slate-50'}`}
                                                        dangerouslySetInnerHTML={{ __html: link.label }}
                                                    />
                                                );
                                            })}
                                        </div>
                                    </div>
                                )}
                            </div>
                        ) : (
                            <div className="bg-surface-container-lowest border-2 border-dashed border-outline-variant/20 rounded-2xl p-10 sm:p-20 flex flex-col items-center justify-center text-center">
                                <div className="w-16 h-16 bg-surface-container-low rounded-full flex items-center justify-center text-outline-variant mb-4">
                                    <span className="material-symbols-outlined text-4xl">inventory_2</span>
                                </div>
                                <h4 className="text-lg font-bold text-on-surface mb-1">Nenhum relatório encontrado</h4>
                                <p className="text-sm text-on-surface-variant max-w-xs">Você ainda não solicitou nenhum relatório para as feiras sincronizadas.</p>
                            </div>
                        )}
                    </section>
                </div>
            </main>

            {/* Modal de Visualização de PDF dentro do app (ideal para PWA) */}
            {previewRel && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-label={`Visualização de ${previewRel.nome}`}
                    className="fixed inset-0 z-[70] flex flex-col bg-slate-950/90 backdrop-blur-sm sm:p-4"
                >
                    <div className="flex h-full w-full flex-col overflow-hidden bg-white shadow-2xl sm:mx-auto sm:max-w-5xl sm:rounded-2xl pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
                        {/* Header fixo */}
                        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-[#283044] px-3 py-2.5 sm:px-5 sm:py-3 text-white font-manrope">
                            <button
                                type="button"
                                onClick={() => setPreviewRel(null)}
                                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 text-xs font-bold text-white transition hover:bg-white/20 active:scale-95"
                            >
                                <span className="material-symbols-outlined text-[18px]">arrow_back</span>
                                <span>Voltar</span>
                            </button>

                            <div className="min-w-0 flex-1 text-center px-2">
                                <p className="truncate text-xs sm:text-sm font-bold">{previewRel.nome}</p>
                                <p className="truncate text-[10px] text-slate-300">{previewRel.id_label || previewRel.feira_nome}</p>
                            </div>

                            <div className="flex shrink-0 items-center gap-1.5">
                                {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
                                    <button
                                        type="button"
                                        onClick={() => handleSharePdf(previewRel)}
                                        disabled={isSharing}
                                        className="inline-flex items-center justify-center rounded-lg bg-white/10 p-1.5 text-white transition hover:bg-white/20 active:scale-95 disabled:opacity-50"
                                        title="Compartilhar PDF"
                                    >
                                        <span className="material-symbols-outlined text-[18px]">share</span>
                                    </button>
                                )}

                                {previewRel.download_url && (
                                    <a
                                        href={previewRel.download_url}
                                        download
                                        className="inline-flex items-center gap-1 rounded-lg bg-blue-500 px-2.5 py-1.5 text-xs font-bold text-white transition hover:bg-blue-600 active:scale-95"
                                        title="Baixar PDF"
                                    >
                                        <span className="material-symbols-outlined text-[18px]">download</span>
                                        <span className="hidden sm:inline">Baixar</span>
                                    </a>
                                )}
                            </div>
                        </div>

                        {/* Área de visualização do PDF */}
                        <div className="relative flex-1 bg-slate-100">
                            {previewRel.preview_url ? (
                                <iframe
                                    src={previewRel.preview_url}
                                    title={previewRel.nome}
                                    className="h-full w-full border-0"
                                />
                            ) : (
                                <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center text-slate-600">
                                    <span className="material-symbols-outlined text-4xl text-slate-400">picture_as_pdf</span>
                                    <p className="text-sm font-semibold">Pré-visualização indisponível neste momento.</p>
                                    {previewRel.download_url && (
                                        <a
                                            href={previewRel.download_url}
                                            download
                                            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-white shadow"
                                        >
                                            <span className="material-symbols-outlined text-[18px]">download</span>
                                            Baixar PDF
                                        </a>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </AppLayout>
    );
}
