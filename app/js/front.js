// The shop front above the sign-up and sign-in screens. It shows how far along you are: the sign is painted as the name is typed, the
// shutter goes up as the form is filled in, the gold coin is the lock that turns while Akontaa works, and a wrong password rattles it.
// The words on the screen always say the same thing. Nothing waits for it, and it draws only while something is moving.
import { canvas, shop, g, W, H, GREEN, PI, floor, round, min, abs } from "./folk.js";

const kept = { up: 0, lock: 0 }; // where the shutter and the lock were on the last screen, so the next one carries on from there
export function front(el, first = {}) {
  const ctx = el.getContext("2d", { alpha: false }), still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const want = { up: 0, name: "", work: false, closed: false, greet: false, ...first };
  let shake = 0, turnTo = 0, since = 0, last = 0, raf = 0;
  if (still) kept.up = want.up;
  const draw = () => {
    const w = el.width, h = el.height; if (!w) return;
    const k = min(w / 1000, h / 836), wide = w / k; canvas(ctx, wide, w, h);
    g.fillStyle = GREEN; g.fillRect(0, 0, W, H); g.fillStyle = "#0a3b29"; g.fillRect(0, H - 30, W, 30);
    // beside the back button when there is no room under it
    const under = document.querySelector(".gtop .iconb, .gtop a") && h - 836 * k < 64 * (w / el.clientWidth) ? 64 * (w / el.clientWidth) / k - 15 : 0;
    g.save(); g.translate(Math.max((wide - 1000) / 2, min(under, wide - 992)), H - 836);
    const t = floor(since * 12) / 12, greet = want.greet && (still || since > 0.5);
    shop({ up: kept.up, name: want.name, lock: kept.lock, rattle: shake, closed: want.closed, wave: greet ? (still ? 0 : t) : null, sway: t, walk: !want.greet ? 0 : still ? 1 : min(1, Math.max(0, (since - 0.7) / 1.9)), step: t * 7.4 });
    g.restore();
  };
  const busy = () => want.work || shake > 0 || abs(want.up - kept.up) > 0.002 || abs(turnTo - kept.lock) > 0.01 || (want.greet && since < 4.8);
  const tick = (now) => {
    raf = 0; if (!el.isConnected) return;
    const dt = min(now - last, 60) / 1000;
    if (dt > 0.028) { // about 30 pictures a second
      last = now; if (want.greet) since += dt;
      kept.up += (want.up - kept.up) * (1 - Math.exp(-dt * (want.greet ? 3.2 : 6))); if (abs(want.up - kept.up) <= 0.002) kept.up = want.up;
      if (want.work) turnTo = kept.lock += dt * 7; else { kept.lock += (turnTo - kept.lock) * (1 - Math.exp(-dt * 5)); if (abs(turnTo - kept.lock) <= 0.01) kept.lock = turnTo; }
      shake = Math.max(0, shake - dt * 2.2); draw();
    }
    if (busy()) raf = requestAnimationFrame(tick);
  };
  const run = () => { if (still) { kept.up = want.up; kept.lock = turnTo; draw(); return; } if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
  const size = () => { if (!el.isConnected) return; const q = min(devicePixelRatio || 1, 2), w = round(el.clientWidth * q), h = round(el.clientHeight * q); if (w && (w !== el.width || h !== el.height)) { el.width = w; el.height = h; draw(); } };
  const face = () => { turnTo = Math.ceil(kept.lock / PI) * PI; };
  new ResizeObserver(size).observe(el);
  el.addEventListener("click", () => { if (!want.work) { turnTo += 2 * PI; run(); } }); // a tap spins the lock
  document.fonts.load("800 semi-expanded 100px Archivo").then(draw, draw);
  size(); run();
  return {
    set(o) { const was = want.work, name = want.name; Object.assign(want, o); if (was && !want.work) face(); if (name !== want.name && !raf) draw(); run(); },
    rattle() { if (still) return; shake = 1; run(); },
  };
}
