const CORE_CACHE = 'mr1-core-v4';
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

async function fetchManifest({ forceNetwork = false } = {}) {
  try {
    const res = await fetch('/sw-manifest.json', { cache: forceNetwork ? 'no-store' : 'default' });
    if (res.ok) {
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const json = await res.json();
        const cache = await caches.open(CORE_CACHE);
        cache.put('/sw-manifest.json', new Response(JSON.stringify(json), {
          headers: { 'Content-Type': 'application/json' },
        })).catch(() => {});
        return json;
      }
    }
  } catch { /* fallback to cached manifest */ }

  try {
    const cache = await caches.open(CORE_CACHE);
    const cached = await cache.match('/sw-manifest.json');
    if (cached) return await cached.json();
  } catch { /* ignore */ }

  return { core: [], mushaf: ['/fonts/qmh-madina.woff2'] };
}

function isMushafPath(pathname, manifest) {
  if (manifest?.mushaf?.includes(pathname)) return true;
  return pathname.startsWith('/fonts/qmh-madina') || /\/assets\/Mushaf-.*\.js$/.test(pathname);
}

function offlineHtmlFallback() {
  const html = `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>MR1 Islamic — وضع عدم الاتصال</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:#0E1412;color:#F2EFE8;font-family:system-ui,-apple-system,sans-serif;text-align:center}.box{max-width:420px;padding:28px;border-radius:18px;background:#151E1B;border:1px solid #2F4039}h1{margin:0 0 10px;font-size:20px;color:#E2C07A}p{margin:0 0 18px;line-height:1.8;color:#B6BFB8;font-size:14px}button{border:0;border-radius:10px;padding:10px 18px;background:#D8B46A;color:#141E1A;font-weight:700;cursor:pointer}</style></head><body><main class="box"><h1>أنت الآن في وضع عدم الاتصال</h1><p>تعذّر تحميل هذه الصفحة من الشبكة. تحقّق من الاتصال بالإنترنت أو افتح الأقسام المحفوظة أوفلاين.</p><button onclick="location.reload()">إعادة المحاولة</button></main></body></html>`;
  return new Response(html, {
    status: 503,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const manifest = await fetchManifest({ forceNetwork: true });
    const coreUrls = Array.isArray(manifest.core) ? manifest.core : [];
    if (coreUrls.length) {
      const cache = await caches.open(CORE_CACHE);
      await Promise.allSettled(coreUrls.map(async (url) => {
        try {
          const res = await fetch(url, { cache: 'reload' });
          if (res.ok) await cache.put(url, res);
        } catch { /* ignore individual precache misses */ }
      }));
    }
    // First installation activates immediately; subsequent updates notify the UI and wait for SKIP_WAITING
    if (!self.registration.active) {
      await self.skipWaiting();
    }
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

    // Prune stale core assets not present in the latest manifest
    try {
      const manifest = await fetchManifest({ forceNetwork: false });
      const keep = new Set([...(manifest.core || []), '/sw-manifest.json']);
      const cache = await caches.open(CORE_CACHE);
      const cachedRequests = await cache.keys();
      await Promise.all(
        cachedRequests.map((req) => {
          const path = new URL(req.url).pathname;
          return keep.has(path) ? Promise.resolve() : cache.delete(req);
        }),
      );
    } catch { /* ignore pruning errors */ }

    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  const type = event.data?.type;
  if (type === 'SKIP_WAITING') {
    self.skipWaiting();
  } else if (type === 'CLEAR_CORE_CACHE') {
    event.waitUntil((async () => {
      await caches.delete(CORE_CACHE);
    })());
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname === '/sw.js' || url.pathname === '/sw-manifest.json') {
    return;
  }

  event.respondWith((async () => {
    const manifest = await fetchManifest({ forceNetwork: false });

    if (isMushafPath(url.pathname, manifest)) {
      const mushafCache = await caches.open(MUSHAF_CACHE);
      const downloaded = await mushafCache.match(url.pathname);
      if (downloaded) return downloaded;
      try {
        return await fetch(request);
      } catch {
        return new Response('Mushaf offline resource unavailable', { status: 503 });
      }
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
        return new Response(JSON.stringify({ error: 'offline' }), {
          status: 503,
          headers: { 'Content-Type': 'application/json; charset=utf-8' },
        });
      }
    }

    const coreCache = await caches.open(CORE_CACHE);
    const isHashedAsset = /^\/assets\/.+-[A-Za-z0-9_-]{6,}\.(js|css|woff2?|webp|png|svg)$/.test(url.pathname);
    if (isHashedAsset) {
      const cachedAsset = await coreCache.match(url.pathname);
      if (cachedAsset) return cachedAsset;
    }

    try {
      const response = await fetch(request);
      if (response && response.ok && (manifest.core?.includes(url.pathname) || /\/assets\/.*\.(js|css|woff2?)$/.test(url.pathname))) {
        coreCache.put(url.pathname, response.clone()).catch(() => {});
      }
      return response;
    } catch {
      const cached = await coreCache.match(url.pathname) || await coreCache.match(request);
      if (cached) return cached;
      if (request.mode === 'navigate') {
        const index = await coreCache.match('/index.html') || await coreCache.match('/');
        if (index) return index;
        return offlineHtmlFallback();
      }
      return new Response('Offline resource unavailable', { status: 503 });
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
