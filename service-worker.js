/* Network-first navigation; only a generic offline page is cached. Never cache user data. */
const prefix = 'limba-offline:' + self.registration.scope + ':';
const cacheName = prefix + 'limba-premium-3';
const offlineURL = new URL('offline.html', self.registration.scope).href;
const offlineCSS = new URL('offline.css', self.registration.scope).href;
self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll([
    new Request(offlineURL,{cache:'reload',credentials:'omit'}), new Request(offlineCSS,{cache:'reload',credentials:'omit'})
  ])));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith(prefix) && key !== cacheName).map(key => caches.delete(key)))));
});
self.addEventListener('fetch', event => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin || !url.href.startsWith(self.registration.scope)) return;
  if (url.href === offlineCSS || url.href === offlineURL) {
    event.respondWith(caches.open(cacheName).then(cache => cache.match(req)).then(cached => cached || fetch(req)));
  } else if (req.mode === 'navigate') {
    // HTTP errors are returned unchanged. Only a failed network request gets a generic page.
    event.respondWith(fetch(req).catch(async () => {
      const fallback = await (await caches.open(cacheName)).match(offlineURL);
      if (!fallback) return Response.error();
      // A failed deep-link navigation keeps its original URL, so use the scoped absolute CSS URL.
      const escapedCSS = offlineCSS.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
      const html = (await fallback.text()).replace('href="offline.css"', `href="${escapedCSS}"`);
      const headers = new Headers(fallback.headers);
      headers.delete('content-length'); headers.delete('content-encoding');
      headers.set('content-type','text/html; charset=utf-8'); headers.set('cache-control','no-store');
      return new Response(html,{status:503,headers});
    }));
  }
});
