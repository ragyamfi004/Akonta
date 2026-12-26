import { mountStory, beatPos } from "./story.js";
const hero = document.getElementById("top"), canvas = document.getElementById("hero3d");
const copies = [...document.querySelectorAll(".beat-copy")];
const fallback = () => document.documentElement.classList.add("no-webgl");

// Where we are in the 3D story, 0 to 1, by how far through the tall hero the page has scrolled.
// The hero's height is measured once (and again on resize), not on every frame: reading layout each frame was slow.
let span = 0;
const measure = () => { span = hero.offsetHeight - innerHeight; };
measure(); addEventListener("resize", measure); new ResizeObserver(measure).observe(document.body);
const beat = () => beatPos(span > 0 ? Math.min(1, Math.max(0, scrollY / span)) : 0);

// words: each beat's text fades and slides in near its beat, and only the visible one takes clicks
let lastB = -1;
function words(b) {
  if (Math.abs(b - lastB) < 0.002) return; // nothing moved: leave the page alone
  lastB = b;
  copies.forEach((el, i) => {
    const w = Math.max(0, 1 - Math.abs(b - i) * 2.2);
    el.style.opacity = w.toFixed(3); el.style.transform = `translateY(${((b - i) * -40).toFixed(1)}px)`;
    el.inert = w < 0.5; el.setAttribute("aria-hidden", w < 0.5 ? "true" : "false");
  });
}
const plain = () => { fallback(); const f = () => words(beat()); addEventListener("scroll", f, { passive: true }); f(); };
async function start() {
  const probe = document.createElement("canvas");
  if (!(probe.getContext("webgl2") || probe.getContext("webgl"))) return plain();
  const screen = new Image(); screen.src = canvas.dataset.screen; // a real picture of the app's Home
  await screen.decode().catch(() => {});
  mountStory(canvas, { screen, beat, onFail: plain, onFrame: ({ beat: b }) => words(b) });
}
start();
