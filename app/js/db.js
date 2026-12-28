// Storage on the owner's phone (IndexedDB). This file never talks to the internet; sync.js does, and only for a signed-in shop.
// If IndexedDB isn't available (some previews and private modes), it falls back to memory
// and the app shows a banner saying nothing will be kept.
import { named } from "./place.js";
const NAME = named("akonta"), VERSION = 4, STORES = ["customers", "sales", "payments", "settings", "items", "history"];
// About the online copy, and only for this phone: never in a backup file, and never sent.
// "online" holds the sign-in and what is being sent; "copied" remembers each record as it was last seen online.
const OWN = ["online", "copied"];
let dbp = null, memory = null;

const connect = () => new Promise((resolve, reject) => {
    let req;
    try { req = indexedDB.open(NAME, VERSION); } catch (e) { return reject(e); }
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const s of [...STORES, ...OWN]) if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: "id" });
    };
    req.onsuccess = () => {
      const db = req.result;
      // the phone can close storage under a sleeping app; forget the connection so the next read opens a new one
      db.onclose = () => { dbp = null; };
      db.onversionchange = () => { db.close(); dbp = null; };
      resolve(db);
    };
    req.onerror = () => reject(req.error);
});
// try twice before giving up: a phone waking up, or short of space, can refuse the first time
function open() {
  return (dbp ||= connect().catch(() => new Promise((r) => setTimeout(r, 400)).then(connect)).catch(() => { memory = {}; return null; }));
}

// Someone to tell whenever the shop's records change (sync.js, so it can send them)
let listener = null;
export const onChange = (fn) => { listener = fn; };
const changed = (stores) => { if (listener && stores.some((s) => STORES.includes(s))) listener(); };

export const persistent = async () => !!(await open());

async function begin(stores, mode) {
  // "strict": a saved record is on the phone's disk before the app says so, even if the battery dies next
  const start = async () => (await open()).transaction(stores, mode, { durability: mode === "readwrite" ? "strict" : "default" });
  try { return await start(); }
  catch (e) { if (e.name !== "InvalidStateError") throw e; dbp = null; return start(); } // the connection was closed: open it again
}
async function tx(store, mode, fn) {
  const out = await run(store, mode, fn);
  if (mode === "readwrite") changed([store]);
  return out;
}
async function run(store, mode, fn) {
  if (!(await open())) {
    memory[store] ||= new Map();
    return fn(null, memory[store]);
  }
  const t = await begin(store, mode);
  return new Promise((resolve, reject) => {
    let out;
    t.oncomplete = () => resolve(out);
    t.onabort = t.onerror = () => reject(t.error || new Error("Not saved"));
    const fail = (e) => { reject(e); try { t.abort(); } catch {} };
    try { Promise.resolve(fn(t.objectStore(store), null)).then((v) => (out = v), fail); } catch (e) { fail(e); }
  });
}
// Several changes that belong together: all of them are saved, or none are.
// Each change is [store, "put", record], [store, "del", id] or [store, "clear"].
export async function batch(changes) {
  if (!changes.length) return;
  await saveBatch(changes); changed(changes.map((c) => c[0]));
}
async function saveBatch(changes) {
  if (!(await open())) {
    for (const [s, what, v] of changes) { const m = (memory[s] ||= new Map()); what === "put" ? m.set(v.id, v) : what === "del" ? m.delete(v) : m.clear(); }
    return;
  }
  const t = await begin([...new Set(changes.map((c) => c[0]))], "readwrite");
  return new Promise((resolve, reject) => {
    t.oncomplete = () => resolve();
    t.onabort = t.onerror = () => reject(t.error || new Error("Not saved"));
    try {
      for (const [s, what, v] of changes) { const os = t.objectStore(s); what === "put" ? os.put(v) : what === "del" ? os.delete(v) : os.clear(); }
    } catch (e) { reject(e); try { t.abort(); } catch {} }
  });
}
const req2p = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });

// Reading and writing several lists as one step, so a sale saved at the same moment is never half seen or overwritten.
// `fn` gets { all, get, put, del } and may only wait for those. It doesn't count as the owner changing something.
export async function together(stores, mode, fn) {
  if (!(await open())) {
    const m = (s) => (memory[s] ||= new Map());
    return fn({ all: async (s) => [...m(s).values()], get: async (s, id) => m(s).get(id), put: (s, v) => { m(s).set(v.id, v); }, del: (s, id) => { m(s).delete(id); } });
  }
  const t = await begin(stores, mode), os = (s) => t.objectStore(s);
  return new Promise((resolve, reject) => {
    let out;
    t.oncomplete = () => resolve(out);
    t.onabort = t.onerror = () => reject(t.error || new Error("Not saved"));
    const fail = (e) => { reject(e); try { t.abort(); } catch {} };
    try {
      Promise.resolve(fn({ all: (s) => req2p(os(s).getAll()), get: (s, id) => req2p(os(s).get(id)), put: (s, v) => { os(s).put(v); }, del: (s, id) => { os(s).delete(id); } })).then((v) => (out = v), fail);
    } catch (e) { fail(e); }
  });
}

export const all = (store) => tx(store, "readonly", (os, mem) => (mem ? [...mem.values()] : req2p(os.getAll())));
export const get = (store, id) => tx(store, "readonly", (os, mem) => (mem ? mem.get(id) : req2p(os.get(id))));
export const put = (store, value) => tx(store, "readwrite", (os, mem) => (mem ? mem.set(value.id, value) : req2p(os.put(value))));
export const del = (store, id) => tx(store, "readwrite", (os, mem) => (mem ? mem.delete(id) : req2p(os.delete(id))));
export const clear = (store) => tx(store, "readwrite", (os, mem) => (mem ? mem.clear() : req2p(os.clear())));

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export const DEFAULT_SETTINGS = { id: "shop", shopName: "", ownerName: "", momo: "", targetMargin: 0.15, yearlyRate: 0.12, creditLimit: 1000, lateDays: 14, travel: {}, shopPlace: "Shop", defaultCount: 4, planEvery: "month", firstDueDays: 30, laterDays: 14, reminderLang: "en", payByDays: 3, reorderAtDefault: 5, tripCost: 40, leadDays: 3, theme: "auto", lastBackup: null };
// A setting that should be a number but isn't (from a damaged or made-up backup) goes back to the usual one
export async function settings() {
  const s = { ...DEFAULT_SETTINGS, ...((await get("settings", "shop")) || {}) };
  for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) if (typeof v === "number" && !Number.isFinite(s[k])) s[k] = v;
  return s;
}
// Change some settings and leave the rest alone. Read and write happen in one step, so two quick changes can't undo each other.
export const patchSettings = (patch) => tx("settings", "readwrite", (os, mem) => {
  const merge = (was) => ({ ...DEFAULT_SETTINGS, ...(was || {}), ...patch, id: "shop" });
  if (mem) { mem.set("shop", merge(mem.get("shop"))); return; }
  return new Promise((ok, no) => {
    const r = os.get("shop");
    r.onerror = () => no(r.error);
    r.onsuccess = () => { try { req2p(os.put(merge(r.result))).then(ok, no); } catch (e) { no(e); } };
  });
});

// Backup: one JSON file the owner keeps (WhatsApp it to themselves, or save to Drive)
export async function exportAll() {
  const data = { app: "akonta", version: 1, exportedAt: new Date().toISOString() };
  for (const s of STORES) data[s] = await all(s);
  data.settings = data.settings.map(({ pin, backupLock, backupOpen, ...rest }) => rest); // the PIN and the backup key belong to this phone, not to a file that gets shared
  return data;
}
const isId = (id) => id != null && id !== "";
const isDay = (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)), isNum = Number.isFinite, isText = (v) => typeof v === "string";
const READABLE = {
  customers: (c) => isText(c.name),
  sales: (s) => isId(s.customerId) && isText(s.item) && isNum(s.price) && isDay(s.soldOn) && (s.plan == null || (Array.isArray(s.plan) && s.plan.every((r) => r && isDay(r.due) && isNum(r.amount)))),
  payments: (p) => isId(p.saleId) && isNum(p.amount) && isDay(p.paidOn),
  items: (i) => isText(i.name) && isNum(i.cost) && isNum(i.price) && isNum(i.qty),
  history: (h) => isText(h.at) && isText(h.action),
};
// can the app read this record? One damaged record must not stop the whole book from opening
export const readable = (store, v) => !READABLE[store] || READABLE[store](v);
// check a backup before anything is touched: right app, every list present, every record has an id
export function checkBackup(data) {
  if (!data || data.app !== "akonta") throw new Error("That file isn't an Akontaa backup.");
  if (!Array.isArray(data.items)) data.items = []; // backups from before stock was added
  if (!Array.isArray(data.history)) data.history = []; // backups from before the change history
  for (const s of STORES) {
    if (!Array.isArray(data[s])) throw new Error("That backup file is incomplete.");
    if (data[s].some((v) => !v || typeof v !== "object" || v.id == null)) throw new Error("That backup file is damaged.");
  }
  return data;
}
// how many records in a backup can't be read, and so would be left out
export const unreadable = (data) => STORES.reduce((n, s) => n + data[s].filter((v) => !readable(s, v)).length, 0);
// Replace everything with a backup, in one step: if any of it can't be saved, the records already here stay as they were.
// The PIN stays the one set on this phone, so an old backup can't lock the owner out.
export async function importAll(data) {
  checkBackup(data);
  const { pin, backupLock, backupOpen } = await settings(), changes = STORES.map((s) => [s, "clear"]);
  for (const s of STORES) for (const v of data[s]) {
    if (s === "settings") continue;
    if (readable(s, v)) changes.push([s, "put", v]);
  }
  const saved = data.settings.find((v) => v.id === "shop") || {};
  changes.push(["settings", "put", { ...saved, id: "shop", pin: pin || null, backupLock: backupLock || null, backupOpen: !!backupOpen }]);
  await batch(changes);
}

// Older versions could leave a sale without its customer (loading the sample shop twice). Give it a name again so the money shows.
export async function repair() {
  const [customers, sales] = await Promise.all([all("customers"), all("sales")]), known = new Set(customers.map((c) => c.id));
  const lost = [...new Set(sales.filter((s) => readable("sales", s) && !known.has(s.customerId)).map((s) => s.customerId))];
  if (!lost.length) return 0;
  await batch(lost.map((id) => ["customers", "put", { id, name: "Unknown customer", phone: "", area: "", createdAt: Date.now() }]));
  await logChange("Customer restored", `${lost.length} sale${lost.length === 1 ? "" : "s"} had no customer. Open “Unknown customer” to put the name back.`);
  return lost.length;
}

// Change history: a plain list of what was changed and when, kept on this phone and in backups
export async function logChange(action, what, extra = {}) {
  try { await put("history", { id: uid(), at: new Date().toISOString(), action, what, ...extra }); } catch {}
}
