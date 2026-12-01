/* eslint-disable no-restricted-globals */
/*
 * VnMusic service worker.
 *
 * Estratégia:
 *  - Instalação: pré-carrega o index.html e todos os assets referenciados nele
 *    (JS/CSS com hash produzidos pelo Vite), o manifest e os ícones.
 *  - Navegação: network-first com fallback para o index em cache.
 *  - Assets: cache-first com atualização em segundo plano.
 *  - Áudio nunca passa por aqui — vive no IndexedDB do dispositivo.
 */

const CACHE_NAME = 'vnmusic-shell-v1';
const SCOPE = self.registration.scope;

function scoped(url) {
  return new URL(url, SCOPE).href;
}

const STATIC_URLS = [
  scoped('./'),
  scoped('index.html'),
  scoped('manifest.webmanifest'),
  scoped('favicon.svg'),
  scoped('icons/icon-192.png'),
  scoped('icons/icon-512.png'),
  scoped('icons/maskable-512.png'),
  scoped('icons/apple-touch-icon.png'),
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      // O index é a fonte de verdade para descobrir os nomes com hash.
      try {
        const response = await fetch(scoped('index.html'), { cache: 'reload' });
        if (response.ok) {
          const html = await response.clone().text();
          await cache.put(scoped('index.html'), response.clone());
          await cache.put(scoped('./'), response.clone());

          const assetUrls = new Set(STATIC_URLS);
          const attributeRe = /(?:src|href)="([^"]+)"/g;
          let match;
          while ((match = attributeRe.exec(html)) !== null) {
            const value = match[1];
            if (!value || value.startsWith('data:') || value.startsWith('http')) continue;
            const url = new URL(value, scoped('index.html')).href;
            if (url.startsWith(SCOPE)) assetUrls.add(url);
          }
          await Promise.allSettled([...assetUrls].map((url) => cache.add(url)));
        }
      } catch {
        // Sem rede durante a instalação: os assets serão guardados à medida
        // que forem pedidos (runtime caching).
      }
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith('vnmusic-') && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Navegação: rede primeiro, cache como rede de segurança (offline).
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(request);
          if (response.ok) {
            const cache = await caches.open(CACHE_NAME);
            await cache.put(scoped('index.html'), response.clone());
            await cache.put(scoped('./'), response.clone());
          }
          return response;
        } catch {
          const cache = await caches.open(CACHE_NAME);
          return (
            (await cache.match(scoped('./'))) ||
            (await cache.match(scoped('index.html'))) ||
            new Response('VnMusic está offline e ainda não foi guardado.', {
              status: 503,
              headers: { 'Content-Type': 'text/plain; charset=utf-8' },
            })
          );
        }
      })()
    );
    return;
  }

  // Assets estáticos: cache primeiro, com revalidação em segundo plano.
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request);
      if (cached) {
        return cached;
      }
      try {
        const response = await fetch(request);
        if (response.ok && response.type === 'basic') {
          cache.put(request, response.clone());
        }
        return response;
      } catch {
        return new Response('', { status: 504, statusText: 'Offline' });
      }
    })()
  );
});
