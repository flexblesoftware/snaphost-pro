/*! coi-serviceworker - enables Cross-Origin Isolation on static hosts like GitHub Pages */
if (typeof window === 'undefined') {
  self.addEventListener('install', () => self.skipWaiting());
  self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

  self.addEventListener('fetch', (event) => {
    const request = event.request;
    if (request.cache === 'only-if-cached' && request.mode !== 'same-origin') {
      return;
    }

    const requestUrl = new URL(request.url);
    if (requestUrl.origin !== self.location.origin) {
      return;
    }

    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.status === 0) {
            return response;
          }
          const headers = new Headers(response.headers);
          headers.set('Cross-Origin-Embedder-Policy', 'require-corp');
          headers.set('Cross-Origin-Opener-Policy', 'same-origin');
          return new Response(response.body, {
            status: response.status,
            statusText: response.statusText,
            headers
          });
        })
        .catch((err) => {
          throw err;
        })
    );
  });
} else {
  (function () {
    if (window.crossOriginIsolated) {
      sessionStorage.removeItem('snaphost_coi_reloaded');
      return;
    }
    if (!window.isSecureContext || !('serviceWorker' in navigator)) {
      return;
    }

    const triggerReload = () => {
      if (!sessionStorage.getItem('snaphost_coi_reloaded')) {
        sessionStorage.setItem('snaphost_coi_reloaded', '1');
        window.location.reload();
      }
    };

    navigator.serviceWorker
      .register('./coi-serviceworker.js')
      .then((registration) => {
        if (registration.active && !navigator.serviceWorker.controller) {
          triggerReload();
          return;
        }
        navigator.serviceWorker.addEventListener('controllerchange', triggerReload, {
          once: true
        });
      })
      .catch(() => {
        // Ignore registration errors if unsupported
      });
  })();
}
