// The idea the whole app is drawn from: a debt is a cloth on the loom. It is woven as far as the customer has paid; the bare
// threads below are what they still owe; a red thread marks the place when a payment is late. Each payment weaves more rows.
// The same words and figures always stand beside it, so nobody has to read the cloth to know the amount.
import { yarnClass, edge } from "./cloth.js";

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export const share = (paid, price) => (price > 0 ? Math.max(0, Math.min(1, paid / price)) : 1);
// how much of what a customer has open is paid
export const customerShare = (cs) => share(cs.open.reduce((t, x) => t + x.paid, 0), cs.open.reduce((t, x) => t + x.sale.price, 0));

// key: what this cloth stands for, so the next drawing of it can start from where the last one stopped
export function loom(name, { paid = 1, late = false, label = "", key = "", cls = "", esc = (s) => s } = {}) {
  return `<span class="loom ${yarnClass(name)} ${cls}${late ? " late-thread" : ""}${paid >= 0.9995 ? " whole" : ""}"${key ? ` data-loom="${esc(key)}"` : ""} style="--p:${paid.toFixed(4)}" aria-hidden="true"><i class="bare"></i><i class="cloth-on"></i><b>${label}</b></span>`;
}

// After a screen is drawn: any cloth whose share has changed since it was last seen is woven (or unpicked) to its new place
const seen = new Map();
export function weaveAll(root) {
  const quiet = still();
  root.querySelectorAll("[data-loom]").forEach((el) => {
    const key = el.dataset.loom, now = Number(el.style.getPropertyValue("--p")), was = seen.get(key);
    seen.set(key, now);
    // the first time Home is opened its cloths are woven once, quickly; after that only a change moves
    const from = was ?? (el.dataset.first !== undefined ? 0 : now);
    if (quiet || Math.abs(from - now) < 0.002) return;
    el.style.setProperty("--p", from); el.getBoundingClientRect();
    el.classList.add("weaving"); if (was !== undefined && now > was) el.insertAdjacentHTML("beforeend", `<em class="shuttle"></em>`);
    requestAnimationFrame(() => el.style.setProperty("--p", now));
    setTimeout(() => { el.classList.remove("weaving"); el.querySelector(".shuttle")?.remove(); }, 1500);
  });
}

// Home: the shop's loom. One strip for each customer who owes, as wide as what they bought is big
export function shopLoom(states, { esc, ghs, initials, daysLate, shop }) {
  const owing = states.filter((c) => c.balance > 0.004).sort((a, b) => b.balance - a.balance), most = owing.length > 7 ? 6 : 7;
  const size = (c) => c.open.reduce((t, x) => t + x.sale.price, 0), rest = owing.slice(most);
  const strip = (href, name, label, grow, said, o) => `<a class="strip" href="${href}" style="flex-grow:${Math.max(1, Math.round(grow))}" aria-label="${esc(said)}">${loom(name, { ...o, label, esc })}</a>`;
  const strips = owing.slice(0, most).map((c) => strip(`#/customer/${esc(c.customer.id)}`, c.customer.name, esc(initials(c.customer.name)), size(c),
    `${c.customer.name}, ${ghs(c.balance)} left${c.status === "late" ? ", " + daysLate(c.daysLate) : ""}`, { paid: customerShare(c), late: c.status === "late", key: `h:${c.customer.id}` })).join("")
    + (rest.length ? strip("#/customers", shop, `+${rest.length}`, rest.reduce((t, c) => t + size(c), 0), `${rest.length} more customers`,
      { paid: share(rest.reduce((t, c) => t + c.open.reduce((n, x) => n + x.paid, 0), 0), rest.reduce((t, c) => t + size(c), 0)), late: rest.some((c) => c.status === "late"), key: "h:rest" }) : "");
  return `<div class="shoploom"><div class="beam" aria-hidden="true"></div><div class="strips">${strips.replaceAll('data-loom="h:', 'data-first data-loom="h:')}</div>
    <p class="loomkey">Woven is paid. Bare threads are still owed.${owing.some((c) => c.status === "late") ? " <span>Red is late.</span>" : ""}</p></div>`;
}

// A sale as its own cloth: every payment is a stretch of it, with its date and amount written beside
// rows: [{ no, title, sub, amount, state: "done" | "late" | "next" | "", part }], part = how much of this payment is in (0 to 1)
export function saleLoom(name, rows, { key, head, late, label = "", esc }) {
  const paid = rows.length ? rows.reduce((t, r) => t + r.part, 0) / rows.length : 1;
  return `<div class="saleloom${rows.length > 7 ? " many" : ""}">${loom(name, { paid, late, key, label, cls: "tall", esc })}
    <div class="sl-rows"><div class="sl-head">${head}</div>${rows.map((r) => `<div class="sl-row ${r.state}"><span class="t"><b>${r.title}</b><small${r.state === "late" ? ' class="late"' : ""}>${r.sub}</small></span><span class="amt num">${r.amount}</span></div>`).join("")}</div></div>`;
}

// Stock: folded cloth on a shelf, one fold for each piece left, up to six
export function folds(name, qty) {
  const n = Math.max(0, Math.min(6, Math.floor(qty)));
  return `<span class="av folds${n ? "" : " none"}" aria-hidden="true">${Array.from({ length: n }, () => `<i style="background:${edge(name, 6)}"></i>`).join("")}</span>`;
}

// Money that came in, week by week, as lengths of the shop's own cloth
export function weeksLoom(shop, weeks, { ghs, cash }) {
  const top = Math.max(...weeks.map((w) => w.sum), 1);
  return `<div class="weeks ${yarnClass(shop)}" role="img" aria-label="${weeks.map((w) => `Week to ${w.to}: ${ghs(w.sum)}`).join(". ")}">${weeks.map((w) => `<span class="wk"><small class="num">${w.sum ? cash(w.sum) : "0"}</small><i style="height:${w.sum ? Math.max(4, (w.sum / top) * 100).toFixed(1) : 0}%"></i><em>${w.to}</em></span>`).join("")}</div>`;
}
