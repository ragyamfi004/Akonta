// Turns the shop's records into the inputs the maths engines need. Pure functions: no screens,
// no storage, so tests/js/insights.test.mjs can check them on a hand-worked shop.
import { saleState, addDays, daysBetween } from "./ledger.js";
import { roundMoney } from "./maths.js";

// Sales (by price) in each of the last `weeks` 7-day blocks ending today, oldest first.
// Blocks before the shop's first sale are left out, so a new shop isn't judged on empty weeks.
export function weeklySales(sales, today, weeks = 8) {
  if (!sales.length) return [];
  const first = sales.reduce((m, s) => (s.soldOn < m ? s.soldOn : m), sales[0].soldOn);
  const out = [];
  for (let k = weeks - 1; k >= 0; k--) {
    const end = addDays(today, -7 * k), start = addDays(end, -7);
    if (end < first) continue;
    out.push(roundMoney(sales.filter((s) => s.soldOn > start && s.soldOn <= end).reduce((t, s) => t + s.price, 0)));
  }
  return out;
}

// For each customer with plan payments that have fallen due: the share paid by the due date,
// and how late they are on average (a payment still unpaid counts as late until today).
export function payerRecords(customers, sales, payments, today) {
  const people = [];
  for (const c of customers) {
    let due = 0, onTime = 0, late = 0;
    for (const s of sales.filter((x) => x.customerId === c.id)) {
      for (const r of saleState(s, payments, today).rows) {
        if (r.kind !== "payment" || r.due >= today) continue;
        due++;
        const paidBy = r.paid >= r.amount - 0.004 ? r.paidOn : null;
        if (paidBy && paidBy <= r.due) onTime++;
        else late += daysBetween(r.due, paidBy || today);
      }
    }
    if (due) people.push({ name: c.name, on_time: onTime / due, days_late: Math.round((late / due) * 10) / 10 });
  }
  return people;
}

// Which items each customer has bought, for "often bought together"
export function baskets(customers, sales) {
  const out = {};
  for (const c of customers) {
    const items = sales.filter((s) => s.customerId === c.id).map((s) => s.item);
    if (items.length) out[c.id] = items;
  }
  return out;
}

// The payments made towards one sale after the day it was sold, oldest first (deposits left out)
export function planPayments(sale, payments) {
  return payments.filter((p) => p.saleId === sale.id && p.kind !== "deposit-at-sale" && p.kind !== "full-at-sale")
    .sort((a, b) => a.paidOn.localeCompare(b.paidOn) || a.createdAt - b.createdAt).map((p) => p.amount);
}

// "Money recovered": payments that came in within RECOVER_DAYS after a reminder for the same sale.
// Payments taken at the sale itself never count. Only the window [from, to] (ISO dates) is counted.
export const RECOVER_DAYS = 14;
export function moneyRecovered(sales, payments, from = "0000-01-01", to = "9999-12-31") {
  let total = 0, count = 0, sent = 0;
  const who = new Set(), rows = [];
  for (const sale of sales) {
    const sentOn = (sale.reminders || []).map((r) => r.on).sort();
    sent += sentOn.filter((d) => d >= from && d <= to).length;
    if (!sentOn.length) continue;
    for (const p of payments) {
      if (p.saleId !== sale.id || p.kind === "deposit-at-sale" || p.kind === "full-at-sale" || p.paidOn < from || p.paidOn > to) continue;
      const last = sentOn.filter((d) => d <= p.paidOn).pop();
      if (last && daysBetween(last, p.paidOn) <= RECOVER_DAYS) {
        total += p.amount; count++; who.add(sale.customerId);
        rows.push({ customerId: sale.customerId, item: sale.item, amount: p.amount, paidOn: p.paidOn, remindedOn: last, days: daysBetween(last, p.paidOn) });
      }
    }
  }
  rows.sort((a, b) => b.paidOn.localeCompare(a.paidOn));
  return { total: roundMoney(total), count, customers: who.size, sent, rows };
}

// ---------- finding an item while typing ----------
// How many letters are wrong, missing, extra or swapped between two words
function slips(a, b) {
  let two = [], one = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(one[j] + 1, row[j - 1] + 1, one[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], two[j - 2] + 1);
    }
    two = one; one = row;
  }
  return one[b.length];
}
// short words must be right; longer ones may have one slip, long ones two
const allowed = (n) => (n < 4 ? 0 : n < 7 ? 1 : 2);
const near = (typed, word) => [-1, 0, 1].some((d) => typed.length + d > 0 && slips(typed, word.slice(0, typed.length + d)) <= allowed(typed.length));

// How many were sold in one sale. Sales from before quantities were kept sold one.
export const unitsOf = (sale) => (sale.count >= 1 ? sale.count : 1);
// How many of each item were sold in the last `days`, by item name in small letters
export function soldLately(sales, today, days = 56) {
  const out = {}, from = addDays(today, -days);
  for (const s of sales) if (s.soldOn > from) { const k = s.item.trim().toLowerCase(); out[k] = (out[k] || 0) + unitsOf(s); }
  return out;
}
// The shop's items for what has been typed so far. Nothing typed: everything, best sellers first and sold-out items last.
// Otherwise the items with every typed word in their name; only if there are none, the ones spelt nearly the same (close: true).
export function findItems(items, typed, sold = {}) {
  const words = String(typed || "").toLowerCase().split(/\s+/).filter(Boolean), low = (it) => it.name.toLowerCase();
  const best = (a, b) => (b.qty > 0) - (a.qty > 0) || (sold[low(b).trim()] || 0) - (sold[low(a).trim()] || 0) || a.name.localeCompare(b.name);
  if (!words.length) return { items: items.slice().sort(best), close: false };
  const starts = (it) => (low(it).startsWith(words[0]) ? 0 : low(it).split(/\s+/).some((w) => w.startsWith(words[0])) ? 1 : 2);
  const exact = items.filter((it) => words.every((w) => low(it).includes(w))).sort((a, b) => starts(a) - starts(b) || best(a, b));
  if (exact.length) return { items: exact, close: false };
  return { items: items.filter((it) => words.every((w) => low(it).split(/\s+/).some((x) => x.includes(w) || near(w, x)))).sort(best), close: true };
}
