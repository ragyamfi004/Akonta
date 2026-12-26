// Two phones, one shop, and the real database rules. Started by tests/database/test_two_phones.py, which runs the database.
import assert from "node:assert/strict";
import { makeSync } from "../../app/js/sync.js";
const BASE = process.argv[2];

const phone = async (name, user) => {
  const db = await import(`../../app/js/db.js?${name}`), net = { up: true, loseReply: 0, sent: 0 };
  const server = { rpc: async (fn, args) => {
    if (!net.up) throw Object.assign(new Error("No internet"), { offline: true });
    const r = await fetch(`${BASE}/${fn}`, { method: "POST", headers: { "x-user": user }, body: JSON.stringify(args) }), data = await r.json();
    if (fn === "push") net.sent += args.changes.length;
    if (fn === "push" && net.loseReply > 0) { net.loseReply--; throw Object.assign(new Error("Reply lost"), { offline: true }); }
    if (!r.ok) throw Object.assign(new Error(data.message), { badRecord: /^2[23]/.test(data.code) });
    return data;
  } };
  const sync = makeSync(db, server);
  return { db, net, sync, server, go: async (o) => { const r = await sync.now(o); if (r.error && !r.error.offline) throw r.error; return r; },
    put: (s, v) => db.put(s, v), all: async (s) => (await db.all(s)).sort((a, b) => (a.id < b.id ? -1 : 1)), get: (s, id) => db.get(s, id) };
};
const ama = (id = "c1", more = {}) => ({ id, name: "Ama Serwaa", phone: "0240000001", ...more });
const rice = (qty, more = {}) => ({ id: "i1", name: "Rice", cost: 300, price: 360, qty, photo: null, photoCredit: null, ...more });
const sale = (id = "s1", more = {}) => ({ id, customerId: "c1", item: "Rice", price: 360, soldOn: "2026-12-25", plan: [{ due: "2027-01-25", amount: 360 }], ...more });
const pay = (id, amount = 100) => ({ id, saleId: "s1", customerId: "c1", amount, paidOn: "2026-12-25" });
const sell = async (p, id, n = 1) => { const it = await p.get("items", "i1"); await p.db.batch([["sales", "put", sale(id, { itemId: "i1" })], ["items", "put", { ...it, qty: Math.max(0, it.qty - n) }]]); };

let pairs = 0;
const pair = async () => { // a shop open on two phones, with a book on the first
  const n = ++pairs, user = crypto.randomUUID(), [a, b] = await Promise.all([phone(`a${n}`, user), phone(`b${n}`, user)]), shop = await a.server.rpc("create_shop", { name: `Shop ${n}` });
  await a.db.batch([["customers", "put", ama()], ["items", "put", rice(10)], ["sales", "put", sale()], ["payments", "put", pay("p1")], ["history", "put", { id: "h1", at: "2026-12-25T10:00:00Z", action: "Sale", what: "Rice" }]]);
  await a.db.patchSettings({ shopName: `Shop ${n}`, pin: { salt: "x", hash: "y" }, theme: "light", creditLimit: 500 });
  await a.sync.join(shop, `Shop ${n}`); await a.go(); await b.sync.join(shop, `Shop ${n}`); await b.go();
  return { a, b, shop, user, n };
};
const same = async (a, b) => { for (const s of ["customers", "items", "sales", "payments", "history"]) assert.deepEqual(await a.all(s), await b.all(s), s); };
const checks = [];
const check = (name, fn) => checks.push([name, fn]);

check("a new phone gets the whole book, but not the PIN or the look of the other phone", async () => {
  const { a, b } = await pair(); await same(a, b);
  const s = await b.db.settings(); assert.equal(s.creditLimit, 500); assert.equal(s.pin, undefined); assert.equal(s.theme, "auto");
  assert.equal((await a.db.settings()).theme, "light"); assert.equal((await a.sync.count()).waiting, 0);
});
check("nothing changed means nothing is sent", async () => { const { a } = await pair(), before = a.net.sent; await a.go(); assert.equal(a.net.sent, before); });
check("the PIN and the photo never leave the phone", async () => {
  const { a, shop } = await pair(); await a.put("items", rice(10, { photo: "data:image/jpeg;base64,AAAA", photoCredit: "Someone" })); await a.db.patchSettings({ backupLock: { k: 1 }, backupOpen: true, yearlyRate: 0.2 }); await a.go();
  const up = JSON.stringify(await a.server.rpc("pull", { shop, since: 0, most: 500 }));
  for (const secret of ["base64", "Someone", "backupLock", "salt"]) assert.ok(!up.includes(secret), secret);
  assert.equal((await a.get("items", "i1")).photo, "data:image/jpeg;base64,AAAA");
});
check("work done without internet waits, is counted, and goes up later", async () => {
  const { a, b } = await pair(); a.net.up = false; await a.put("customers", ama("c2")); await a.put("payments", pay("p2"));
  await a.go(); assert.equal(a.sync.state().waiting, 2); assert.equal(a.sync.state().error, "offline");
  a.net.up = true; await a.go(); assert.equal(a.sync.state().waiting, 0); await b.go(); await same(a, b);
});
check("two phones selling without internet both count", async () => {
  const { a, b } = await pair(); await sell(a, "s2", 3); await sell(b, "s3", 2); await a.go(); await b.go(); await a.go();
  assert.equal((await a.get("items", "i1")).qty, 5); await same(a, b);
});
check("several units on one sale: both phones come off the shelf, and the sale keeps its count", async () => {
  const { a, b } = await pair();
  const many = async (p, id, n) => { const it = await p.get("items", "i1"); await p.db.batch([["sales", "put", sale(id, { itemId: "i1", count: n, took: n, price: 360 * n })], ["items", "put", { ...it, qty: it.qty - n }]]); };
  a.net.up = b.net.up = false; await many(a, "s2", 3); await many(b, "s3", 4); await a.go(); await b.go();
  a.net.up = b.net.up = true; await a.go(); await b.go(); await a.go();
  assert.equal((await b.get("items", "i1")).qty, 3); assert.deepEqual([(await b.get("sales", "s2")).count, (await a.get("sales", "s3")).took, (await a.get("sales", "s3")).price], [3, 4, 1440]); await same(a, b);
});
check("a count typed in is sent as the difference", async () => {
  const { a, b } = await pair(); await a.put("items", rice(30)); await sell(b, "s2", 1); await b.go(); await a.go(); await b.go();
  assert.equal((await b.get("items", "i1")).qty, 29); await same(a, b);
});
check("a lost reply doesn't count anything twice", async () => {
  const { a, b } = await pair(); await sell(a, "s2", 4); a.net.loseReply = 2; await a.go(); await a.go(); await sell(a, "s3", 1); await a.go(); await b.go();
  assert.equal((await a.get("items", "i1")).qty, 5); await same(a, b);
});
check("selling the last one on both phones ends at 0, not below", async () => {
  const { a, b, shop } = await pair(); await a.put("items", rice(1)); await a.go(); await b.go(); await sell(a, "s2"); await sell(b, "s3");
  for (const p of [a, b, a, b, a]) await p.go();
  assert.equal((await a.get("items", "i1")).qty, 0); await same(a, b);
  await a.put("items", rice(20)); await a.go(); await b.go(); assert.equal((await b.get("items", "i1")).qty, 20);
});
check("a deleted sale goes from both phones, and Undo brings it back", async () => {
  const { a, b } = await pair(); await a.db.batch([["sales", "del", "s1"], ["payments", "del", "p1"]]); await a.go(); await b.go();
  assert.equal((await b.all("sales")).length + (await b.all("payments")).length, 0);
  await a.db.batch([["sales", "put", sale()], ["payments", "put", pay("p1")]]); await a.go(); await b.go(); assert.equal((await b.all("payments")).length, 1); await same(a, b);
});
check("a removed item brought back keeps the right count", async () => {
  const { a, b } = await pair(); await a.db.del("items", "i1"); await a.go(); await b.go(); await a.put("items", rice(10)); await a.go(); await b.go();
  assert.equal((await b.get("items", "i1")).qty, 10); await same(a, b);
});
check("an edit on one phone and a different edit on the other both land", async () => {
  const { a, b } = await pair(); await a.put("customers", ama("c1", { phone: "0550000000" })); await b.put("sales", sale("s1", { price: 400 })); await a.go(); await b.go(); await a.go();
  assert.equal((await a.get("sales", "s1")).price, 400); assert.equal((await b.get("customers", "c1")).phone, "0550000000"); await same(a, b);
});
check("the same record edited on both phones ends the same on both", async () => {
  const { a, b } = await pair(); await a.put("customers", ama("c1", { phone: "1" })); await b.put("customers", ama("c1", { phone: "2" })); await a.go(); await b.go(); await a.go(); await same(a, b);
});
check("edited on one phone, deleted on the other: the edit is kept", async () => {
  const { a, b } = await pair(); await a.db.del("payments", "p1"); await b.put("payments", pay("p1", 150)); await a.go(); await b.go(); await a.go(); assert.equal((await a.get("payments", "p1")).amount, 150); await same(a, b);
});
check("one damaged record doesn't hold up the others", async () => {
  const { a, b } = await pair(); await a.db.batch([["payments", "put", pay("p2", -5)], ["customers", "put", ama("c3", { note: "x".repeat(70000) })], ["customers", "put", ama("c4")]]); await a.go(); await b.go();
  assert.ok(await b.get("customers", "c4")); assert.equal(await b.get("customers", "c3"), undefined); assert.equal(a.sync.state().stuck, 2); assert.equal(a.sync.state().waiting, 0);
  await a.put("customers", ama("c3")); await a.go(); await b.go(); assert.ok(await b.get("customers", "c3"));
});
check("a sale saved while a round is running isn't lost", async () => {
  const { a, b } = await pair(); await a.put("customers", ama("c2")); const r = a.go(); await a.put("payments", pay("p2")); await a.put("customers", ama("c2", { phone: "9" })); await r; await a.go(); await b.go(); await same(a, b); assert.equal((await b.get("customers", "c2")).phone, "9");
});
check("a big book goes up and comes down", async () => {
  const { a, b } = await pair(); await a.db.batch(Array.from({ length: 1300 }, (_, i) => ["payments", "put", pay(`q${i}`, 1 + i)])); await a.go(); await b.go(); assert.equal((await b.all("payments")).length, 1301); await same(a, b);
});
check("an old backup restored on a new phone doesn't undo newer work", async () => {
  const { a, b, shop, user, n } = await pair(), backup = await a.db.exportAll(); await sell(a, "s2", 4); await a.put("customers", ama("c1", { phone: "new" })); await a.go();
  const c = await phone(`c${n}`, user); await c.db.importAll(backup); await c.sync.join(shop, "x"); await c.go(); await a.go();
  assert.equal((await a.get("customers", "c1")).phone, "new"); assert.equal((await c.get("items", "i1")).qty, 6); await same(a, c);
});
check("deleting everything reaches the online copy, and Undo restores it", async () => {
  const { a, b } = await pair(), before = await a.db.exportAll(); await a.db.batch(["customers", "sales", "payments", "items"].map((s) => [s, "clear"])); await a.go(); await b.go(); assert.equal((await b.all("customers")).length, 0);
  await a.db.importAll(before); await a.go(); await b.go(); assert.equal((await b.get("items", "i1")).qty, 10); await same(a, b);
});
check("signing out and in again carries on, without sending twice", async () => {
  const { a, b, shop } = await pair(); await a.sync.leave(); await sell(a, "s2", 2); await a.go(); await b.go(); assert.equal((await b.all("sales")).length, 1);
  await a.sync.join(shop, "x"); await a.go(); await b.go(); assert.equal((await b.get("items", "i1")).qty, 8); await same(a, b);
});
check("changing to another shop never mixes the two books", async () => {
  const { a, b } = await pair(), two = await a.server.rpc("create_shop", { name: "Two" }); assert.ok(await a.sync.otherShop(two));
  await a.sync.join(two, "Two"); await a.go(); assert.equal((await a.all("customers")).length, 0); assert.deepEqual(await a.server.rpc("pull", { shop: two, since: 0, most: 500 }).then((r) => r.filter((x) => x.store !== "settings")), []);
  assert.deepEqual((await a.db.settings()).pin, { salt: "x", hash: "y" }); await b.go(); assert.equal((await b.all("customers")).length, 1);
});
check("somebody else's shop stays shut", async () => {
  const { shop, n } = await pair(), k = await phone(`k${n}`, crypto.randomUUID()); await k.put("customers", ama()); await k.sync.join(shop, "x"); const r = await k.sync.now(); assert.ok(r.error); assert.equal((await k.all("sales")).length, 0);
});

let bad = 0;
await Promise.all(checks.map(async ([name, fn]) => { try { await fn(); console.log("ok  ", name); } catch (e) { bad++; console.log("FAIL", name, "\n", e.message); } }));
console.log(`${checks.length - bad} of ${checks.length} passed`);
process.exit(bad ? 1 : 0);
