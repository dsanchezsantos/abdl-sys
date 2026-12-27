import { Link, usePage } from "@inertiajs/react";
import { useEffect, useRef, useState } from "react";

type SidebarKey = "dashboard" | "feiras" | "catalogo" | "cartoes" | "auditoria" | "relatorios" | "perfil" | "usuarios";

type AuthUser = {
    name: string;
    email: string;
    apelido?: string | null;
};

type AppSidebarProps = {
    activeItem?: SidebarKey;
};

const NAV_ITEMS: { key: SidebarKey; label: string; icon: string; routeName: string }[] = [
    { key: "dashboard", label: "Dashboard", icon: "dashboard", routeName: "dashboard" },
    { key: "catalogo", label: "Catálogo", icon: "menu_book", routeName: "catalogo.index" },
    { key: "cartoes", label: "Cartões", icon: "credit_card", routeName: "cartoes.index" },
    { key: "relatorios", label: "Relatórios", icon: "analytics", routeName: "relatorios.index" },
    { key: "usuarios", label: "Usuários", icon: "group", routeName: "usuarios.index" },
];

export default function AppSidebar({ activeItem = "dashboard" }: AppSidebarProps) {
    const page = usePage();
    const user = page.props.auth.user as AuthUser;
    const [mobileOpen, setMobileOpen] = useState(false);
    const [userMenuOpen, setUserMenuOpen] = useState(false);
    const userMenuRef = useRef<HTMLDivElement>(null);

    // Fecha os menus ao navegar entre rotas
    useEffect(() => {
        setMobileOpen(false);
        setUserMenuOpen(false);
    }, [page.url]);

    // Fecha o dropdown do usuário ao clicar fora ou pressionar Escape
    useEffect(() => {
        if (!userMenuOpen) {
            return;
        }

        const handleClickOutside = (event: MouseEvent) => {
            if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
                setUserMenuOpen(false);
            }
        };

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                setUserMenuOpen(false);
            }
        };

        document.addEventListener("mousedown", handleClickOutside);
        window.addEventListener("keydown", handleKeyDown);

        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
            window.removeEventListener("keydown", handleKeyDown);
        };
    }, [userMenuOpen]);

    // Fecha com tecla Escape e trava o scroll do fundo quando aberto no mobile
    useEffect(() => {
        if (!mobileOpen) {
            return;
        }

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                setMobileOpen(false);
            }
        };

        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        window.addEventListener("keydown", handleKeyDown);

        return () => {
            document.body.style.overflow = previousOverflow;
            window.removeEventListener("keydown", handleKeyDown);
        };
    }, [mobileOpen]);

    const itemClass = (key: SidebarKey) =>
        key === activeItem
            ? "flex items-center px-6 py-3.5 lg:py-3 text-white bg-white/10 font-bold border-l-4 border-blue-400 active:opacity-80 transition-all"
            : "flex items-center px-6 py-3.5 lg:py-3 text-slate-400 hover:text-white hover:bg-white/5 active:bg-white/10 transition-all duration-200";

    const closeMenu = () => {
        setMobileOpen(false);
        setUserMenuOpen(false);
    };

    return (
        <>
            {/* Navbar superior mobile */}
            <header className="fixed top-0 left-0 right-0 z-40 flex h-16 items-center justify-between bg-[#283044] px-4 shadow-md dark:bg-slate-950 font-manrope tracking-wide lg:hidden pt-[env(safe-area-inset-top)]">
                <Link
                    href={route("dashboard")}
                    className="flex flex-col leading-tight active:opacity-80 transition-opacity"
                >
                    <span className="text-base font-bold text-white tracking-widest uppercase">ABDL</span>
                    <span className="text-[10px] font-semibold text-slate-400">Auditoria e Análise Financeira</span>
                </Link>

                <button
                    type="button"
                    onClick={() => setMobileOpen((open) => !open)}
                    aria-label={mobileOpen ? "Fechar menu de navegação" : "Abrir menu de navegação"}
                    aria-expanded={mobileOpen}
                    aria-controls="app-sidebar-drawer"
                    className="flex h-11 w-11 items-center justify-center rounded-xl text-white transition-colors hover:bg-white/10 active:scale-95 focus:outline-none focus:ring-2 focus:ring-blue-400"
                >
                    <span className="material-symbols-outlined text-[26px]" aria-hidden="true">
                        {mobileOpen ? "close" : "menu"}
                    </span>
                </button>
            </header>

            {/* Backdrop escuro no mobile */}
            <div
                onClick={closeMenu}
                aria-hidden="true"
                className={`fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-[2px] transition-opacity duration-300 lg:hidden ${
                    mobileOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
                }`}
            />

            {/* Drawer lateral à direita no mobile / Sidebar fixa à esquerda no desktop */}
            <nav
                id="app-sidebar-drawer"
                aria-label="Navegação principal"
                className={`fixed top-0 right-0 lg:right-auto lg:left-0 h-dvh flex flex-col z-50 lg:z-40 bg-[#283044] dark:bg-slate-950 w-72 max-w-[85vw] lg:w-64 shadow-[-20px_0_40px_-10px_rgba(19,27,46,0.25)] lg:shadow-[20px_0_40px_-10px_rgba(19,27,46,0.12)] font-manrope tracking-wide transition-transform duration-300 ease-out lg:translate-x-0 pb-[env(safe-area-inset-bottom)] ${
                    mobileOpen ? "translate-x-0" : "translate-x-full"
                }`}
            >
                <div className="flex items-start justify-between px-6 py-6 lg:py-8 border-b border-white/10 lg:border-b-0">
                    <div>
                        <span className="text-lg font-bold text-white tracking-widest uppercase block">ABDL</span>
                        <span className="text-slate-400 text-xs font-semibold mt-1 block">Auditoria e Análise Financeira</span>
                    </div>

                    <button
                        type="button"
                        onClick={closeMenu}
                        aria-label="Fechar menu de navegação"
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 hover:text-white active:scale-95 transition lg:hidden"
                    >
                        <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                            close
                        </span>
                    </button>
                </div>

                <div className="flex flex-col flex-1 mt-2 lg:mt-4 overflow-y-auto">
                    {NAV_ITEMS.map((item) => (
                        <Link
                            key={item.key}
                            className={itemClass(item.key)}
                            href={route(item.routeName)}
                            onClick={closeMenu}
                        >
                            <span className="material-symbols-outlined mr-3" aria-hidden="true">
                                {item.icon}
                            </span>
                            <span>{item.label}</span>
                        </Link>
                    ))}
                </div>

                <div ref={userMenuRef} className="relative p-4 mt-auto border-t border-white/10 lg:border-t-0">
                    {userMenuOpen && (
                        <div
                            role="menu"
                            aria-label="Opções da conta"
                            className="absolute bottom-full left-4 right-4 mb-2 overflow-hidden rounded-xl border border-white/10 bg-[#1f2637] shadow-2xl"
                        >
                            <Link
                                href={route("profile.edit")}
                                role="menuitem"
                                onClick={closeMenu}
                                className="flex w-full items-center gap-3 px-4 py-3 text-sm font-semibold text-slate-200 transition-colors hover:bg-white/10 hover:text-white"
                            >
                                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                                    person
                                </span>
                                <span>Ver perfil</span>
                            </Link>
                            <div className="border-t border-white/10" />
                            <Link
                                href={route("logout")}
                                method="post"
                                as="button"
                                role="menuitem"
                                onClick={closeMenu}
                                className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm font-semibold text-red-300 transition-colors hover:bg-red-500/15 hover:text-red-200"
                            >
                                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                                    logout
                                </span>
                                <span>Sair da conta</span>
                            </Link>
                        </div>
                    )}

                    <button
                        type="button"
                        onClick={() => setUserMenuOpen((open) => !open)}
                        aria-haspopup="menu"
                        aria-expanded={userMenuOpen}
                        className="flex w-full items-center gap-3 rounded-xl p-2 text-left transition-colors hover:bg-white/5 group focus:outline-none focus:ring-2 focus:ring-blue-400"
                    >
                        <img
                            alt="User"
                            className="w-10 h-10 shrink-0 rounded-full object-cover border-2 border-white/10 group-hover:border-blue-400 transition-all"
                            src={`https://ui-avatars.com/api/?name=${encodeURIComponent(user.name)}&background=00246a&color=fff`}
                        />
                        <div className="min-w-0 flex-1 overflow-hidden">
                            <p className="text-white text-sm font-bold truncate">{user.apelido || user.name}</p>
                            <p className="text-slate-400 text-[11px] truncate">Opções da conta</p>
                        </div>
                        <span
                            className={`material-symbols-outlined shrink-0 text-[20px] text-slate-400 transition-transform duration-200 ${
                                userMenuOpen ? "rotate-180 text-white" : ""
                            }`}
                            aria-hidden="true"
                        >
                            expand_less
                        </span>
                    </button>
                </div>
            </nav>
        </>
    );
}
