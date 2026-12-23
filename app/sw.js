// Offline: keep the app's own files on the phone, and fonts once they've loaded.
// Bump VERSION whenever an app file changes, so phones pick up the new one.
const VERSION = "akonta-v14";
const FILES = ["./", "index.html", "app.css", "coin.svg", "icon-180.png", "icon-192.png", "icon-512.png", "manifest.webmanifest",
  "js/main.js", "js/db.js", "js/ledger.js", "js/maths.js", "js/rules.js", "js/engines.js", "js/insights.js"];

self.addEventListener("install", (e) => e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(
  caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  const font = url.host === "fonts.googleapis.com" || url.host === "fonts.gstatic.com";
  if (url.origin !== location.origin && !font) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request).then((res) => {
    if (res.ok || res.type === "opaque") { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match("index.html"))));
});
