import { useForm } from "@inertiajs/react";
import { FormEvent } from "react";

type SyncFairModalProps = {
    show: boolean;
    onClose: () => void;
};

export default function SyncFairModal({ show, onClose }: SyncFairModalProps) {
    const { data, setData, post, processing, errors, reset } = useForm({
        nome: "",
        data_inicio: "",
        data_fim: "",
        endpoint_url: "",
        api_username: "",
        api_password: "",
        evento_id_api: "",
        user_id_api: "",
    });

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        post(route("feiras.store"), {
            onSuccess: () => {
                reset();
                onClose();
            },
        });
    };

    if (!show) {
        return null;
    }

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-inverse-surface/40 p-3 sm:p-6 backdrop-blur-sm">
            <div className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_40px_120px_-30px_rgba(15,23,42,0.55)] ring-1 ring-black/5">
                <div className="shrink-0 border-b border-slate-200 bg-white px-4 py-3.5 sm:p-8">
                    <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0">
                            <h3 className="font-[Manrope] text-base sm:text-2xl font-extrabold tracking-tight text-primary">
                                Nova Sincronização
                            </h3>
                            <p className="mt-0.5 text-[11px] sm:text-sm font-medium text-primary/65">
                                Conecte a base de dados central ao evento local.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={onClose}
                            aria-label="Fechar modal"
                            className="shrink-0 rounded-full p-1 text-primary/45 transition-colors hover:bg-primary/5 hover:text-primary"
                        >
                            <span className="material-symbols-outlined text-xl">close</span>
                        </button>
                    </div>
                </div>

                <form className="flex min-h-0 flex-1 flex-col bg-white" onSubmit={handleSubmit}>
                    <div className="flex-1 space-y-3.5 sm:space-y-5 overflow-y-auto px-4 py-4 sm:p-8">
                        <div className="space-y-1">
                            <label className="text-[10px] sm:text-xs font-extrabold uppercase tracking-wider text-primary/60">
                                Nome da Feira
                            </label>
                            <div className="relative">
                                <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-base sm:text-lg text-primary/45">
                                    badge
                                </span>
                                <input
                                    className="w-full rounded-xl border border-slate-200 sm:border-2 bg-slate-50 py-2 sm:py-3 pl-9 sm:pl-10 pr-3 sm:pr-4 text-xs sm:text-sm font-medium text-primary transition-all placeholder:text-primary/35 focus:border-secondary focus:bg-white focus:ring-0"
                                    placeholder="Nome comercial do evento"
                                    type="text"
                                    value={data.nome}
                                    onChange={(e) => setData("nome", e.target.value)}
                                    required
                                />
                            </div>
                            {errors.nome && <p className="text-[11px] sm:text-xs font-bold text-red-500">{errors.nome}</p>}
                        </div>

                        <div className="space-y-2">
                            <label className="text-xs font-extrabold uppercase tracking-wider text-primary/60">
                                URL do Endpoint (API)
                            </label>
                            <div className="relative">
                                <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-lg text-primary/45">
                                    link
                                </span>
                                <input
                                    className="w-full rounded-xl border-2 border-slate-200 bg-slate-50 py-3 pl-10 pr-4 text-sm font-medium text-primary transition-all placeholder:text-primary/35 focus:border-secondary focus:bg-white focus:ring-0"
                                    placeholder="https://feiradolivro-cidade.nowigo.com.br/app/sale.mdl"
                                    type="url"
                                    value={data.endpoint_url}
                                    onChange={(e) => setData("endpoint_url", e.target.value)}
                                    required
                                />
                            </div>
                            {errors.endpoint_url && <p className="text-xs font-bold text-red-500">{errors.endpoint_url}</p>}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                            <div className="space-y-1">
                                <label className="text-[10px] sm:text-xs font-extrabold uppercase tracking-wider text-primary/60">
                                    Data Início
                                </label>
                                <input
                                    className="w-full rounded-xl border border-slate-200 sm:border-2 bg-slate-50 px-3 sm:px-4 py-2 sm:py-3 text-xs sm:text-sm font-medium text-primary transition-all focus:border-secondary focus:bg-white focus:ring-0"
                                    type="date"
                                    value={data.data_inicio}
                                    onChange={(e) => setData("data_inicio", e.target.value)}
                                    required
                                />
                                {errors.data_inicio && <p className="text-[11px] sm:text-xs font-bold text-red-500">{errors.data_inicio}</p>}
                            </div>
                            <div className="space-y-1">
                                <label className="text-[10px] sm:text-xs font-extrabold uppercase tracking-wider text-primary/60">
                                    Data Fim
                                </label>
                                <input
                                    className="w-full rounded-xl border border-slate-200 sm:border-2 bg-slate-50 px-3 sm:px-4 py-2 sm:py-3 text-xs sm:text-sm font-medium text-primary transition-all focus:border-secondary focus:bg-white focus:ring-0"
                                    type="date"
                                    value={data.data_fim}
                                    onChange={(e) => setData("data_fim", e.target.value)}
                                    required
                                />
                                {errors.data_fim && <p className="text-[11px] sm:text-xs font-bold text-red-500">{errors.data_fim}</p>}
                            </div>
                        </div>

                        <div className="space-y-1">
                            <label className="text-[10px] sm:text-xs font-extrabold uppercase tracking-wider text-primary/60">
                                Event ID (External API)
                            </label>
                            <div className="relative">
                                <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-base sm:text-lg text-primary/45">
                                    key
                                </span>
                                <input
                                    className="w-full rounded-xl border border-slate-200 sm:border-2 bg-slate-50 py-2 sm:py-3 pl-9 sm:pl-10 pr-3 sm:pr-4 text-xs sm:text-sm font-medium text-primary transition-all placeholder:text-primary/35 focus:border-secondary focus:bg-white focus:ring-0"
                                    placeholder="Ex: EVT-2025-SQ"
                                    type="text"
                                    value={data.evento_id_api}
                                    onChange={(e) => setData("evento_id_api", e.target.value)}
                                    required
                                />
                            </div>
                            {errors.evento_id_api && <p className="text-[11px] sm:text-xs font-bold text-red-500">{errors.evento_id_api}</p>}
                        </div>

                        <div className="space-y-1">
                            <label className="text-[10px] sm:text-xs font-extrabold uppercase tracking-wider text-primary/60">
                                User ID (External API)
                            </label>
                            <div className="relative">
                                <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-base sm:text-lg text-primary/45">
                                    person
                                </span>
                                <input
                                    className="w-full rounded-xl border border-slate-200 sm:border-2 bg-slate-50 py-2 sm:py-3 pl-9 sm:pl-10 pr-3 sm:pr-4 text-xs sm:text-sm font-medium text-primary transition-all placeholder:text-primary/35 focus:border-secondary focus:bg-white focus:ring-0"
                                    placeholder="Ex: USER-123"
                                    type="text"
                                    value={data.user_id_api}
                                    onChange={(e) => setData("user_id_api", e.target.value)}
                                    required
                                />
                            </div>
                            {errors.user_id_api && <p className="text-[11px] sm:text-xs font-bold text-red-500">{errors.user_id_api}</p>}
                        </div>
                    </div>

                    <div className="flex shrink-0 items-center justify-end gap-2.5 sm:gap-4 border-t border-slate-200 bg-[#f8fafc] px-4 py-3 sm:px-8 sm:py-5">
                        <button
                            type="button"
                            onClick={onClose}
                            className="rounded-lg px-4 sm:px-6 py-2 text-xs sm:text-sm font-bold text-primary/65 transition-all hover:bg-primary/5 hover:text-primary"
                            disabled={processing}
                        >
                            Cancelar
                        </button>
                        <button
                            type="submit"
                            disabled={processing}
                            className="flex items-center gap-1.5 sm:gap-2 rounded-xl bg-primary px-5 sm:px-8 py-2 sm:py-3 text-xs sm:text-sm font-extrabold text-white shadow-xl shadow-primary/20 transition-all hover:bg-primary/90 disabled:opacity-50"
                        >
                            <span className="material-symbols-outlined text-base sm:text-lg">
                                {processing ? "sync" : "rocket_launch"}
                            </span>
                            <span>{processing ? "Criando..." : "Criar Feira"}</span>
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
