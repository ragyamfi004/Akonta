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
