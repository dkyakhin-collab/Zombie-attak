const CACHE_PREFIX = 'zombie-attack-cache-';
const CACHE_NAME = CACHE_PREFIX + 'v2';
const CORE_ASSETS = ['./', './index.html', './manifest.json', './icons/icon.svg'];

self.addEventListener('install', event => {
    event.waitUntil((async () => {
        const cache = await caches.open(CACHE_NAME);
        await Promise.allSettled(CORE_ASSETS.map(async path => {
            try {
                const response = await fetch(path, { cache: 'reload' });
                if (response.ok) await cache.put(path, response);
            } catch (error) {}
        }));
        await self.skipWaiting();
    })());
});

self.addEventListener('activate', event => {
    event.waitUntil((async () => {
        const names = await caches.keys();
        await Promise.all(names
            .filter(name => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
            .map(name => caches.delete(name)));
        await self.clients.claim();
    })());
});

self.addEventListener('fetch', event => {
    const request = event.request;
    if (request.method !== 'GET') return;
    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return;

    if (request.mode === 'navigate') {
        event.respondWith((async () => {
            try {
                const response = await fetch(request);
                if (response && response.ok) {
                    const cache = await caches.open(CACHE_NAME);
                    cache.put('./index.html', response.clone()).catch(() => {});
                }
                return response;
            } catch (error) {
                const cache = await caches.open(CACHE_NAME);
                return (await cache.match('./index.html')) || (await cache.match('./')) ||
                    new Response('Офлайн: страница игры пока не сохранена.', {
                        status: 503,
                        headers: { 'Content-Type': 'text/plain; charset=utf-8' }
                    });
            }
        })());
        return;
    }

    event.respondWith((async () => {
        const cache = await caches.open(CACHE_NAME);
        const cached = await cache.match(request);
        if (cached) return cached;
        try {
            const response = await fetch(request);
            if (response && response.ok) cache.put(request, response.clone()).catch(() => {});
            return response;
        } catch (error) {
            return new Response('Ресурс недоступен без подключения к сети.', {
                status: 503,
                headers: { 'Content-Type': 'text/plain; charset=utf-8' }
            });
        }
    })());
});
