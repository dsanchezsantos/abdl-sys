import { useEffect, useState } from 'react';

const SPLASH_DURATION_MS = 1400;
const FADE_OUT_MS = 250;
const SESSION_KEY = 'abdl_splash_shown';

export default function PwaSplashScreen() {
    const [visible, setVisible] = useState<boolean>(() => {
        if (typeof window === 'undefined') return false;
        try {
            return !sessionStorage.getItem(SESSION_KEY);
        } catch {
            return true;
        }
    });
    const [fadingOut, setFadingOut] = useState(false);

    useEffect(() => {
        if (!visible) return;

        try {
            sessionStorage.setItem(SESSION_KEY, '1');
        } catch {
            // Ignora indisponibilidade de sessionStorage
        }

        const fadeTimer = window.setTimeout(() => {
            setFadingOut(true);
        }, SPLASH_DURATION_MS);

        const hideTimer = window.setTimeout(() => {
            setVisible(false);
        }, SPLASH_DURATION_MS + FADE_OUT_MS);

        return () => {
            window.clearTimeout(fadeTimer);
            window.clearTimeout(hideTimer);
        };
    }, [visible]);

    if (!visible) {
        return null;
    }

    return (
        <div
            role="status"
            aria-label="Carregando aplicativo ABDL"
            className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-white px-6 transition-opacity duration-200 ${
                fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
            }`}
        >
            <style>{`
                @keyframes abdl-splash-progress {
                    from {
                        width: 0%;
                    }
                    to {
                        width: 100%;
                    }
                }
                @keyframes abdl-splash-pop {
                    from {
                        opacity: 0;
                        transform: translateY(8px) scale(0.96);
                    }
                    to {
                        opacity: 1;
                        transform: translateY(0) scale(1);
                    }
                }
            `}</style>

            <div className="flex w-full max-w-[260px] flex-col items-center text-center animate-[abdl-splash-pop_360ms_ease-out_both]">
                <div className="mb-5 flex h-24 w-24 items-center justify-center rounded-3xl border border-slate-200/80 bg-white p-4 shadow-[0_20px_50px_-20px_rgba(40,48,68,0.35)]">
                    <img
                        src="/abdl_logo.png"
                        alt="ABDL"
                        className="h-full w-full object-contain"
                    />
                </div>

                <h1 className="font-manrope text-2xl font-extrabold tracking-[0.2em] text-[#283044] uppercase">
                    ABDL
                </h1>
                <p className="mt-1 text-xs font-semibold text-slate-500">
                    Auditoria e Análise Financeira
                </p>

                {/* Barra de progresso (1.4s) */}
                <div className="mt-8 w-full overflow-hidden rounded-full bg-slate-200/80 h-1.5">
                    <div
                        className="h-full rounded-full bg-gradient-to-r from-[#283044] via-[#00246a] to-[#087ab2]"
                        style={{
                            animation: `abdl-splash-progress ${SPLASH_DURATION_MS}ms cubic-bezier(0.22, 1, 0.36, 1) forwards`,
                        }}
                    />
                </div>
            </div>
        </div>
    );
}
