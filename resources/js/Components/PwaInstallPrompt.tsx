import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
    readonly platforms: string[];
    readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
    prompt(): Promise<void>;
}

const DISMISS_KEY = 'abdl_pwa_install_dismissed_at';
const DISMISS_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 dias
const SHOW_DELAY_MS = 1800; // Aguarda a splash screen de 1.4s finalizar

function isStandaloneMode(): boolean {
    if (typeof window === 'undefined') return false;
    return (
        window.matchMedia('(display-mode: standalone)').matches ||
        (window.navigator as Navigator & { standalone?: boolean }).standalone === true
    );
}

function isIosDevice(): boolean {
    if (typeof window === 'undefined') return false;
    const ua = window.navigator.userAgent || '';
    const isClassicIos = /iphone|ipad|ipod/i.test(ua);
    const isIpadOs = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
    return isClassicIos || isIpadOs;
}

function isAndroidDevice(): boolean {
    if (typeof window === 'undefined') return false;
    return /android/i.test(window.navigator.userAgent || '');
}

function wasRecentlyDismissed(): boolean {
    try {
        const raw = localStorage.getItem(DISMISS_KEY);
        if (!raw) return false;
        const ts = parseInt(raw, 10);
        return !Number.isNaN(ts) && Date.now() - ts < DISMISS_TTL_MS;
    } catch {
        return false;
    }
}

export default function PwaInstallPrompt() {
    const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
    const [mode, setMode] = useState<'android' | 'ios' | null>(null);
    const [installing, setInstalling] = useState(false);

    useEffect(() => {
        if (isStandaloneMode() || wasRecentlyDismissed()) {
            return;
        }

        let iosTimer: number | undefined;
        let androidTimer: number | undefined;

        if (isIosDevice()) {
            iosTimer = window.setTimeout(() => {
                setMode('ios');
            }, SHOW_DELAY_MS);
        }

        const handleBeforeInstallPrompt = (event: Event) => {
            event.preventDefault();
            const promptEvent = event as BeforeInstallPromptEvent;
            setDeferredPrompt(promptEvent);

            if (isAndroidDevice()) {
                androidTimer = window.setTimeout(() => {
                    setMode('android');
                }, SHOW_DELAY_MS);
            }
        };

        const handleAppInstalled = () => {
            setMode(null);
            setDeferredPrompt(null);
        };

        window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
        window.addEventListener('appinstalled', handleAppInstalled);

        return () => {
            if (iosTimer) window.clearTimeout(iosTimer);
            if (androidTimer) window.clearTimeout(androidTimer);
            window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
            window.removeEventListener('appinstalled', handleAppInstalled);
        };
    }, []);

    const handleDismiss = () => {
        try {
            localStorage.setItem(DISMISS_KEY, String(Date.now()));
        } catch {
            // Ignora indisponibilidade de localStorage
        }
        setMode(null);
    };

    const handleAndroidInstall = async () => {
        if (!deferredPrompt) return;
        setInstalling(true);
        try {
            await deferredPrompt.prompt();
            const choice = await deferredPrompt.userChoice;
            if (choice.outcome === 'accepted') {
                setMode(null);
                setDeferredPrompt(null);
            } else {
                handleDismiss();
            }
        } finally {
            setInstalling(false);
        }
    };

    if (!mode) {
        return null;
    }

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-label={mode === 'android' ? 'Instalar aplicativo ABDL' : 'Como instalar o ABDL no iPhone'}
            className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-slate-950/50 p-3 sm:p-6 backdrop-blur-[2px]"
        >
            <div className="w-full max-w-sm overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl font-manrope pb-[env(safe-area-inset-bottom)]">
                {/* Cabeçalho */}
                <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3">
                    <div className="flex items-center gap-3">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
                            <img
                                src="/icons/icon-192x192.png"
                                alt="Ícone ABDL"
                                className="h-full w-full rounded-xl object-contain"
                            />
                        </div>
                        <div>
                            <h3 className="text-base font-extrabold text-[#283044] leading-tight">
                                {mode === 'android' ? 'Instalar o app ABDL' : 'Instalar no iPhone'}
                            </h3>
                            <p className="text-xs font-medium text-slate-500 mt-0.5">
                                {mode === 'android'
                                    ? 'Acesso rápido direto da tela inicial'
                                    : 'Adicione o ABDL à sua Tela de Início'}
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={handleDismiss}
                        aria-label="Fechar aviso de instalação"
                        className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
                    >
                        <span className="material-symbols-outlined text-[20px]">close</span>
                    </button>
                </div>

                {/* Conteúdo Android */}
                {mode === 'android' && (
                    <div className="px-5 pb-5 pt-1 space-y-4">
                        <p className="text-xs leading-relaxed text-slate-600">
                            Instale o aplicativo para abrir em tela cheia, com carregamento mais rápido e experiência nativa no seu Android.
                        </p>

                        <div className="flex items-center gap-2.5">
                            <button
                                type="button"
                                onClick={handleDismiss}
                                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-600 transition hover:bg-slate-100 active:scale-[0.98]"
                            >
                                Agora não
                            </button>
                            <button
                                type="button"
                                onClick={handleAndroidInstall}
                                disabled={installing}
                                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#283044] px-4 py-2.5 text-xs font-extrabold text-white shadow-lg shadow-[#283044]/20 transition hover:bg-[#1f2637] active:scale-[0.98] disabled:opacity-60"
                            >
                                <span className="material-symbols-outlined text-[16px]">download</span>
                                {installing ? 'Instalando...' : 'Instalar'}
                            </button>
                        </div>
                    </div>
                )}

                {/* Conteúdo iOS */}
                {mode === 'ios' && (
                    <div className="px-5 pb-5 pt-1 space-y-4">
                        <ol className="space-y-3 text-xs text-slate-700">
                            <li className="flex items-start gap-3">
                                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#283044] text-[11px] font-extrabold text-white">
                                    1
                                </span>
                                <span className="pt-0.5 leading-relaxed">
                                    Toque no botão <strong>Compartilhar</strong>{' '}
                                    <span
                                        className="inline-flex align-middle items-center justify-center rounded-md border border-slate-200 bg-slate-50 px-1 py-0.5 text-[#007aff]"
                                        aria-hidden="true"
                                    >
                                        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-none stroke-current stroke-2">
                                            <path d="M12 3v12" strokeLinecap="round" strokeLinejoin="round" />
                                            <path d="m8 7 4-4 4 4" strokeLinecap="round" strokeLinejoin="round" />
                                            <path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" strokeLinecap="round" strokeLinejoin="round" />
                                        </svg>
                                    </span>{' '}
                                    na barra inferior do Safari.
                                </span>
                            </li>
                            <li className="flex items-start gap-3">
                                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#283044] text-[11px] font-extrabold text-white">
                                    2
                                </span>
                                <span className="pt-0.5 leading-relaxed">
                                    Role as opções para baixo e toque em <strong>&ldquo;Adicionar à Tela de Início&rdquo;</strong>.
                                </span>
                            </li>
                            <li className="flex items-start gap-3">
                                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#283044] text-[11px] font-extrabold text-white">
                                    3
                                </span>
                                <span className="pt-0.5 leading-relaxed">
                                    Toque em <strong>&ldquo;Adicionar&rdquo;</strong> no canto superior direito para concluir.
                                </span>
                            </li>
                        </ol>

                        <button
                            type="button"
                            onClick={handleDismiss}
                            className="w-full rounded-xl bg-[#283044] px-4 py-2.5 text-xs font-extrabold text-white shadow-lg shadow-[#283044]/20 transition hover:bg-[#1f2637] active:scale-[0.98]"
                        >
                            Entendi
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}
