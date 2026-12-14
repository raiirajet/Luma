// Do not register from offline previews or embedded frames.
if ('serviceWorker' in navigator && window.isSecureContext && window.top === window.self && !/preview\.html$/.test(location.pathname)) {
  window.addEventListener('load', () => {
    // Resolve from the root registration script, including GitHub Pages subpaths.
    if (!window.LIMBA_OFFLINE_PREVIEW) navigator.serviceWorker.register(new URL('service-worker.js', document.baseURI), {scope:'./', updateViaCache:'none'}).catch(() => {});
  }, {once:true});
}
