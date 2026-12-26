// The two things a visitor can try on the website itself. Kept apart from the 3D so they work straight away, and without it.
import { edge } from "../../app/js/cloth.js";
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
function sum() {
  const cost = read(f.cost), price = read(f.price), count = Number(f.months.value), target = Number(f.profit.value) / 100;
  $("monthsOut").textContent = count === 0 ? "pays now" : count === 1 ? "1 month" : `${count} months`; $("profitOut").textContent = `${f.profit.value}%`;
  $("wLabel").textContent = count ? `Waiting ${count === 1 ? "1 month" : `up to ${count} months`} for the money, at 12% a year` : "No waiting: they pay now"; $("pLabel").textContent = `The ${f.profit.value}% profit you want`;
  if (!cost) { $("verdict").textContent = "Type what you paid."; return; }
  const base = cost * (1 + target), wait = waitingCost(base, 0, count, 0.12), safe = lowestSafePrice({ cost, targetMargin: target, deposit: 0, count, yearlyRate: 0.12 }).answer;
  $("sCost").textContent = `GH₵${money(cost)}`; $("sProfit").textContent = `+ ${money(cost * target)}`; $("sWait").textContent = `+ ${money(wait)}`; $("sAll").textContent = money(base + wait); $("sSafe").textContent = `GH₵${whole(safe)}`;
  const v = $("verdict"); if (!price) { v.textContent = "Type your price to check it."; return; }
  const real = profitCheck({ cost, price, deposit: 0, count, targetMargin: target, yearlyRate: 0.12 }).answer; // what is left once the wait is counted
  v.className = real < 0 ? "bad" : real >= cost * target - 0.005 ? "ok" : "";
  v.textContent = real < 0 ? `At GH₵${whole(price)} you lose GH₵${whole(roundMoney(-real))}.` : real >= cost * target - 0.005 ? `GH₵${whole(price)} works. You keep GH₵${whole(roundMoney(real))}.` : `At GH₵${whole(price)} you keep only GH₵${whole(roundMoney(real))}.`;
}
f.addEventListener("input", sum); f.addEventListener("submit", (e) => e.preventDefault()); sum();
