/* Spider Clock service worker — makes the installed app work offline.
   Packed at the site root as sw.js (scope "/"); in the artifact preview
   it registers from assets/ instead, where it simply stays out of the way.
   Navigations are network-first so a fresh deploy always wins; static
   assets are stale-while-revalidate. Cross-origin requests (live
   headlines / Dow) are never cached. Bump VERSION to flush old caches. */
var VERSION = "spider-clock-v1";

function appRoot() {
  var scope = self.registration.scope;
  return scope.replace(/assets\/$/, "");
}

function precacheList() {
  var root = appRoot();
  return [
    root,
    root + "index.html",
    root + "assets/manifest.webmanifest",
    root + "assets/three.min.js",
    root + "assets/angela-button.webp",
    root + "assets/clock-spider-body.png",
    root + "assets/clock-spider-molten.png",
    root + "assets/icon-192.png?v=2",
    root + "assets/icon-512.png?v=2",
    root + "assets/icon-maskable-512.png?v=2",
    root + "assets/apple-touch-icon.png?v=2",
    root + "assets/favicon-32.png?v=2"
  ];
}

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(VERSION).then(function (cache) {
      return Promise.all(
        precacheList().map(function (url) {
          return cache.add(url).catch(function () {});
        })
      );
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.map(function (key) {
          return key === VERSION ? null : caches.delete(key);
        })
      );
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;
  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return; /* live data: network only */

  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(VERSION).then(function (cache) { cache.put(req, copy); });
        return res;
      }).catch(function () {
        return caches.match(req, { ignoreSearch: true })
          .then(function (hit) { return hit || caches.match(appRoot()); });
      })
    );
    return;
  }

  event.respondWith(
    caches.match(req).then(function (hit) {
      var refresh = fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(VERSION).then(function (cache) { cache.put(req, copy); });
        }
        return res;
      }).catch(function () { return hit; });
      return hit || refresh;
    })
  );
});
