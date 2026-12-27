// The two things a visitor can try on the website itself. Kept apart from the 3D so they work straight away, and without it.
import { edge } from "../../app/js/cloth.js";
import { scrollBeat } from "./beats.js";
import { moves, moving, count, still } from "./moves.js";
import { lowestSafePrice, profitCheck, waitingCost, roundMoney } from "../../app/js/maths.js";
const $ = (id) => document.getElementById(id);
const tidy = (s) => s.trim().replace(/\s+/g, " ").slice(0, 60);

// 1. Type your shop's name and its cloth is woven: along the top of the page, down the page's edges and behind the gold cedi.
// The name stays in this browser. The app picks it up the first time it opens, if its book is still empty.
const box = $("shop"), root = document.documentElement;
let t;
function weave(name) {
  root.style.setProperty("--cloth", edge(name, 8).split(" 0 0/")[0]);
  root.dataset.shop = name; dispatchEvent(new CustomEvent("shopname", { detail: name }));
  $("cap").textContent = name === "Akonta" ? "Every shop gets its own cloth. This is Akonta's." : `This cloth belongs to ${name}. It will edge the front page of your book.`;
}
box.addEventListener("input", () => {
  clearTimeout(t); const name = tidy(box.value);
  t = setTimeout(() => { weave(name || "Akonta"); try { name ? localStorage.setItem("akonta-shop-name", name) : localStorage.removeItem("akonta-shop-name"); } catch {} }, 260);
});
$("shopform").addEventListener("submit", (e) => { e.preventDefault(); box.blur(); });
weave(tidy(box.value) || "Akonta");

// 2. The price check, with the app's own maths
const f = $("try"), money = (x) => roundMoney(x).toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 }), whole = (x) => (Number.isInteger(x) ? x.toLocaleString("en-GB") : money(x));
const read = (el) => { const v = Number(String(el.value).replace(/[^\d.]/g, "")); return v > 0 && v < 1e7 ? v : null; };
const gh = (x) => `GH₵${money(x)}`, plus = (x) => `+ ${money(x)}`, plain = (x) => money(x);
let lines = [], lastSafe = null, added = !moving; // the four lines of the sum, and whether the reader has seen it add up
function sum() {
  const cost = read(f.cost), price = read(f.price), count = Number(f.months.value), target = Number(f.profit.value) / 100;
  $("monthsOut").textContent = count === 0 ? "pays now" : count === 1 ? "1 month" : `${count} months`; $("profitOut").textContent = `${f.profit.value}%`;
  $("wLabel").textContent = count ? `Waiting ${count === 1 ? "1 month" : `up to ${count} months`} for the money, at 12% a year` : "No waiting: they pay now"; $("pLabel").textContent = `The ${f.profit.value}% profit you want`;
  if (!cost) { $("verdict").textContent = "Type what you paid."; return; }
  const base = cost * (1 + target), wait = waitingCost(base, 0, count, 0.12), safe = lowestSafePrice({ cost, targetMargin: target, deposit: 0, count, yearlyRate: 0.12 }).answer;
  lines = [[$("sCost"), cost, gh], [$("sProfit"), cost * target, plus], [$("sWait"), wait, plus], [$("sAll"), base + wait, plain]];
  for (const [el, x, show] of lines) { still(el); el.textContent = show(x); }
  $("sSafe").style.minWidth = "";
  if (moving && added && lastSafe !== null && lastSafe !== safe) count($("sSafe"), safe, (x) => `GH₵${whole(Math.round(x))}`, lastSafe, 260); else { still($("sSafe")); $("sSafe").textContent = `GH₵${whole(safe)}`; }
  lastSafe = safe;
  const v = $("verdict"); if (!price) { v.textContent = "Type your price to check it."; return; }
  const real = profitCheck({ cost, price, deposit: 0, count, targetMargin: target, yearlyRate: 0.12 }).answer; // what is left once the wait is counted
  v.className = real < 0 ? "bad" : real >= cost * target - 0.005 ? "ok" : "";
  v.textContent = real < 0 ? `At GH₵${whole(price)} you lose GH₵${whole(roundMoney(-real))}.` : real >= cost * target - 0.005 ? `GH₵${whole(price)} works. You keep GH₵${whole(roundMoney(real))}.` : `At GH₵${whole(price)} you keep only GH₵${whole(roundMoney(real))}.`;
}
f.addEventListener("input", sum); f.addEventListener("submit", (e) => e.preventDefault()); sum();

// 3. The words over the 3D: each beat's text fades and slides in near its beat, and only the visible one takes clicks
const copies = [...document.querySelectorAll(".beat-copy")], beat = scrollBeat();
let lastB = -1;
function words() {
  const b = beat(); if (Math.abs(b - lastB) < 0.002) return; // nothing moved: leave the page alone
  lastB = b;
  copies.forEach((el, i) => {
    const w = Math.max(0, 1 - Math.abs(b - i) * 2.2);
    el.style.opacity = w.toFixed(3); el.style.transform = `translateY(${((b - i) * -40).toFixed(1)}px)`;
    el.inert = w < 0.5; el.setAttribute("aria-hidden", w < 0.5 ? "true" : "false");
  });
}
addEventListener("scroll", words, { passive: true }); addEventListener("resize", words); words();
// phones: the still picture of the cloth starts right below the first words, as the 3D's does
const pin = document.querySelector(".pin"), cut = () => pin.style.setProperty("--cut", `${pin.querySelector(".beat-copy").offsetTop + $("cap").offsetTop + $("cap").offsetHeight + 14}px`);
new ResizeObserver(cut).observe($("cap")); addEventListener("resize", cut);

// 4. Everything below the 3D moves too
moves({ addUp() {
  added = true; lines.forEach(([el, x, show], i) => count(el, x, show, 0, 500, 200 + i * 260));
  if (lastSafe !== null) { $("sSafe").style.minWidth = `${$("sSafe").offsetWidth}px`; count($("sSafe"), lastSafe, (x) => `GH₵${whole(Math.round(x))}`, 0, 800, 1300); }
} });

// 5. The 3D is the biggest download, so it comes last, after the words, lettering and pictures
const load3d = () => { const s = document.createElement("script"); s.type = "module"; s.src = new URL("hero.js", import.meta.url).href; document.head.append(s); };
const soon = () => ("requestIdleCallback" in window ? requestIdleCallback(load3d, { timeout: 1500 }) : setTimeout(load3d, 200));
if (document.readyState === "complete") soon(); else addEventListener("load", soon, { once: true });

// 3. The film. Its code is fetched only when the reader is getting near it. With less motion asked for it waits on its last picture until played
const reel = $("film"); reel.hidden = false;
const near = (es, io) => { if (!es[es.length - 1].isIntersecting) return; io.disconnect(); import(new URL("film.js", import.meta.url)).then((m) => m.film(reel, { still: !moving })).catch(() => { reel.hidden = true; }); };
if ("IntersectionObserver" in window) new IntersectionObserver(near, { rootMargin: "900px 0px" }).observe(reel); else reel.hidden = true;
