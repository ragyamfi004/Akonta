// Offline: the app's own files live on the phone and open from there, with or without data.
// VERSION is filled in when the site is deployed (.github/workflows), from the contents of app/, so every change
// to the app gives a new version by itself. Phones download the whole new version first, then switch in one go:
// old and new files never mix, and a download that fails half way leaves the old version working.
const VERSION = "akonta-dev";
const MINE = VERSION.slice(0, VERSION.indexOf("-") + 1); // the testers' version has its own saved copies on the same phone
const FONTS = "akonta-fonts"; // kept from one version to the next
const FILES = ["./", "index.html", "app.css", "coin.svg", "icon-180.png", "icon-192.png", "icon-512.png", "manifest.webmanifest",
  "js/main.js", "js/legal.js", "js/db.js", "js/lock.js", "js/ledger.js", "js/maths.js", "js/rules.js", "js/engines.js", "js/insights.js",
  "js/coin.js", "js/cloth.js", "js/online.js", "js/place.js", "js/sync.js", "js/account.js"];

// "reload" skips the browser's own saved copies, which can be up to 10 minutes old
self.addEventListener("install", (e) => e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(
  caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith(MINE) && k !== VERSION && k !== FONTS).map((k) => caches.delete(k)))).then(() => self.clients.claim())));

const own = async (req) => {
  const c = await caches.open(VERSION);
  const hit = await c.match(req, { ignoreSearch: true }) || (req.mode === "navigate" && await c.match("index.html"));
  // while building on a laptop, show the newest files; the saved copy is only for when the server is off
  if (VERSION === "akonta-dev") return fetch(req, { cache: "no-cache" }).catch((err) => { if (hit) return hit; throw err; });
  return hit || fetch(req);
};
// Fonts: the phone's copy first. On a very slow network, give up quickly and use the phone's own font.
const font = async (req) => {
  const c = await caches.open(FONTS), hit = await c.match(req);
  if (hit) return hit;
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 3000);
  try { const res = await fetch(req, { signal: stop.signal }); if (res.ok || res.type === "opaque") c.put(req, res.clone()); return res; }
  catch { return Response.error(); }
  finally { clearTimeout(t); }
};
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  if (url.host === "fonts.googleapis.com" || url.host === "fonts.gstatic.com") e.respondWith(font(e.request));
  else if (url.origin === location.origin) e.respondWith(own(e.request));
});
