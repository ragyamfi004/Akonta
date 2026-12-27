// Turns stored sales and payments into what the owner needs to know: balances, lateness, who to chase.
// Nothing here is stored; it's recalculated from the records every time, so it can't drift.
import { roundMoney } from "./maths.js";

export const todayISO = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
export const addDays = (iso, n) => todayISO(new Date(Date.parse(iso + "T12:00:00") + n * 864e5));

// The payment schedule of a sale: deposit (if any) on the sale day, then the plan rows
export function schedule(sale) {
  const rows = [];
  if (sale.deposit > 0) rows.push({ due: sale.soldOn, amount: sale.deposit, kind: "deposit" });
  for (const r of sale.plan || []) if (r.amount > 0) rows.push({ due: r.due, amount: r.amount, kind: "payment", n: r.n });
  // paid in full on the day: if that payment is later removed or made smaller, the rest is owed from that day
  if (!rows.length && sale.price > 0) rows.push({ due: sale.soldOn, amount: sale.price, kind: "full" });
  return rows;
}

// Records sorted into piles once, so each sale and customer takes its own pile instead of reading every record in the shop.
// The piles are kept only as long as the list they were made from, and made again if it grows or shrinks.
const piles = new WeakMap();
const NONE = [];
export function pile(list, key, id) {
  let made = piles.get(list);
  if (!made || made.size !== list.length) piles.set(list, made = { size: list.length });
  if (!made[key]) { const by = made[key] = new Map(); for (const x of list) { const p = by.get(x[key]); p ? p.push(x) : by.set(x[key], [x]); } }
  return made[key].get(id) || NONE;
}

export function saleState(sale, payments, today = todayISO()) {
  const pays = [...pile(payments, "saleId", sale.id)].sort((a, b) => a.paidOn.localeCompare(b.paidOn) || a.createdAt - b.createdAt);
  const paid = roundMoney(pays.reduce((s, p) => s + p.amount, 0));
  const balance = roundMoney(sale.price - paid);
  // apply payments to the schedule in order, noting when each row was fully paid
  const rows = schedule(sale).map((r) => ({ ...r, paid: 0, paidOn: null }));
  let i = 0;
  for (const p of pays) {
    let left = p.amount;
    while (left > 0.004 && i < rows.length) {
      const need = roundMoney(rows[i].amount - rows[i].paid), take = Math.min(need, left);
      rows[i].paid = roundMoney(rows[i].paid + take); left = roundMoney(left - take);
      if (rows[i].paid >= rows[i].amount - 0.004) { rows[i].paidOn = p.paidOn; i++; }
    }
  }
  const unpaid = rows.filter((r) => r.paid < r.amount - 0.004);
  const overdue = unpaid.filter((r) => r.due < today);
  const lateAmount = roundMoney(overdue.reduce((s, r) => s + r.amount - r.paid, 0));
  const daysLate = overdue.length ? daysBetween(overdue[0].due, today) : 0;
  const next = unpaid.find((r) => r.due >= today) || null;
  const plan = rows.filter((r) => r.kind === "payment" && r.paidOn);
  const timesLate = plan.filter((r) => r.paidOn > r.due).length;
  const timesOnTime = plan.length - timesLate;
  let status = "ok";
  if (balance <= 0.004) status = "paid";
  else if (lateAmount > 0) status = "late";
  else if (next && daysBetween(today, next.due) <= 3) status = "due";
  return { sale, rows, payments: pays, paid, balance: Math.max(balance, 0), lateAmount, daysLate, next, timesLate, timesOnTime, status };
}

export function customerState(customer, sales, payments, today) {
  const states = pile(sales, "customerId", customer.id).map((s) => saleState(s, payments, today));
  const open = states.filter((s) => s.status !== "paid");
  const worst = open.slice().sort((a, b) => b.daysLate - a.daysLate || (a.next?.due || "9").localeCompare(b.next?.due || "9"))[0] || null;
  return {
    customer, states, open, worst,
    balance: roundMoney(open.reduce((s, x) => s + x.balance, 0)),
    lateAmount: roundMoney(open.reduce((s, x) => s + x.lateAmount, 0)),
    daysLate: Math.max(0, ...open.map((x) => x.daysLate)),
    status: !open.length ? "paid" : open.some((x) => x.status === "late") ? "late" : open.some((x) => x.status === "due") ? "due" : "ok",
  };
}

// Everything the home screen shows
export function overview({ customers, sales, payments }, today = todayISO()) {
  const cs = customers.map((c) => customerState(c, sales, payments, today));
  const weekAgo = addDays(today, -7), weekAhead = addDays(today, 7);
  let dueWeek = 0;
  for (const c of cs) for (const st of c.open) for (const r of st.rows) {
    if (r.due >= today && r.due <= weekAhead) dueWeek += r.amount - r.paid;
  }
  const owedAt = (day) => roundMoney(sales.filter((s) => s.soldOn <= day).reduce((t, s) => t + s.price, 0) - payments.filter((p) => p.paidOn <= day).reduce((t, p) => t + p.amount, 0));
  const trend = Array.from({ length: 9 }, (_, k) => owedAt(addDays(today, (k - 8) * 7)));
  const chase = cs.filter((c) => c.status === "late" || c.status === "due")
    .sort((a, b) => b.daysLate - a.daysLate || (a.worst?.next?.due || "9").localeCompare(b.worst?.next?.due || "9"));
  const margins = sales.filter((s) => s.cost > 0).map((s) => (s.price - s.cost) / s.cost);
  return {
    customers: cs,
    owed: roundMoney(cs.reduce((s, c) => s + c.balance, 0)),
    late: roundMoney(cs.reduce((s, c) => s + c.lateAmount, 0)),
    dueWeek: roundMoney(dueWeek),
    inWeek: roundMoney(payments.filter((p) => p.paidOn > weekAgo && p.paidOn <= today && p.kind !== "deposit-at-sale" && p.kind !== "full-at-sale").reduce((s, p) => s + p.amount, 0)),
    owing: cs.filter((c) => c.balance > 0).length,
    chase, trend,
    avgMargin: margins.length ? margins.reduce((a, b) => a + b, 0) / margins.length : null,
    monthIn: roundMoney(payments.filter((p) => p.paidOn.slice(0, 7) === today.slice(0, 7)).reduce((s, p) => s + p.amount, 0)),
  };
}

// 024 123 4567 → 233241234567, for WhatsApp links
export function waNumber(phone) {
  const d = String(phone || "").replace(/\D/g, "").replace(/^00/, "");
  if (!d) return "";
  if (d.startsWith("233")) return d.replace(/^2330/, "233"); // +233 024… written with the extra 0
  if (d.startsWith("0")) return "233" + d.slice(1);
  return d.length === 9 ? "233" + d : d;
}

// What someone typed as an amount: "1,500", "1 500", "GH₵1,500.50" and "12,50" all work.
// Anything else ("12abc", "1,5000") is not a number: the app asks again instead of guessing.
export function parseAmount(v) {
  let s = String(v ?? "").replace(/GH₵|GHS|GHC|₵/gi, "").replace(/[\s\u00a0\u202f]/g, "").replace(/%$/, "");
  if (/^-?\d+,\d{1,2}$/.test(s)) s = s.replace(",", ".");
  else if (/^-?\d{1,3}(,\d{3})+(\.\d*)?$/.test(s)) s = s.replace(/,/g, "");
  return /^-?(\d+\.?\d*|\.\d+)$/.test(s) ? parseFloat(s) : NaN;
}
