// A pretend online.js for previews and screen tests: the same functions, but "online" is only this page's memory and nobody
// real signs in. The bar at the top turns the internet off, sells from a second phone, or starts again on a new phone.
import * as db from "./db.js";
export const ready = true;
const KEY = "akonta-pretend", ORDER = ["customers", "items", "sales", "payments", "stock_moves", "settings", "history"];
let world = null, up = true, me = null;
try { world = JSON.parse(localStorage.getItem(KEY)); } catch {}
world ||= { shops: [], rows: {}, seq: 0, signedIn: false };
if (world.signedIn) me = { email: "akosua@example.com", name: "Akosua" };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(world)); } catch {} };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const net = async () => { await wait(180); if (!up) throw Object.assign(new Error("No internet"), { offline: true }); };

export const who = () => me;
export async function signIn() { await net(); await wait(500); me = { email: "akosua@example.com", name: "Akosua" }; world.signedIn = true; save(); }
export async function finishSignIn() { return null; }
export async function signOut({ others } = {}) { if (others) return net(); me = null; world.signedIn = false; save(); }
export async function myShops() { await net(); return world.shops; }
export async function rpc(name, a) {
  await net();
  if (name === "create_shop") { const id = "shop" + Date.now(); world.shops.push({ id, name: a.name }); world.rows[id] = {}; save(); return id; }
  if (name === "delete_shop") { world.shops = world.shops.filter((s) => s.id !== a.shop); delete world.rows[a.shop]; save(); return null; }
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

// ---------- the preview bar ----------
const bar = document.createElement("div"); bar.className = "pvbar noprint";
bar.innerHTML = `<style>.pvbar{position:relative;z-index:30;display:flex;gap:6px;justify-content:center;padding:6px 8px;background:var(--s2);font:500 12.5px Inter,sans-serif;color:var(--ink2)}.pvbar button{border:0;border-radius:8px;background:var(--s4);color:var(--ink);font:inherit;min-height:32px;padding:0 10px;cursor:pointer}.pvbar+*{--pv:44px}.gate{min-height:calc(100svh - 44px)!important}</style>
  <button type="button" data-p="net" aria-pressed="true">Internet on</button><button type="button" data-p="sell">Other phone sells</button><button type="button" data-p="new">New phone</button>`;
document.body.prepend(bar);
const say = (t) => { document.querySelector(".toast")?.remove(); const d = document.createElement("div"); d.className = "toast"; d.textContent = t; document.body.append(d); setTimeout(() => d.remove(), 3200); };
bar.addEventListener("click", async (e) => {
  const what = e.target.dataset?.p; if (!what) return;
  if (what === "net") { up = !up; e.target.textContent = `Internet ${up ? "on" : "off"}`; e.target.setAttribute("aria-pressed", up); if (up) dispatchEvent(new Event("online")); return; }
  if (what === "sell") {
    const rows = me && world.shops[0] && world.rows[world.shops[0].id], it = rows && Object.values(rows).find((r) => r.store === "items" && !r.deleted && r.qty > 0), c = rows && Object.values(rows).find((r) => r.store === "customers" && !r.deleted);
    if (!it || !c) return say("Sign up and load the sample shop first.");
    const id = "far" + Date.now().toString(36), day = new Date().toISOString().slice(0, 10), was = up; up = true;
    await rpc("push", { shop: world.shops[0].id, changes: [{ store: "sales", id, data: { id, customerId: c.id, itemId: it.id, took: 1, item: it.data.name, cost: it.data.cost, price: it.data.price, deposit: it.data.price, soldOn: day, how: "full", plan: [], createdAt: Date.now() } },
      { store: "payments", id: "p" + id, data: { id: "p" + id, saleId: id, customerId: c.id, amount: it.data.price, paidOn: day, method: "Cash", createdAt: Date.now() } }, { store: "stock_moves", id: "m" + id, data: { id: "m" + id, itemId: it.id, change: -1 } }] });
    up = was; if (up) dispatchEvent(new Event("online"));
    return say(`The other phone sold 1 ${it.data.name} to ${c.data.name}.`);
  }
  const s = await db.settings();
  await db.together(["customers", "sales", "payments", "settings", "items", "history", "online", "copied"], "readwrite", async (t) => {
    for (const st of ["customers", "sales", "payments", "settings", "items", "history", "online", "copied"]) for (const v of await t.all(st)) t.del(st, v.id);
    t.put("settings", { id: "shop", theme: s.theme });
  });
  me = null; world.signedIn = false; save(); location.hash = "#/welcome";
});
