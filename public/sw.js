const CORE_CACHE = 'mr1-core-v3';
const MUSHAF_CACHE = 'mr1-mushaf-offline-v1';
const TAFSIR_CACHE = 'mr1-tafsir-offline-v1';

const ON_DEMAND_OFFLINE_DATA = new Set([
  '/data/tafsir-muyassar.json',
  '/data/cities.json',
  '/data/hadith-library.json',
  '/data/asma-ul-husna.json',
  '/data/duas-ruqyah.json',
  '/data/asbab-nuzul.json',
]);

let manifestCache = null;

async function getManifest() {
  if (manifestCache) return manifestCache;
  try {
    const res = await fetch('/sw-manifest.json', { cache: 'no-store' });
    if (res.ok) manifestCache = await res.json();
  } catch { /* ignore */ }
  return manifestCache || { core: [], mushaf: ['/fonts/qmh-madina.woff2'] };
}

function isMushafPath(pathname, manifest) {
  if (manifest?.mushaf?.includes(pathname)) return true;
  return pathname.startsWith('/fonts/qmh-madina') || /\/assets\/Mushaf-.*\.js$/.test(pathname);
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const manifest = await getManifest();
    const coreUrls = Array.isArray(manifest.core) ? manifest.core : [];
    if (coreUrls.length) {
      const cache = await caches.open(CORE_CACHE);
      await Promise.allSettled(coreUrls.map(async (url) => {
        try {
          const res = await fetch(url);
          if (res.ok) await cache.put(url, res);
        } catch { /* ignore individual precache misses */ }
      }));
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys
        .filter((key) => key.startsWith('mr1-core-') && key !== CORE_CACHE)
        .map((key) => caches.delete(key)),
    );
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith((async () => {
    const manifest = await getManifest();

    if (isMushafPath(url.pathname, manifest)) {
      const mushafCache = await caches.open(MUSHAF_CACHE);
      const downloaded = await mushafCache.match(url.pathname);
      if (downloaded) return downloaded;
      return fetch(request);
    }

    if (ON_DEMAND_OFFLINE_DATA.has(url.pathname)) {
      const tafsirCache = await caches.open(TAFSIR_CACHE);
      const downloaded = await tafsirCache.match(url.pathname);
      if (downloaded) return downloaded;
      try {
        const res = await fetch(request);
        if (res && res.ok) tafsirCache.put(url.pathname, res.clone()).catch(() => {});
        return res;
      } catch {
        throw new Error('Offline resource unavailable');
      }
    }

    const coreCache = await caches.open(CORE_CACHE);
    try {
      const response = await fetch(request);
      if (response && response.ok && (manifest.core?.includes(url.pathname) || /\/assets\/.*\.js$/.test(url.pathname))) {
        coreCache.put(url.pathname, response.clone()).catch(() => {});
      }
      return response;
    } catch {
      const cached = await coreCache.match(url.pathname) || await coreCache.match(request);
      if (cached) return cached;
      if (request.mode === 'navigate') {
        const index = await coreCache.match('/index.html') || await coreCache.match('/');
        if (index) return index;
      }
      throw new Error('Offline resource unavailable');
    }
  })());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const route = event.notification.data?.route || '/';
  event.waitUntil((async () => {
    const clientsList = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const targetUrl = `/#${route.startsWith('/') ? route : `/${route}`}`;
    for (const client of clientsList) {
      if ('focus' in client) {
        await client.focus();
        client.postMessage({ type: 'mr1-navigate', route });
        return;
      }
    }
    await self.clients.openWindow(targetUrl);
  })());
});
