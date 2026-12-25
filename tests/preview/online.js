// A pretend online.js for previews and screen tests: the same functions, but "online" is only this page's memory and nobody
// real signs in. `pretend` on the page lets a screen test turn the internet off, sell from a second phone, or start again on a new phone.
import * as db from "./db.js";
export const ready = true;
const KEY = "akonta-pretend-2", ORDER = ["customers", "items", "sales", "payments", "stock_moves", "settings", "history"];
let world = null, up = true, me = null;
try { world = JSON.parse(localStorage.getItem(KEY)); } catch {}
if (!world) { // a new preview starts on the first screen, whatever an older one left in this browser
  const all = ["customers", "sales", "payments", "settings", "items", "history", "online", "copied"];
  await db.together(all, "readwrite", async (t) => { for (const s of all) for (const v of await t.all(s)) t.del(s, v.id); });
}
world ||= { shops: [], rows: {}, seq: 0, signedIn: false };
world.people ||= {};
if (world.signedIn) me = world.me;
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(world)); } catch {} };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const net = async () => { await wait(180); if (!up) throw Object.assign(new Error("No internet"), { offline: true }); };

export const who = () => me;
const enter = (who) => { me = world.me = who; world.signedIn = true; save(); };
const no = (m) => { throw new Error(m); };
export async function signIn() { await net(); await wait(500); enter({ email: "akosua@example.com", name: "Akosua Mensah" }); }
export async function signUp({ name, email, password }) { await net(); await wait(400); if (world.people[email]) no("That email already has an account. Sign in instead"); world.people[email] = { name, password: password.length }; enter({ email, name }); return true; }
export async function signInEmail({ email, password }) { await net(); await wait(400); const p = world.people[email]; if (!p || p.password !== password.length) no("That email and password don't match"); enter({ email, name: p.name }); }
export async function forgot() { await net(); }
export async function newPassword() { await net(); }
export async function finishSignIn() { return null; }
export async function signOut({ others } = {}) { if (others) return net(); me = null; world.signedIn = false; save(); }
export async function myShops() { await net(); return world.shops.filter((s) => s.by === me.email).map(({ id, name }) => ({ id, name })); }
export async function rpc(name, a) {
  await net();
  if (name === "create_shop") { const id = "shop" + Date.now(); world.shops.push({ id, name: a.name, by: me.email }); world.rows[id] = {}; save(); return id; }
  if (name === "delete_account") { for (const s of world.shops.filter((x) => x.by === me.email)) delete world.rows[s.id]; world.shops = world.shops.filter((x) => x.by !== me.email); delete world.people[me.email]; save(); return null; }
  const rows = world.rows[a.shop];
  if (name === "pull") return Object.values(rows).filter((r) => r.seq > a.since).sort((x, y) => x.seq - y.seq).slice(0, a.most).map((r) => structuredClone(r));
  for (const t of ORDER) for (const c of a.changes.filter((x) => x.store === t)) {
    const key = `${t}/${c.id}`, was = rows[key];
    if (t === "stock_moves" || t === "history") { if (was) continue; rows[key] = { store: t, id: c.id, data: c.data, seq: ++world.seq }; if (t === "stock_moves") { const it = rows[`items/${c.data.itemId}`]; it.qty += c.data.change; it.seq = ++world.seq; } }
    else if (c.deleted) { if (was) Object.assign(was, { data: {}, deleted: true, seq: ++world.seq }); }
    else rows[key] = { store: t, id: c.id, data: c.data, deleted: false, qty: was?.qty ?? (t === "items" ? 0 : null), seq: ++world.seq };
  }
  save(); return world.seq;
}


const mine = () => world.shops.find((s) => s.by === me?.email);
globalThis.pretend = {
  internet(on) { up = on; if (on) dispatchEvent(new Event("online")); },
  async otherPhoneSells() {
    const shop = mine().id, rows = Object.values(world.rows[shop]), it = rows.find((r) => r.store === "items" && !r.deleted && r.qty > 0), c = rows.find((r) => r.store === "customers" && !r.deleted);
    const id = "far" + Date.now().toString(36), day = new Date().toISOString().slice(0, 10), price = it.data.price;
    await rpc("push", { shop, changes: [{ store: "sales", id, data: { id, customerId: c.id, itemId: it.id, took: 1, item: it.data.name, cost: it.data.cost, price, deposit: price, soldOn: day, how: "full", plan: [], createdAt: Date.now() } },
      { store: "payments", id: "p" + id, data: { id: "p" + id, saleId: id, customerId: c.id, amount: price, paidOn: day, method: "Cash", createdAt: Date.now() } }, { store: "stock_moves", id: "m" + id, data: { id: "m" + id, itemId: it.id, change: -1 } }] });
    dispatchEvent(new Event("online"));
  },
  async newPhone() {
    const all = ["customers", "sales", "payments", "settings", "items", "history", "online", "copied"];
    await db.together(all, "readwrite", async (t) => { for (const s of all) for (const v of await t.all(s)) t.del(s, v.id); });
    me = null; world.signedIn = false; save(); location.hash = "#/welcome";
  },
};
