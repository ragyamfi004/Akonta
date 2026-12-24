// Offline: keep the app's own files on the phone, and fonts once they've loaded.
// Bump VERSION whenever an app file changes, so phones pick up the new one.
const VERSION = "akonta-v24";
const FILES = ["./", "index.html", "app.css", "coin.svg", "icon-180.png", "icon-192.png", "icon-512.png", "manifest.webmanifest",
  "js/main.js", "js/db.js", "js/ledger.js", "js/maths.js", "js/rules.js", "js/engines.js", "js/insights.js"];

self.addEventListener("install", (e) => e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(
  caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
// The app's own files: try the network first (so a new version shows straight away), and fall back to the
// copy on the phone when there's no data or the network is slow. Fonts: the phone's copy first.
const fromNet = (req) => new Promise((ok, no) => {
  const t = setTimeout(() => no(new Error("slow")), 3500);
  fetch(req, { cache: "no-cache" }).then((res) => { clearTimeout(t); ok(res); }, (e) => { clearTimeout(t); no(e); });
});
const keep = (req, res) => { if (res.ok || res.type === "opaque") { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); } return res; };
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  const font = url.host === "fonts.googleapis.com" || url.host === "fonts.gstatic.com";
  if (url.origin !== location.origin && !font) return;
  if (font) { e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => keep(e.request, res)))); return; }
  e.respondWith(fromNet(e.request).then((res) => keep(e.request, res))
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || caches.match("index.html"))));
});
