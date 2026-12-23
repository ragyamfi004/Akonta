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

// Areas worth visiting: customers who are late or due within a week, grouped by area
export function areasToVisit(states, today) {
  const soon = addDays(today, 7), areas = {};
  for (const c of states) {
    if (!c.open.length || !(c.status === "late" || (c.worst?.next && c.worst.next.due <= soon))) continue;
    const area = (c.customer.area || "").trim();
    if (!area) continue;
    (areas[area] ||= []).push(c);
  }
  return areas;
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
