// node tests/js/ledger.test.mjs — checks balances, lateness and the home figures on a hand-worked shop
import assert from "node:assert/strict";
import { saleState, overview, waNumber } from "../../app/js/ledger.js";

const sale = { id: "s1", customerId: "c1", price: 1500, cost: 1300, deposit: 300, soldOn: "2026-11-01",
  plan: [{ n: 1, due: "2026-12-01", amount: 300 }, { n: 2, due: "2026-12-13", amount: 300 }, { n: 3, due: "2027-01-13", amount: 300 }, { n: 4, due: "2027-02-13", amount: 300 }] };
const pays = [
  { id: "p0", saleId: "s1", amount: 300, paidOn: "2026-11-01", createdAt: 0, kind: "deposit-at-sale" },
  { id: "p1", saleId: "s1", amount: 300, paidOn: "2026-12-01", createdAt: 1 },
];
// Hand-worked on 22 Dec: paid 600 of 1,500 → 900 left; the 13 Dec payment is 9 days late
let st = saleState(sale, pays, "2026-12-22");
assert.equal(st.balance, 900);
assert.equal(st.lateAmount, 300);
assert.equal(st.daysLate, 9);
assert.equal(st.status, "late");
assert.equal(st.timesOnTime, 1);
assert.equal(st.next.due, "2027-01-13");

// A part payment of 100 reduces what is late but keeps it late
st = saleState(sale, [...pays, { id: "p2", saleId: "s1", amount: 100, paidOn: "2026-12-20", createdAt: 2 }], "2026-12-22");
assert.equal(st.lateAmount, 200);
assert.equal(st.balance, 800);

// Paying the late one, late, counts as a late payment
st = saleState(sale, [...pays, { id: "p3", saleId: "s1", amount: 300, paidOn: "2026-12-20", createdAt: 3 }], "2026-12-22");
assert.equal(st.status, "ok");
assert.equal(st.timesLate, 1);

const o = overview({ customers: [{ id: "c1", name: "Kwame" }], sales: [sale], payments: pays }, "2026-12-22");
assert.equal(o.owed, 900);
assert.equal(o.late, 300);
assert.equal(o.chase.length, 1);
assert.equal(o.trend.at(-1), 900);

assert.equal(waNumber("024 123 4567"), "233241234567");
assert.equal(waNumber("+233 24 123 4567"), "233241234567");
console.log("ledger: all checks passed");

// Money recovered, hand-worked: reminded on 1 Dec and 20 Dec.
// 5 Dec (4 days after) counts; 18 Dec (17 days after the 1 Dec one) doesn't; 22 Dec (2 days after) counts; the deposit never counts.
{
  const { moneyRecovered } = await import("../../app/js/insights.js");
  const s = { id: "r1", customerId: "c9", item: "Fridge", reminders: [{ on: "2026-12-01" }, { on: "2026-12-20" }] };
  const ps = [
    { saleId: "r1", amount: 500, paidOn: "2026-11-20", kind: "deposit-at-sale" },
    { saleId: "r1", amount: 200, paidOn: "2026-12-05" },
    { saleId: "r1", amount: 150, paidOn: "2026-12-18" },
    { saleId: "r1", amount: 100, paidOn: "2026-12-22" },
  ];
  const all = moneyRecovered([s], ps);
  assert.equal(all.total, 300); assert.equal(all.count, 2); assert.equal(all.customers, 1); assert.equal(all.sent, 2);
  const dec20on = moneyRecovered([s], ps, "2026-12-20", "2026-12-31");
  assert.equal(dec20on.total, 100); assert.equal(dec20on.sent, 1);
  assert.equal(moneyRecovered([{ ...s, reminders: [] }], ps).total, 0);
}
