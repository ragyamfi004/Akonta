// Movement below the 3D. Each section acts out what it says: the notebook is written, late payments climb to the top, the message
// types itself, the sum adds up. Only transform, opacity and clip-path move, so phones do it cheaply; nothing extra is downloaded.
// Without this file, or when the phone asks for less motion, the page is simply complete and still.
const root = document.documentElement;
export const moving = "IntersectionObserver" in window && !matchMedia("(prefers-reduced-motion: reduce)").matches;

// run once, when enough of it can be seen, or at once if the reader is already past it
const seen = (el, part = 0.6) => { el.classList.add("wait"); whenPart(el, part, () => el.classList.replace("wait", "in")); };
function whenPart(el, part, fn) {
  const io = new IntersectionObserver((es) => {
    const e = es[es.length - 1];
    if (e.intersectionRatio >= part || (e.isIntersecting && e.intersectionRect.height > innerHeight * 0.5)) { io.disconnect(); fn(); }
  }, { threshold: [0, part / 2, part, 1], rootMargin: "99999px 0px 0px" }); // everything above the screen counts as seen, however fast the reader got past it
  io.observe(el);
}

// ---- the four pictures of the app. Parts of each picture lift off and move, cut from the same file, then the plain picture is left.
const W = 780, H = 1020, NIGHT = "#0b0906";
const box = (host, [x, y, w, h], css = {}) => {
  const d = document.createElement("i");
  Object.assign(d.style, { left: `${x / W * 100}%`, top: `${y / H * 100}%`, width: `${w / W * 100}%`, height: `${h / H * 100}%`, ...css }); host.append(d); return d;
};
const piece = (host, src, r) => box(host, r, { backgroundImage: `url("${src}")`, backgroundSize: `${W / r[2] * 100}% ${H / r[3] * 100}%`, backgroundPosition: `${r[0] / (W - r[2]) * 100}% ${r[1] / (H - r[3]) * 100}%` });
const go = (el, frames, duration, delay = 0, easing = "cubic-bezier(.22,.8,.2,1)") => el.animate(frames, { duration, delay, easing, fill: "both" });
const wipe = (host, r, color, duration, delay) => go(box(host, r, { background: color, transformOrigin: "right" }), [{ transform: "scaleX(1)" }, { transform: "scaleX(0)" }], duration, delay, "linear");
const ACTS = {
  // late payments rise to the top: the list starts in the wrong order and sorts itself
  today(host, src) {
    const y = [126, 252, 378, 504], h = 124, from = [2, 3, 1, 0];
    box(host, [88, 126, 660, 502], { background: NIGHT });
    return y.map((top, i) => { const p = piece(host, src, [88, top, 660, h]); p.style.zIndex = 4 - i; const off = `${(from[i] - i) * 126 / h * 100}%`; return go(p, [{ transform: `translateY(${off})` }, { transform: "none" }], 900, 500 + i * 110, "cubic-bezier(.5,0,.2,1)"); });
  },
  // the price is checked as it is typed, then the safe price is offered
  price(host, src) {
    box(host, [36, 518, 710, 264], { background: NIGHT });
    const typed = wipe(host, [420, 434, 90, 34], "#28221a", 500, 300), p = piece(host, src, [36, 518, 710, 264]);
    const ring = box(host, [186, 699, 221, 53], { boxShadow: "0 0 0 3px #f2c14e", borderRadius: "6px" });
    return [typed, go(p, [{ clipPath: "inset(0 0 100% 0)", transform: "translateY(-8%)" }, { clipPath: "inset(0)", transform: "none" }], 600, 850), go(ring, [{ opacity: 0, transform: "scale(1.25)" }, { opacity: 1, transform: "none", offset: 0.35 }, { opacity: 1, offset: 0.75 }, { opacity: 0 }], 1300, 1500)];
  },
  // the message types itself, line by line
  remind(host) {
    return [462, 507, 552, 597, 642].map((y, i) => wipe(host, [160, y, 540, 45], "#0e4d36", i === 4 ? 340 : 520, 300 + i * 540));
  },
  // the money is typed, then the change is read out
  till(host, src) {
    const typed = wipe(host, [60, 450, 80, 36], "#28221a", 450, 300);
    box(host, [60, 700, 260, 76], { background: "#1d1912" });
    return [typed, go(piece(host, src, [60, 700, 260, 76]), [{ opacity: 0, transform: "translateY(60%)" }, { opacity: 1, transform: "none" }], 500, 950)];
  },
};
function picture(shot) {
  const img = shot.querySelector("img"), act = ACTS[shot.dataset.act];
  whenPart(img, 0.55, async () => {
    try { await img.decode(); } catch { return; }
    if (img.getBoundingClientRect().bottom < 0) return;
    const host = document.createElement("span"); host.className = "act"; host.setAttribute("aria-hidden", "true"); shot.append(host);
    try { await Promise.all(act(host, img.currentSrc || img.src).map((a) => a.finished)); } catch {}
    host.remove();
  });
}

// ---- numbers that count to their value; a new value always wins over one still counting
const counting = new WeakMap();
export function count(el, to, show, from = 0, ms = 700, delay = 0) {
  cancelAnimationFrame(counting.get(el)); const start = performance.now() + delay;
  const step = (now) => {
    const t = Math.min(1, Math.max(0, (now - start) / ms)), e = 1 - (1 - t) ** 3;
    el.textContent = show(t === 1 ? to : from + (to - from) * e);
    if (t < 1) counting.set(el, requestAnimationFrame(step));
  };
  counting.set(el, requestAnimationFrame(step));
}
export const still = (el) => cancelAnimationFrame(counting.get(el));

export function moves({ addUp }) {
  // where the reader is, marked in the top bar
  const links = [...document.querySelectorAll('.nav a[href^="#"]:not(.logo)')];
  const spy = new IntersectionObserver((es) => es.forEach((e) => { const a = links.find((l) => l.hash === `#${e.target.id}`); a.classList.toggle("here", e.isIntersecting); }), { rootMargin: "-45% 0px -54% 0px" });
  links.forEach((a) => { const s = document.querySelector(a.hash); if (s) spy.observe(s); });
  if (!moving) return;
  root.classList.add("moves");
  document.querySelectorAll(".book li, .steps > div").forEach((el) => seen(el));
  document.querySelectorAll(".shot").forEach(picture);
  const total = document.querySelector(".sum dl"); total.classList.add("wait");
  whenPart(total, 0.5, () => { total.classList.replace("wait", "in"); addUp(); });
  // each coloured band stays put while the next one is laid over it, like pages. A band taller than the screen is read to its end first
  const bar = document.querySelector(".nav"), bands = [...document.querySelectorAll(".job")];
  const stick = () => { const hs = bands.map((b) => b.offsetHeight), top = bar.offsetHeight; bands.forEach((b, i) => b.style.setProperty("--stick", `${Math.min(top, innerHeight - hs[i])}px`)); };
  stick(); addEventListener("resize", stick); const ro = new ResizeObserver(stick); bands.forEach((b) => ro.observe(b));
}
