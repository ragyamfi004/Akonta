// node tests/js/ledger.test.mjs — checks balances, lateness and the home figures on a hand-worked shop
import assert from "node:assert/strict";
import { saleState, overview, waNumber, parseAmount } from "../../app/js/ledger.js";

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
assert.equal(waNumber("+233 (0)24 123 4567"), "233241234567");
assert.equal(waNumber("00233 24 123 4567"), "233241234567");

// Paid in full (150), then the payment is corrected to 100: 50 is owed from the day of the sale, 3 days late on the 22nd
{
  const cash = { id: "f1", customerId: "c1", price: 150, deposit: 0, soldOn: "2026-12-19", how: "full", plan: [] };
  assert.equal(saleState(cash, [{ saleId: "f1", amount: 150, paidOn: "2026-12-19", createdAt: 0 }], "2026-12-22").status, "paid");
  const s = saleState(cash, [{ saleId: "f1", amount: 100, paidOn: "2026-12-19", createdAt: 0 }], "2026-12-22");
  assert.equal(s.status, "late"); assert.equal(s.lateAmount, 50); assert.equal(s.daysLate, 3); assert.equal(s.balance, 50);
}

// Amounts as people type them; anything unclear is refused rather than guessed
for (const [typed, want] of [["1500", 1500], ["1,500", 1500], ["1 500", 1500], ["GH₵ 1,500.50", 1500.5], ["12,50", 12.5], ["1,234,567", 1234567], [".5", 0.5], ["15%", 15], ["-3", -3], [20, 20]]) assert.equal(parseAmount(typed), want, typed);
for (const typed of ["", " ", null, "abc", "12abc", "1,5000", "1.2.3", "10-12", "1e9"]) assert.ok(Number.isNaN(parseAmount(typed)), String(typed));
// Finding an item: best sellers first, then what's typed, then near spellings
{
  const { findItems, soldLately } = await import("../../app/js/insights.js");
  const items = [["Earphones", 3], ["Phone case", 9], ["Rice", 0], ["Samsung A15", 2]].map(([name, qty]) => ({ name, qty }));
  const names = (q, sold) => findItems(items, q, sold).items.map((i) => i.name);
  const sold = soldLately([{ item: "samsung a15 ", soldOn: "2026-12-20" }, { item: "Rice", soldOn: "2026-12-20" }, { item: "Phone case", soldOn: "2026-06-01" }], "2026-12-24");
  assert.deepEqual(sold, { "samsung a15": 1, rice: 1 });
  assert.deepEqual(names("", sold), ["Samsung A15", "Earphones", "Phone case", "Rice"]);
  assert.deepEqual(names("pho"), ["Phone case", "Earphones"]);
  assert.deepEqual(names("samsnug"), ["Samsung A15"]); // two letters swapped
  assert.deepEqual(names("fone"), []); assert.deepEqual(names("rcie"), ["Rice"]); assert.deepEqual(names("ric x"), []);
  assert.equal(findItems(items, "samsung").close, false); assert.equal(findItems(items, "samsug").close, true);
}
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
