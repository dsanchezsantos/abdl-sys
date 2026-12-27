import { useForm } from "@inertiajs/react";
import { FormEvent, useEffect } from "react";

type EditFairModalProps = {
    show: boolean;
    feira: any | null;
    onClose: () => void;
};

const formatDateForInput = (dateString?: string | null) => {
    if (!dateString) return "";
    return dateString.split("T")[0];
};

const formatDateTime = (dateString?: string | null) => {
    if (!dateString) return "Nunca sincronizada";
    try {
        return new Date(dateString).toLocaleString("pt-BR", {
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
        });
    } catch {
        return dateString;
    }
};

export default function EditFairModal({ show, feira, onClose }: EditFairModalProps) {
    const { data, setData, patch, processing, errors, clearErrors, reset } = useForm({
        nome: "",
        data_inicio: "",
        data_fim: "",
        endpoint_url: "",
        api_username: "",
        api_password: "",
        evento_id_api: "",
        user_id_api: "",
        status: "PLANEJADA",
    });

    useEffect(() => {
        if (feira) {
            clearErrors();
            setData({
                nome: feira.nome || "",
                data_inicio: formatDateForInput(feira.data_inicio),
                data_fim: formatDateForInput(feira.data_fim),
                endpoint_url: feira.endpoint_url || "",
                api_username: feira.api_username || "",
                api_password: "",
                evento_id_api: feira.evento_id_api || "",
                user_id_api: feira.user_id_api || "",
                status: feira.status || "PLANEJADA",
            });
        }
    }, [feira, show]);

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        if (!feira || feira.is_sincronizando) return;

        patch(route("feiras.update", feira.id), {
            preserveScroll: true,
            onSuccess: () => {
                onClose();
            },
        });
    };

    if (!show || !feira) {
        return null;
    }

    const isSyncing = Boolean(feira.is_sincronizando);

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-6 backdrop-blur-sm">
            <div className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_40px_120px_-30px_rgba(15,23,42,0.55)]">
                {/* Header */}
                <div className="shrink-0 border-b border-slate-200 bg-white px-4 py-3.5 sm:p-8">
                    <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                            <div className="flex items-center gap-2.5 sm:gap-3">
                                <div className="flex h-8 w-8 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                                    <span className="material-symbols-outlined text-lg sm:text-2xl">tune</span>
                                </div>
                                <div className="min-w-0">
                                    <h3 className="font-[Manrope] text-base sm:text-2xl font-extrabold tracking-tight text-primary leading-tight">
                                        Detalhes e Edição da Feira
                                    </h3>
                                    <p className="text-[11px] sm:text-sm font-medium text-primary/65 truncate">
                                        Feira #{feira.id} — {feira.nome}
                                    </p>
                                </div>
                            </div>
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

                    {/* Metadados / Badges Informativos */}
                    <div className="mt-3 sm:mt-6 flex flex-wrap items-center gap-1.5 sm:gap-2.5 pt-3 sm:pt-4 border-t border-slate-100 text-[10px] sm:text-xs font-semibold">
                        <div className="flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 sm:px-3 sm:py-1.5 text-slate-700">
                            <span className="material-symbols-outlined text-sm sm:text-base text-slate-500">history</span>
                            <span>Última Sinc.: <strong>{formatDateTime(feira.ultima_sincronizacao_em)}</strong></span>
                        </div>

                        {feira.status_integridade && (
                            <div className={`flex items-center gap-1 rounded-lg px-2.5 py-1 sm:px-3 sm:py-1.5 ${feira.status_integridade === 'FALHA_PARCIAL'
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-emerald-100 text-emerald-800'
                                }`}>
                                <span className="material-symbols-outlined text-sm sm:text-base">
                                    {feira.status_integridade === 'FALHA_PARCIAL' ? 'warning' : 'verified'}
                                </span>
                                <span>Integridade: <strong>{feira.status_integridade}</strong></span>
                            </div>
                        )}

                        {isSyncing && (
                            <div className="flex items-center gap-1 rounded-lg bg-blue-100 px-2.5 py-1 sm:px-3 sm:py-1.5 text-blue-800 animate-pulse">
                                <span className="material-symbols-outlined text-sm sm:text-base animate-spin">sync</span>
                                <span>Sincronizando</span>
                            </div>
                        )}
                    </div>
                </div>

                {isSyncing && (
                    <div className="shrink-0 bg-amber-50 border-b border-amber-200 px-4 sm:px-8 py-2.5 sm:py-3 text-[11px] sm:text-xs font-semibold text-amber-800 flex items-center gap-2">
                        <span className="material-symbols-outlined text-sm shrink-0">lock</span>
                        <span>Esta feira está em sincronização. A edição está temporariamente bloqueada para preservar a integridade dos dados.</span>
                    </div>
                )}

                {/* Formulário */}
                <form className="flex min-h-0 flex-1 flex-col bg-white" onSubmit={handleSubmit}>
                    <div className="flex-1 space-y-3.5 sm:space-y-5 overflow-y-auto px-4 py-4 sm:p-8">
                        {/* Linha 1: Nome e Status */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
                            <div className="sm:col-span-2 space-y-1">
                                <label className="text-[10px] sm:text-xs font-extrabold uppercase tracking-wider text-primary/60">
                                    Nome da Feira
                                </label>
                                <div className="relative">
                                    <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-base sm:text-lg text-primary/45">
                                        badge
                                    </span>
                                    <input
                                        className="w-full rounded-xl border border-slate-200 sm:border-2 bg-slate-50 py-2 sm:py-2.5 pl-9 sm:pl-10 pr-3 sm:pr-4 text-xs sm:text-sm font-medium text-primary transition-all placeholder:text-primary/35 focus:border-secondary focus:bg-white focus:ring-0 disabled:opacity-60"
                                        placeholder="Nome comercial do evento"
                                        type="text"
                                        value={data.nome}
                                        onChange={(e) => setData("nome", e.target.value)}
                                        disabled={isSyncing || processing}
                                        required
                                    />
                                </div>
                                {errors.nome && <p className="text-[11px] sm:text-xs font-bold text-red-500">{errors.nome}</p>}
                            </div>

                            <div className="space-y-1">
                                <label className="text-[10px] sm:text-xs font-extrabold uppercase tracking-wider text-primary/60">
                                    Status
                                </label>
                                <div className="relative">
                                    <select
                                        className="w-full rounded-xl border border-slate-200 sm:border-2 bg-slate-50 py-2 sm:py-2.5 px-3 text-xs sm:text-sm font-medium text-primary transition-all focus:border-secondary focus:bg-white focus:ring-0 disabled:opacity-60"
                                        value={data.status}
                                        onChange={(e) => setData("status", e.target.value)}
                                        disabled={isSyncing || processing}
                                    >
                                        <option value="PLANEJADA">Planejada</option>
                                        <option value="EM_ANDAMENTO">Em Andamento</option>
                                        <option value="ENCERRADA">Encerrada</option>
                                    </select>
                                </div>
                                {errors.status && <p className="text-[11px] sm:text-xs font-bold text-red-500">{errors.status}</p>}
                            </div>
                        </div>

                        {/* Linha 2: Datas */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                            <div className="space-y-1">
                                <label className="text-[10px] sm:text-xs font-extrabold uppercase tracking-wider text-primary/60">
                                    Data Início
                                </label>
                                <input
                                    className="w-full rounded-xl border border-slate-200 sm:border-2 bg-slate-50 px-3 sm:px-4 py-2 sm:py-2.5 text-xs sm:text-sm font-medium text-primary transition-all focus:border-secondary focus:bg-white focus:ring-0 disabled:opacity-60"
                                    type="date"
                                    value={data.data_inicio}
                                    onChange={(e) => setData("data_inicio", e.target.value)}
                                    disabled={isSyncing || processing}
                                    required
                                />
                                {errors.data_inicio && <p className="text-[11px] sm:text-xs font-bold text-red-500">{errors.data_inicio}</p>}
                            </div>
                            <div className="space-y-1">
                                <label className="text-[10px] sm:text-xs font-extrabold uppercase tracking-wider text-primary/60">
                                    Data Fim
                                </label>
                                <input
                                    className="w-full rounded-xl border border-slate-200 sm:border-2 bg-slate-50 px-3 sm:px-4 py-2 sm:py-2.5 text-xs sm:text-sm font-medium text-primary transition-all focus:border-secondary focus:bg-white focus:ring-0 disabled:opacity-60"
                                    type="date"
                                    value={data.data_fim}
                                    onChange={(e) => setData("data_fim", e.target.value)}
                                    disabled={isSyncing || processing}
                                    required
                                />
                                {errors.data_fim && <p className="text-[11px] sm:text-xs font-bold text-red-500">{errors.data_fim}</p>}
                            </div>
                        </div>

                        {/* Divisor Visual API */}
                        <div className="pt-1 sm:pt-2">
                            <div className="flex items-center gap-1.5 sm:gap-2 mb-2 sm:mb-3">
                                <span className="material-symbols-outlined text-sm sm:text-base text-secondary">api</span>
                                <span className="text-[10px] sm:text-xs font-extrabold uppercase tracking-wider text-secondary">
                                    Parâmetros de Integração (API Nowigo)
                                </span>
                            </div>

                            {/* Linha 3: Endpoint */}
                            <div className="space-y-1">
                                <label className="text-[10px] sm:text-xs font-extrabold uppercase tracking-wider text-primary/60">
                                    URL do Endpoint (API)
                                </label>
                                <div className="relative">
                                    <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-base sm:text-lg text-primary/45">
                                        link
                                    </span>
                                    <input
                                        className="w-full rounded-xl border border-slate-200 sm:border-2 bg-slate-50 py-2 sm:py-2.5 pl-9 sm:pl-10 pr-3 sm:pr-4 text-xs sm:text-sm font-medium text-primary transition-all placeholder:text-primary/35 focus:border-secondary focus:bg-white focus:ring-0 disabled:opacity-60"
                                        placeholder="https://feira.nowigo.com.br/app/sale.mdl"
                                        type="url"
                                        value={data.endpoint_url}
                                        onChange={(e) => setData("endpoint_url", e.target.value)}
                                        disabled={isSyncing || processing}
                                        required
                                    />
                                </div>
                                {errors.endpoint_url && <p className="text-[11px] sm:text-xs font-bold text-red-500">{errors.endpoint_url}</p>}
                            </div>

                            {/* Linha 3.5: Credenciais de Autenticação API */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-3">
                                <div className="space-y-1.5">
                                    <label className="text-xs font-extrabold uppercase tracking-wider text-primary/60">
                                        Usuário API Nowigo
                                    </label>
                                    <div className="relative">
                                        <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-lg text-primary/45">
                                            account_circle
                                        </span>
                                        <input
                                            className="w-full rounded-xl border-2 border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm font-medium text-primary transition-all placeholder:text-primary/35 focus:border-secondary focus:bg-white focus:ring-0 disabled:opacity-60"
                                            placeholder="Ex: feiramaster"
                                            type="text"
                                            value={data.api_username}
                                            onChange={(e) => setData("api_username", e.target.value)}
                                            disabled={isSyncing || processing}
                                        />
                                    </div>
                                    {errors.api_username && <p className="text-xs font-bold text-red-500">{errors.api_username}</p>}
                                </div>

                                <div className="space-y-1.5">
                                    <label className="text-xs font-extrabold uppercase tracking-wider text-primary/60">
                                        Senha API Nowigo
                                    </label>
                                    <div className="relative">
                                        <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-lg text-primary/45">
                                            lock
                                        </span>
                                        <input
                                            className="w-full rounded-xl border-2 border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm font-medium text-primary transition-all placeholder:text-primary/35 focus:border-secondary focus:bg-white focus:ring-0 disabled:opacity-60"
                                            placeholder="Preencha apenas para alterar"
                                            type="password"
                                            value={data.api_password}
                                            onChange={(e) => setData("api_password", e.target.value)}
                                            disabled={isSyncing || processing}
                                        />
                                    </div>
                                    {errors.api_password && <p className="text-xs font-bold text-red-500">{errors.api_password}</p>}
                                </div>
                            </div>
                        </div>

                        {/* Linha 4: Event ID e User ID */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                            <div className="space-y-1">
                                <label className="text-[10px] sm:text-xs font-extrabold uppercase tracking-wider text-primary/60">
                                    Event ID (External API)
                                </label>
                                <div className="relative">
                                    <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-base sm:text-lg text-primary/45">
                                        key
                                    </span>
                                    <input
                                        className="w-full rounded-xl border border-slate-200 sm:border-2 bg-slate-50 py-2 sm:py-2.5 pl-9 sm:pl-10 pr-3 sm:pr-4 text-xs sm:text-sm font-medium text-primary transition-all placeholder:text-primary/35 focus:border-secondary focus:bg-white focus:ring-0 disabled:opacity-60"
                                        placeholder="Ex: EVT-2025-SQ"
                                        type="text"
                                        value={data.evento_id_api}
                                        onChange={(e) => setData("evento_id_api", e.target.value)}
                                        disabled={isSyncing || processing}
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
                                        className="w-full rounded-xl border border-slate-200 sm:border-2 bg-slate-50 py-2 sm:py-2.5 pl-9 sm:pl-10 pr-3 sm:pr-4 text-xs sm:text-sm font-medium text-primary transition-all placeholder:text-primary/35 focus:border-secondary focus:bg-white focus:ring-0 disabled:opacity-60"
                                        placeholder="Ex: USER-123"
                                        type="text"
                                        value={data.user_id_api}
                                        onChange={(e) => setData("user_id_api", e.target.value)}
                                        disabled={isSyncing || processing}
                                        required
                                    />
                                </div>
                                {errors.user_id_api && <p className="text-[11px] sm:text-xs font-bold text-red-500">{errors.user_id_api}</p>}
                            </div>
                        </div>

                        {/* Mensagem de erro genérica da feira (ex: sincronização em andamento) */}
                        {(errors as any).feira && (
                            <div className="p-2.5 sm:p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-[11px] sm:text-xs font-bold">
                                {(errors as any).feira}
                            </div>
                        )}
                    </div>

                    {/* Footer Actions */}
                    <div className="flex shrink-0 items-center justify-end gap-2.5 sm:gap-3 border-t border-slate-200 bg-slate-50 px-4 py-3 sm:px-8 sm:py-5">
                        <button
                            type="button"
                            onClick={onClose}
                            className="rounded-lg px-4 sm:px-5 py-2 sm:py-2.5 text-xs sm:text-sm font-bold text-primary/65 transition-all hover:bg-primary/5 hover:text-primary"
                            disabled={processing}
                        >
                            Fechar
                        </button>
                        <button
                            type="submit"
                            disabled={processing || isSyncing}
                            className="flex items-center gap-1.5 sm:gap-2 rounded-xl bg-primary px-5 sm:px-7 py-2 sm:py-2.5 text-xs sm:text-sm font-extrabold text-white shadow-xl shadow-primary/20 transition-all hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            <span className="material-symbols-outlined text-base sm:text-lg">
                                {processing ? "progress_activity" : "save"}
                            </span>
                            <span>{processing ? "Salvando..." : "Salvar Alterações"}</span>
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
