import AppLayout from '@/Layouts/AppLayout';
import SyncFairModal from '@/Components/SyncFairModal';
import EditFairModal from '@/Components/EditFairModal';
import { Head, Link, usePage } from '@inertiajs/react';
import { useState } from 'react';

type AuthUser = {
    name: string;
    email: string;
};

export default function Dashboard({ feiras }: { feiras: any[] }) {
    const user = usePage().props.auth.user as AuthUser;
    const [showSyncModal, setShowSyncModal] = useState(false);
    const [editingFeira, setEditingFeira] = useState<any | null>(null);

    return (
        <AppLayout activeItem="feiras">
            <Head title="Painel de Controle" />

            {/* TopNavBar */}
            <header className="sticky top-16 lg:top-0 z-30 flex w-full items-center justify-between border-b border-primary/10 bg-surface/90 px-4 sm:px-8 py-4 backdrop-blur-xl">
                <div className="flex items-center space-x-4">
                    <h2 className="font-[Manrope] text-xl font-bold text-primary">
                        Gestão de Feiras
                    </h2>
                </div>
            </header>

            <main className="p-4 sm:p-8">
                <div className="mb-6 sm:mb-10 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
                    <div>
                        <h2 className="font-[Manrope] text-2xl sm:text-3xl font-extrabold tracking-tight text-primary">
                            Bem-vindo de volta
                        </h2>
                        <p className="mt-1 text-sm text-primary/65">
                            Selecione o ambiente de auditoria ou inicie uma nova sincronização.
                        </p>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={() => setShowSyncModal(true)}
                    className="mb-6 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-primary/30 bg-white/80 px-4 py-3 text-sm font-bold text-primary transition hover:border-secondary/60 hover:bg-secondary/5 active:scale-[0.99]"
                >
                    <span className="material-symbols-outlined text-[20px]">add</span>
                    <span>Registrar Nova Feira</span>
                </button>

                <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
                    {feiras.map((feira: any) => (
                        <div key={feira.id} className={`group rounded-2xl border border-primary/10 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-xl hover:shadow-primary/10 flex flex-col justify-between ${feira.is_sincronizando ? 'animate-pulse' : ''}`}>
                            <div>
                                <div className="mb-6 flex items-start justify-between">
                                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-secondary/12 text-secondary">
                                        <span className="material-symbols-outlined text-[28px]">auto_stories</span>
                                    </div>
                                    <span className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] font-extrabold uppercase tracking-widest ${feira.is_sincronizando ? 'bg-primary animate-pulse text-white' : feira.status === 'EM_ANDAMENTO' ? 'bg-secondary/15 text-secondary' : 'bg-primary/10 text-primary'}`}>
                                        <span className={`h-1.5 w-1.5 rounded-full ${feira.is_sincronizando ? 'bg-white animate-spin' : feira.status === 'EM_ANDAMENTO' ? 'bg-secondary' : 'bg-primary'}`} /> 
                                        {feira.is_sincronizando ? 'Sincronizando...' : feira.status}
                                    </span>
                                </div>
                                <h3 className="font-[Manrope] text-xl font-bold text-primary">{feira.nome}</h3>
                                <p className="mt-1 flex items-center text-sm text-primary/65">
                                    <span className="material-symbols-outlined mr-1 text-base">calendar_month</span>
                                    {new Date(feira.data_inicio).toLocaleDateString()} - {new Date(feira.data_fim).toLocaleDateString()}
                                </p>
                                {feira.evento_id_api && (
                                    <p className="mt-2 text-xs font-medium text-primary/50 truncate flex items-center gap-1">
                                        <span className="material-symbols-outlined text-sm">key</span>
                                        <span>Evento: {feira.evento_id_api}</span>
                                    </p>
                                )}
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-primary/10 pt-4 mt-6">
                                <button
                                    type="button"
                                    onClick={() => setEditingFeira(feira)}
                                    className="flex items-center gap-1.5 rounded-lg border border-primary/20 px-3 py-2 text-xs font-bold text-primary transition hover:bg-primary/5 active:scale-95"
                                    title="Visualizar e editar dados cadastrais da feira"
                                >
                                    <span className="material-symbols-outlined text-base">tune</span>
                                    <span>Editar Dados</span>
                                </button>
                                <Link
                                    href={route('feiras.auditoria', feira.id)}
                                    className="rounded-lg bg-primary px-5 py-2 text-sm font-bold text-white transition hover:bg-primary/90 active:scale-95 shadow-md shadow-primary/20"
                                >
                                    Selecionar
                                </Link>
                            </div>
                        </div>
                    ))}
                </div>
            </main>

            <SyncFairModal show={showSyncModal} onClose={() => setShowSyncModal(false)} />
            <EditFairModal show={!!editingFeira} feira={editingFeira} onClose={() => setEditingFeira(null)} />
        </AppLayout>
    );
}
