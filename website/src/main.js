import { mountStory, beatPos } from "./story.js";
const hero = document.getElementById("top"), canvas = document.getElementById("hero3d"), tag = document.getElementById("pricetag");
const hint = document.querySelector(".scrollhint");
const copies = [...document.querySelectorAll(".beat-copy")];
const fallback = () => document.documentElement.classList.add("no-webgl");
// 0..1: how far we have scrolled through the tall hero
const progress = () => { const r = hero.getBoundingClientRect(), span = r.height - innerHeight; return span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : 0; };
// words: each beat's text fades and slides in near its beat, and only the visible one takes clicks
function words(b) {
  if (hint) hint.style.opacity = Math.max(0, 1 - b * 3).toFixed(2);
  copies.forEach((el, i) => {
    const w = Math.max(0, 1 - Math.abs(b - i) * 2.2);
    el.style.opacity = w.toFixed(3); el.style.transform = `translateY(${((b - i) * -40).toFixed(1)}px)`;
    el.inert = w < 0.5; el.setAttribute("aria-hidden", w < 0.5 ? "true" : "false");
  });
}
function start() {
  const probe = document.createElement("canvas");
  if (!(probe.getContext("webgl2") || probe.getContext("webgl"))) {
    fallback(); const f = () => words(beatPos(progress())); addEventListener("scroll", f, { passive: true }); f(); return;
  }
  document.fonts.ready.then(() => mountStory(canvas, {
    fontFamily: getComputedStyle(document.body).fontFamily, progress, onFail: fallback,
    onFrame: ({ beat, label }) => {
      words(beat);
      const on = Math.max(0, beat - 1.6) / 0.4;
      tag.style.opacity = on.toFixed(2); tag.style.left = label.x * 100 + "%"; tag.style.top = label.y * 100 + "%";
    },
  }));
}
start();
