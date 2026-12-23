// Storage on the owner's phone (IndexedDB). Nothing leaves the device.
// If IndexedDB isn't available (some previews and private modes), it falls back to memory
// and the app shows a banner saying nothing will be kept.
const NAME = "akonta", VERSION = 3, STORES = ["customers", "sales", "payments", "settings", "items", "history"];
let dbp = null, memory = null;

function open() {
  if (dbp) return dbp;
  dbp = new Promise((resolve) => {
    let req;
    try { req = indexedDB.open(NAME, VERSION); } catch { memory = {}; return resolve(null); }
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const s of STORES) if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: "id" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => { memory = {}; resolve(null); };
  });
  return dbp;
}

export const persistent = async () => !!(await open());

async function tx(store, mode, fn) {
  const db = await open();
  if (!db) {
    memory[store] ||= new Map();
    return fn(null, memory[store]);
  }
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, mode), os = t.objectStore(store);
    let out;
    Promise.resolve(fn(os, null)).then((v) => (out = v));
    t.oncomplete = () => resolve(out);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}
const req2p = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });

export const all = (store) => tx(store, "readonly", (os, mem) => (mem ? [...mem.values()] : req2p(os.getAll())));
export const get = (store, id) => tx(store, "readonly", (os, mem) => (mem ? mem.get(id) : req2p(os.get(id))));
export const put = (store, value) => tx(store, "readwrite", (os, mem) => (mem ? mem.set(value.id, value) : req2p(os.put(value))));
export const del = (store, id) => tx(store, "readwrite", (os, mem) => (mem ? mem.delete(id) : req2p(os.delete(id))));
export const clear = (store) => tx(store, "readwrite", (os, mem) => (mem ? mem.clear() : req2p(os.clear())));

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export const DEFAULT_SETTINGS = { id: "shop", shopName: "", ownerName: "", momo: "", targetMargin: 0.15, yearlyRate: 0.12, creditLimit: 1000, lateDays: 14, travel: {}, shopPlace: "Shop", defaultCount: 4, planEvery: "month", firstDueDays: 30, laterDays: 14, reminderLang: "en", payByDays: 3, reorderAtDefault: 5, tripCost: 40, leadDays: 3, theme: "auto", lastBackup: null };
export async function settings() { return { ...DEFAULT_SETTINGS, ...((await get("settings", "shop")) || {}) }; }
export const saveSettings = (s) => put("settings", { ...s, id: "shop" });

// Backup: one JSON file the owner keeps (WhatsApp it to themselves, or save to Drive)
export async function exportAll() {
  const data = { app: "akonta", version: 1, exportedAt: new Date().toISOString() };
  for (const s of STORES) data[s] = await all(s);
  return data;
}
// check a backup before anything is touched: right app, every list present, every record has an id
export function checkBackup(data) {
  if (!data || data.app !== "akonta") throw new Error("That file isn't an Akonta backup.");
  if (!Array.isArray(data.items)) data.items = []; // backups from before stock was added
  if (!Array.isArray(data.history)) data.history = []; // backups from before the change history
  for (const s of STORES) {
    if (!Array.isArray(data[s])) throw new Error("That backup file is incomplete.");
    if (data[s].some((v) => !v || typeof v !== "object" || v.id == null)) throw new Error("That backup file is damaged.");
  }
  return data;
}
export async function importAll(data) {
  checkBackup(data);
  for (const s of STORES) { await clear(s); for (const v of data[s]) await put(s, v); }
}

// Change history: a plain list of what was changed and when, kept on this phone and in backups
export async function logChange(action, what, extra = {}) {
  try { await put("history", { id: uid(), at: new Date().toISOString(), action, what, ...extra }); } catch {}
}
