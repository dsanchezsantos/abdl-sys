const CACHE_NAME = 'abdl-pwa-v3';
const STATIC_ASSETS = [
    '/manifest.json?v=3',
    '/abdl_logo.png',
    '/apple-touch-icon.png',
    '/icons/apple-touch-icon.png',
    '/icons/icon-192x192.png',
    '/icons/icon-512x512.png',
    '/icons/icon-maskable-512x512.png',
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches
            .open(CACHE_NAME)
            .then((cache) => cache.addAll(STATIC_ASSETS))
            .then(() => self.skipWaiting()),
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches
            .keys()
            .then((keys) =>
                Promise.all(
                    keys
                        .filter((key) => key !== CACHE_NAME)
                        .map((key) => caches.delete(key)),
                ),
            )
            .then(() => self.clients.claim()),
    );
});

self.addEventListener('fetch', (event) => {
    const { request } = event;

    if (request.method !== 'GET') {
        return;
    }

    const url = new URL(request.url);
    if (url.origin !== self.location.origin) {
        return;
    }

    // Não interceptar requisições Inertia ou rotas de API/autenticação
    if (request.headers.get('X-Inertia')) {
        return;
    }

    const isStaticAsset =
        url.pathname.startsWith('/icons/') ||
        url.pathname.startsWith('/build/assets/') ||
        url.pathname === '/abdl_logo.png' ||
        url.pathname === '/manifest.json' ||
        url.pathname === '/manifest.webmanifest';

    if (isStaticAsset) {
        event.respondWith(
            caches.match(request).then((cached) => {
                const networkFetch = fetch(request)
                    .then((response) => {
                        if (response && response.status === 200) {
                            const clone = response.clone();
                            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
                        }
                        return response;
                    })
                    .catch(() => cached);

                return cached || networkFetch;
            }),
        );
        return;
    }

    // Network-first para páginas/navegação
    event.respondWith(fetch(request).catch(() => caches.match(request)));
});
