import { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

type PdfViewerModalProps = {
    open: boolean;
    title: string;
    subtitle?: string;
    previewUrl?: string | null;
    downloadUrl?: string;
    onClose: () => void;
};

export default function PdfViewerModal({
    open,
    title,
    subtitle,
    previewUrl,
    downloadUrl,
    onClose,
}: PdfViewerModalProps) {
    const pagesContainerRef = useRef<HTMLDivElement>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [pageCount, setPageCount] = useState<number>(0);
    const [isSharing, setIsSharing] = useState(false);
    const [isDownloading, setIsDownloading] = useState(false);

    useEffect(() => {
        if (!open) return;

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                onClose();
            }
        };

        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        window.addEventListener('keydown', handleKeyDown);

        return () => {
            document.body.style.overflow = previousOverflow;
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [open, onClose]);

    useEffect(() => {
        if (!open) {
            setError(null);
            setPageCount(0);
            return;
        }

        if (!previewUrl) {
            setError('Pré-visualização indisponível para este relatório.');
            return;
        }

        let cancelled = false;
        let loadingTask: pdfjsLib.PDFDocumentLoadingTask | null = null;

        const renderPdf = async () => {
            setLoading(true);
            setError(null);
            setPageCount(0);

            if (pagesContainerRef.current) {
                pagesContainerRef.current.innerHTML = '';
            }

            try {
                const response = await fetch(previewUrl, { credentials: 'same-origin' });
                if (!response.ok) {
                    throw new Error(
                        response.status === 403
                            ? 'Link de visualização expirado. Recarregue a página.'
                            : 'Não foi possível carregar o PDF.',
                    );
                }

                const data = await response.arrayBuffer();
                if (cancelled) return;

                loadingTask = pdfjsLib.getDocument({ data });
                const pdf = await loadingTask.promise;
                if (cancelled) return;

                setPageCount(pdf.numPages);

                const container = pagesContainerRef.current;
                if (!container) return;

                const availableWidth = Math.max(container.clientWidth - 24, 280);
                const dpr = Math.min(window.devicePixelRatio || 1, 2);

                for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
                    if (cancelled) break;

                    const page = await pdf.getPage(pageNumber);
                    const baseViewport = page.getViewport({ scale: 1 });
                    const cssScale = availableWidth / baseViewport.width;
                    const viewport = page.getViewport({ scale: cssScale });

                    const pageWrapper = document.createElement('div');
                    pageWrapper.className =
                        'mx-auto mb-3 overflow-hidden rounded-lg bg-white shadow-md last:mb-0';
                    pageWrapper.style.width = `${Math.floor(viewport.width)}px`;

                    const canvas = document.createElement('canvas');
                    const context = canvas.getContext('2d');
                    if (!context) continue;

                    canvas.width = Math.floor(viewport.width * dpr);
                    canvas.height = Math.floor(viewport.height * dpr);
                    canvas.style.width = `${Math.floor(viewport.width)}px`;
                    canvas.style.height = `${Math.floor(viewport.height)}px`;
                    canvas.className = 'block';

                    pageWrapper.appendChild(canvas);
                    container.appendChild(pageWrapper);

                    context.setTransform(dpr, 0, 0, dpr, 0, 0);
                    await page.render({
                        canvas,
                        canvasContext: context,
                        viewport,
                    }).promise;
                }
            } catch (err: any) {
                if (!cancelled) {
                    setError(err?.message || 'Erro ao exibir o PDF dentro do aplicativo.');
                }
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        };

        renderPdf();

        return () => {
            cancelled = true;
            if (loadingTask) {
                loadingTask.destroy().catch(() => {});
            }
        };
    }, [open, previewUrl]);

    const handleDownload = async () => {
        if (!downloadUrl) return;
        setIsDownloading(true);
        try {
            const response = await fetch(downloadUrl, { credentials: 'same-origin' });
            if (!response.ok) {
                throw new Error('Falha ao baixar o arquivo.');
            }
            const blob = await response.blob();
            const objectUrl = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = objectUrl;
            link.download = `${title.replace(/[^a-zA-Z0-9_-]+/g, '_')}.pdf`;
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
        } catch {
            window.location.href = downloadUrl;
        } finally {
            setIsDownloading(false);
        }
    };

    const handleShare = async () => {
        if (!downloadUrl || !navigator.share) return;
        setIsSharing(true);
        try {
            const response = await fetch(downloadUrl, { credentials: 'same-origin' });
            const blob = await response.blob();
            const safeName = `${title.replace(/[^a-zA-Z0-9_-]+/g, '_')}.pdf`;
            const file = new File([blob], safeName, { type: 'application/pdf' });

            if (navigator.canShare && navigator.canShare({ files: [file] })) {
                await navigator.share({ title, files: [file] });
            } else {
                await navigator.share({ title, url: downloadUrl });
            }
        } catch {
            // Usuário cancelou o compartilhamento
        } finally {
            setIsSharing(false);
        }
    };

    if (!open) {
        return null;
    }

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-label={`Visualização de ${title}`}
            className="fixed inset-0 z-[70] flex flex-col bg-slate-950/90 backdrop-blur-sm sm:p-4"
        >
            <div className="flex h-full w-full flex-col overflow-hidden bg-slate-200 shadow-2xl sm:mx-auto sm:max-w-5xl sm:rounded-2xl pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
                {/* Header fixo */}
                <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-700/50 bg-[#283044] px-3 py-2.5 sm:px-5 sm:py-3 text-white font-manrope">
                    <button
                        type="button"
                        onClick={onClose}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 text-xs font-bold text-white transition hover:bg-white/20 active:scale-95"
                    >
                        <span className="material-symbols-outlined text-[18px]">arrow_back</span>
                        <span>Voltar</span>
                    </button>

                    <div className="min-w-0 flex-1 text-center px-2">
                        <p className="truncate text-xs sm:text-sm font-bold">{title}</p>
                        <p className="truncate text-[10px] text-slate-300">
                            {subtitle}
                            {pageCount > 0 ? ` • ${pageCount} ${pageCount === 1 ? 'página' : 'páginas'}` : ''}
                        </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                        {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
                            <button
                                type="button"
                                onClick={handleShare}
                                disabled={isSharing}
                                className="inline-flex items-center justify-center rounded-lg bg-white/10 p-1.5 text-white transition hover:bg-white/20 active:scale-95 disabled:opacity-50"
                                title="Compartilhar PDF"
                            >
                                <span className="material-symbols-outlined text-[18px]">share</span>
                            </button>
                        )}

                        {downloadUrl && (
                            <button
                                type="button"
                                onClick={handleDownload}
                                disabled={isDownloading}
                                className="inline-flex items-center gap-1 rounded-lg bg-blue-500 px-2.5 py-1.5 text-xs font-bold text-white transition hover:bg-blue-600 active:scale-95 disabled:opacity-60"
                                title="Baixar PDF"
                            >
                                <span className="material-symbols-outlined text-[18px]">
                                    {isDownloading ? 'progress_activity' : 'download'}
                                </span>
                                <span className="hidden sm:inline">{isDownloading ? 'Baixando...' : 'Baixar'}</span>
                            </button>
                        )}
                    </div>
                </div>

                {/* Área de visualização em Canvas */}
                <div className="relative flex-1 overflow-y-auto overflow-x-hidden p-3 sm:p-4">
                    {loading && (
                        <div className="flex items-center justify-center gap-2 py-8 text-xs font-bold text-slate-600">
                            <span className="material-symbols-outlined animate-spin text-[20px] text-primary">
                                progress_activity
                            </span>
                            <span>Carregando PDF...</span>
                        </div>
                    )}

                    {error && (
                        <div className="mx-auto my-8 flex max-w-sm flex-col items-center justify-center gap-3 rounded-2xl bg-white p-6 text-center shadow-sm">
                            <span className="material-symbols-outlined text-4xl text-red-500">error</span>
                            <p className="text-sm font-semibold text-slate-700">{error}</p>
                            {downloadUrl && (
                                <button
                                    type="button"
                                    onClick={handleDownload}
                                    className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-white shadow"
                                >
                                    <span className="material-symbols-outlined text-[18px]">download</span>
                                    Baixar PDF
                                </button>
                            )}
                        </div>
                    )}

                    <div ref={pagesContainerRef} className="w-full" />
                </div>
            </div>
        </div>
    );
}
