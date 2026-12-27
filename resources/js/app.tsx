import '../css/app.css';
import './bootstrap';

import PwaSplashScreen from '@/Components/PwaSplashScreen';
import { createInertiaApp } from '@inertiajs/react';
import { resolvePageComponent } from 'laravel-vite-plugin/inertia-helpers';
import { createRoot } from 'react-dom/client';

const appName = import.meta.env.VITE_APP_NAME || 'ABDL';

if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js?v=4').catch(() => {
            // Falha silenciosa em ambientes sem suporte/HTTPS
        });
    });
}

createInertiaApp({
    title: (title) => (!title || title === appName ? appName : `${title} - ${appName}`),
    resolve: (name) =>
        resolvePageComponent(
            `./Pages/${name}.tsx`,
            import.meta.glob('./Pages/**/*.tsx'),
        ),
    setup({ el, App, props }) {
        const root = createRoot(el);

        root.render(
            <>
                <PwaSplashScreen />
                <App {...props} />
            </>,
        );
    },
    progress: {
        color: '#4B5563',
    },
});
