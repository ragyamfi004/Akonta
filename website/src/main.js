import { mountStory, beatPos } from "./story.js";
import { coinSide } from "../../app/js/coin.js";

// the last call: the cedi coin
const big = document.getElementById("bigcoin");
if (big) big.innerHTML = coinSide({ name: "Akonta", words: "Akonta · Ghana" });
const hero = document.getElementById("top"), canvas = document.getElementById("hero3d");
const hint = document.querySelector(".scrollhint"), bg = document.querySelector(".bg3d");
const copies = [...document.querySelectorAll(".beat-copy")];
const fallback = () => document.documentElement.classList.add("no-webgl");
const smooth = (t) => t * t * (3 - 2 * t);

// Where we are in the 3D story, as a beat number 0..5.
// Inside the tall hero: beats 0..1 by how far through it we are.
// Below it: each section has its own beat (Why 2, Features 3, The maths 4, Get started 5); we glide between them.
const later = ["story", "features", "maths", "start"].map((id) => document.getElementById(id));
// Section positions are measured once (and again on resize), not on every frame: reading layout each frame was slow.
let span = 0, stops = [];
function measure() {
  span = hero.offsetHeight - innerHeight;
  stops = [span, ...later.map((el) => Math.max(span + 1, el.offsetTop - innerHeight * 0.35))];
}
measure(); addEventListener("resize", measure); new ResizeObserver(measure).observe(document.body);
function beat() {
  const y = scrollY;
  if (y <= span) return beatPos(span > 0 ? Math.max(0, y / span) : 0);
  for (let i = 0; i < stops.length - 1; i++) {
    if (y < stops[i + 1]) return 1 + i + smooth((y - stops[i]) / (stops[i + 1] - stops[i]));
  }
  return 1 + later.length;
}
// how much to dim the 3D so the words on top stay easy to read
const DIM = [0, 0, 0.55, 0.6, 0.45, 0.3];
const dimAt = (b) => { const i = Math.min(DIM.length - 2, Math.floor(b)), t = b - i; return DIM[i] + (DIM[i + 1] - DIM[i]) * Math.min(1, t); };

// words: each hero beat's text fades and slides in near its beat, and only the visible one takes clicks
let lastB = -1;
function words(b) {
  if (Math.abs(b - lastB) < 0.002) return; // nothing moved: leave the page alone
  lastB = b;
  if (hint) hint.style.opacity = Math.max(0, 1 - b * 3).toFixed(2);
  bg.style.setProperty("--dim", dimAt(b).toFixed(3));
  copies.forEach((el, i) => {
    const w = Math.max(0, 1 - Math.abs(b - i) * 2.2);
    el.style.opacity = w.toFixed(3); el.style.transform = `translateY(${((b - i) * -40).toFixed(1)}px)`;
    el.inert = w < 0.5; el.setAttribute("aria-hidden", w < 0.5 ? "true" : "false");
  });
}
function start() {
  const probe = document.createElement("canvas");
  if (!(probe.getContext("webgl2") || probe.getContext("webgl"))) {
    fallback(); const f = () => words(beat()); addEventListener("scroll", f, { passive: true }); f(); return;
  }
  document.fonts.ready.then(() => mountStory(canvas, {
    fontFamily: getComputedStyle(document.body).fontFamily, beat, onFail: fallback,
    onFrame: ({ beat: b }) => words(b),
  }));
}
start();
