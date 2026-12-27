// 2,000 phones and one database, on a pretend clock: does everybody get served without a stampede?
// Uses the app's own syncing code. `node tests/js/rush.test.mjs [path to another sync.js]` measures another version the same way.
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
const other = process.argv[2], { makeSync } = await import(other ? pathToFileURL(other).href : "../../app/js/sync.js");
const PHONES = 2000, MIN = 60000;

// phones first, on the real clock
const dbs = await Promise.all(Array.from({ length: PHONES }, async (_, i) => { const db = await import(`../../app/js/db.js?rush${i}`); await db.persistent(); return db; }));

// ---------- the pretend clock ----------
let clock = 1.8e12, ids = 0; const due = new Map(), start = clock, breathe = setImmediate;
Date.now = () => clock;
globalThis.setTimeout = (fn, ms = 0) => { due.set(++ids, { at: clock + Math.max(0, ms), fn }); return ids; };
globalThis.clearTimeout = (id) => { due.delete(id); };
const settle = async () => { for (let i = 0; i < 3; i++) await new Promise((r) => breathe(r)); };
async function run(ms) { // step by step, a tenth of a second at a time
  for (const end = clock + ms; clock < end; ) { clock += 100; let any = false; for (const [id, t] of due) if (t.at <= clock) { due.delete(id); t.fn(); any = true; } if (any) await settle(); }
}

// ---------- the database, which only counts who knocks ----------
const net = { up: true, busy: false }; let knocks = [], first = 0;
const server = (i) => ({ rpc: async (fn) => {
  if (!net.up) throw Object.assign(new Error("No internet"), { offline: true });
  knocks.push(clock); if (i === 0) first++;
  if (net.busy) throw Object.assign(new Error("Busy"), { offline: true, busy: true });
  return fn === "pull" ? [] : 1;
} });
const busiest = () => { const by = {}; for (const t of knocks) { const s = Math.floor((t - start) / 1000); by[s] = (by[s] || 0) + 1; } return Math.max(0, ...Object.values(by)); };
const phones = dbs.map((db, i) => ({ db, sync: makeSync(db, server(i)) }));
for (const [i, p] of phones.entries()) {
  await p.sync.join(`shop${i}`, "Shop"); p.db.onChange(() => p.sync.soon());
  const tick = () => { (p.sync.check || p.sync.now)(); setTimeout(tick, MIN); }; setTimeout(tick, Math.random() * MIN); // the minute's look for news, as main.js does it
}
const sale = (p, id) => p.db.put("customers", { id, name: "Ama" });
const waiting = () => phones.filter((p) => p.sync.state().waiting || p.sync.state().error).length;
const say = (what) => console.log(`${what}: busiest second ${busiest()}, ${knocks.length} requests, ${waiting()} phones still waiting`);

await run(3 * MIN); knocks = []; await run(5 * MIN); say("An ordinary five minutes");
const usual = busiest();

// ---------- the internet goes for a whole country, everybody sells, and it comes back ----------
net.up = false; await Promise.all(phones.map((p) => sale(p, "c1"))); await run(10 * MIN);
net.up = true; knocks = []; for (const p of phones) (p.sync.back || p.sync.now)(); await settle(); await run(35000); say("The internet is back, first 35 seconds");
if (!other) { assert.equal(waiting(), 0, "everybody is served within 35 seconds"); assert.ok(busiest() < PHONES * 3 / 30 * 1.6, "spread over the half minute"); }

// ---------- the database is overloaded for ten minutes ----------
await run(3 * MIN); net.busy = true; knocks = []; await Promise.all(phones.map((p) => sale(p, "c2"))); await run(5 * MIN); knocks = []; await run(5 * MIN); say("The database is struggling, minutes 5 to 10");
if (!other) assert.ok(knocks.length < PHONES * 5 / 2, "phones ease off instead of knocking every minute");
net.busy = false; knocks = []; await run(5 * MIN + 1000); say("It recovers, next 5 minutes");
if (!other) { assert.equal(waiting(), 0, "everybody is served"); assert.ok(busiest() < usual * 4, "and no stampede"); }

// ---------- one phone, up close ----------
if (!other) {
  const p = phones[0]; net.up = false; await sale(p, "c3"); await run(20 * MIN);
  net.up = true; for (let i = 0; i < 40; i++) { p.sync.back(); await run(1000); } // a flickering signal
  assert.equal(p.sync.state().waiting, 0, "a flickering signal never pushes the turn away");
  net.busy = true; await p.sync.now(); first = 0;
  await sale(p, "c4"); await p.sync.check(); await p.sync.opened(); p.sync.back(); await run(7000);
  assert.equal(first, 0, "told that the database is busy, nothing the phone does by itself asks sooner");
  net.busy = false; assert.ok((await p.sync.now()).ok, "the owner's own tap goes straight through"); assert.equal(p.sync.state().waiting, 0);
  console.log("ok");
}
process.exit(0);
