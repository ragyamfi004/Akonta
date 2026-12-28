// Keeps a shop's online copy the same as this phone's book. The phone is always the main copy: selling never waits for this.
//
// How it knows what to send: for every record it remembers how the record looked online last time ("copied").
// Anything that looks different now has to go up, so nothing has to be noted down while the owner is working,
// and a restored backup, an undo or "Delete everything" are picked up like any other change.
//
// Stock goes up as plus or minus, never as a count, so two phones selling without internet both count.
// Every phone also keeps each of those changes ("stock_moves/…" in "copied"), so if an older copy of the database is ever
// put back, the missing ones can go up again. `heal` on a "copied" line means: send this, although nothing changed here.
const ORDER = ["customers", "items", "sales", "payments", "settings", "history"]; // a sale needs its customer first
const PHONE_ONLY = ["pin", "backupLock", "backupOpen", "lockAfter", "theme", "toured", "lastBackup", "backupSnooze", "moveSnooze"]; // each phone keeps its own
const ALL = [...ORDER, "online", "copied"], AT_ONCE = 200, LONGEST = 300000, BACK_WITHIN = 30000;

// the same record always gives the same text, whatever order its fields are in
export const plain = (v) => JSON.stringify(v, (_, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, x[k]])) : x));
const without = (v, keys) => Object.fromEntries(Object.entries(v).filter(([k, x]) => !keys.includes(k) && x !== undefined));
const outgoing = (store, v) => (store === "settings" ? without(v, PHONE_ONLY) : store === "items" ? without(v, ["qty", "photo", "photoCredit"]) : without(v, []));
const units = (n) => Math.round((Number(n) || 0) * 1e6) / 1e6;
// the database checks the same things; a record it would refuse stays on the phone and doesn't hold up the others
const sendable = (store, v, has) => v.id != null && String(v.id).length <= 40 && (store !== "sales" || (v.price >= 0 && has("customers", v.customerId)))
  && (store !== "payments" || (v.amount > 0 && has("sales", v.saleId)));

export function makeSync(db, server) {
  let state = { on: false, busy: false, needsSignIn: false, waiting: 0, stuck: 0, last: null, error: null }, tell = () => {};
  const set = (patch) => { state = { ...state, ...patch }; tell(state); };
  const account = () => db.get("online", "account");

  // ---------- what is different here from the online copy ----------
  async function differences(t) {
    const seen = new Map((await t.all("copied")).map((c) => [c.id, c])), here = {}, out = [], rows = {};
    let stuck = 0;
    for (const s of ORDER) here[s] = new Map((await t.all(s)).map((v) => [String(v.id), v]));
    const has = (s, id) => here[s].has(String(id)) || seen.has(`${s}/${id}`);
    for (const s of ORDER) {
      let sending = 0;
      for (const [id, v] of here[s]) {
        const key = `${s}/${id}`, was = seen.get(key);
        if (s === "history") { if (!was) { out.push({ changes: [{ store: s, id, data: outgoing(s, v) }], after: { id: key, v: 1 } }); sending++; } continue; }
        const data = outgoing(s, v), now = plain(data);
        if (!db.readable(s, v) || !sendable(s, v, has) || was?.refused === now) { stuck++; continue; }
        const changes = [], qty = s === "items" ? units(v.qty) : undefined, moved = s === "items" ? units(qty - (was?.qty || 0)) : 0;
        if (!was || was.gone || was.heal || was.v !== now) changes.push({ store: s, id, data });
        // sold more than there was, on two phones at once: bring the online count back to 0. Every phone sends this under the same name, so it counts once.
        if (was?.below) changes.push(move(`z${was.below.seq}-${id}`.slice(0, 40), id, was.below.by));
        if (moved) changes.push(move(db.uid(), id, moved));
        if (changes.length) { out.push({ changes, after: { id: key, v: now, qty } }); sending++; }
      }
      if (s !== "history" && s !== "settings") for (const [key, was] of seen) if (key.startsWith(s + "/") && was.v !== undefined && (!was.gone || was.heal) && !here[s].has(key.slice(s.length + 1))) {
        const { heal, ...rest } = was;
        out.push({ changes: [{ store: s, id: key.slice(s.length + 1), deleted: true }], after: { ...rest, gone: true } }); sending++;
      }
      if (s === "items") for (const [key, was] of seen) if (was.heal && was.move && !was.refused) { out.push({ changes: [{ store: "stock_moves", id: was.move.id, data: was.move }], after: { id: key, move: was.move } }); sending++; }
      rows[s] = { here: here[s].size, waiting: sending };
    }
    return { out, stuck, rows };
  }
  const move = (id, itemId, change) => ({ store: "stock_moves", id, data: { id, itemId, change, at: new Date().toISOString() } });

  // ---------- sending ----------
  // The list is written down before it leaves. If the reply is lost, the very same list goes again, and the database ignores repeats.
  async function send(shop) {
    let sent = 0;
    for (;;) {
      const box = await db.together(ALL, "readwrite", async (t) => {
        const left = await t.get("online", "sending");
        if (left) return left;
        const { out } = await differences(t);
        if (!out.length) return null;
        const next = { id: "sending", shop, list: out.slice(0, AT_ONCE) };
        t.put("online", next);
        return next;
      });
      if (!box) return sent;
      const refused = await deliver(shop, box.list);
      await db.together(["copied", "online"], "readwrite", async (t) => {
        for (const u of box.list) {
          if (!refused.has(u)) sentOff(t, u);
          else if (u.after.move) t.put("copied", { ...u.after, heal: true, refused: true });
          else t.put("copied", { ...((await t.get("copied", u.after.id)) || { id: u.after.id, gone: true }), refused: u.after.v });
        }
        t.del("online", "sending");
      });
      sent += box.list.length - refused.size;
      await count();
    }
  }
  const sentOff = (t, u) => { t.put("copied", u.after); for (const c of u.changes) if (c.store === "stock_moves") t.put("copied", { id: `stock_moves/${c.id}`, move: c.data }); };
  // If the database refuses a list because of one bad record, find that record and send the rest
  async function deliver(shop, list) {
    try { await server.rpc("push", { shop, copy: await copy(), changes: list.flatMap((u) => u.changes) }); return new Set(); }
    catch (e) {
      if (!e.badRecord) throw e;
      if (list.length === 1) return new Set(list);
      const half = Math.ceil(list.length / 2);
      return new Set([...(await deliver(shop, list.slice(0, half))), ...(await deliver(shop, list.slice(half)))]);
    }
  }

  // ---------- fetching ----------
  const copy = async () => (await account())?.copy || null; // which online copy this phone knows. It changes when an older one was put back
  async function fetchNews(shop, since, onRows, which) {
    const rows = []; which ??= await copy();
    for (;;) { // everything is collected first and saved in one step, so a sale never appears without its customer
      const page = await server.rpc("pull", { shop, copy: which, since, most: 500 });
      rows.push(...page); onRows?.(rows.length);
      if (page.length) since = page[page.length - 1].seq;
      if (page.length < 500) return { rows, since };
    }
  }
  const shelfOf = (r, late) => Math.max(0, units(units(r.qty) + (late.get(r.id) || 0)));
  async function keep(rows, since) {
    return db.together(ALL, "readwrite", async (t) => {
      const news = await take(t, rows), a = await t.get("online", "account");
      if (a) t.put("online", { ...a, since, moves: true });
      return news;
    });
  }
  async function take(t, rows, decided = new Set()) {
    let news = 0; const late = new Map(); // stock changes the online count doesn't have yet
    for (const r of rows) if (r.store === "stock_moves") t.put("copied", { id: `stock_moves/${r.id}`, move: r.data });
    const arrived = new Set(rows.filter((r) => r.store === "stock_moves").map((r) => r.id));
    if (rows.some((r) => r.store === "items")) for (const { heal, move } of await t.all("copied")) if (heal && move && !arrived.has(move.id)) late.set(move.itemId, units((late.get(move.itemId) || 0) + move.change));
    for (const r of rows) {
      const s = r.store, key = `${s}/${r.id}`;
      if (!ORDER.includes(s)) continue; // stock changes are already added up in the item's count
      const was = await t.get("copied", key), mine = await t.get(s, r.id);
      if (s === "history") { if (!was) { if (!mine && db.readable(s, r.data)) t.put(s, r.data); t.put("copied", { id: key, v: 1 }); } continue; }
      const now = r.deleted ? null : plain(r.data);
      // changed here since the last time: this phone's version stays, and goes up next. First time here: the online copy wins.
      const edited = !!was && !was.gone && was.v !== undefined ? (mine ? plain(outgoing(s, mine)) !== was.v : true) : !!was && !!mine;
      if (decided.has(key)) { // this phone knows better: only the count is taken
        if (s === "items" && mine) t.put(s, { ...mine, qty: Math.max(0, units(shelfOf(r, late) + units(mine.qty) - (was.gone ? 0 : was.qty || 0))) });
        t.put("copied", { ...was, ...(s === "items" ? { qty: shelfOf(r, late) } : {}) }); continue;
      }
      const count = s === "items" ? units(units(r.qty) + (late.get(r.id) || 0)) : undefined, shelf = s === "items" ? Math.max(0, count) : undefined;
      const seen = { id: key, v: now ?? was?.v ?? "", qty: shelf, ...(r.deleted ? { gone: true } : {}), ...(count < 0 ? { below: { by: -count, seq: r.seq } } : {}) };
      const qty = s === "items" ? Math.max(0, units(shelf + (mine && was ? units(mine.qty) - (was.qty || 0) : 0))) : undefined;
      if (r.deleted) { if (mine && !edited) { t.del(s, r.id); news++; } }
      else if (!db.readable(s, s === "items" ? { ...r.data, qty } : r.data)) continue;
      else if (!edited) {
        const next = s === "items" ? { ...r.data, qty, photo: mine?.photo ?? null, photoCredit: mine?.photoCredit ?? null } : s === "settings" ? { ...(mine || {}), ...r.data } : r.data;
        if (!mine || plain(next) !== plain({ ...(s === "items" ? { photo: null, photoCredit: null } : {}), ...mine })) { t.put(s, next); news++; }
      } else if (mine && s === "items" && qty !== mine.qty) { t.put(s, { ...mine, qty }); news++; }
      t.put("copied", seen);
    }
    return news;
  }

  // ---------- an older copy was put back online ----------
  // Nothing on this phone may be lost. The whole book is fetched and compared once: what is missing online goes up again, and
  // for records that differ, the phone that had seen the newest change decides (claim_copy in the database says which that is).
  async function recover(onRows) {
    const a = await db.together(["online"], "readwrite", async (t) => { const x = await t.get("online", "account"), y = { ...x, phone: x.phone || db.uid() }; t.put("online", y); return y; });
    const told = await server.rpc("claim_copy", { shop: a.shop, since: a.since || 0, restore: a.restore || null, upto: a.upto || 0, phone: a.phone });
    const { rows, since } = await fetchNews(a.shop, 0, onRows, told.copy);
    return db.together(ALL, "readwrite", async (t) => {
      // a list whose answer never came counts as sent: whatever didn't arrive is found missing just below
      const box = await t.get("online", "sending"), there = new Map(rows.map((r) => [`${r.store}/${r.id}`, r])), decided = new Set();
      for (const u of box?.list || []) sentOff(t, u);
      t.del("online", "sending");
      for (const { heal, below, refused, ...was } of await t.all("copied")) {
        const r = there.get(was.id), s = was.id.slice(0, was.id.indexOf("/"));
        if (r && (was.move || s === "history")) t.put("copied", was);
        else if (was.move) { const i = `items/${was.move.itemId}`; there.has(i) || (await t.get("items", was.move.itemId)) ? t.put("copied", { ...was, heal: true }) : t.del("copied", was.id); }
        else if (!r) s === "history" || was.gone ? t.del("copied", was.id) : t.put("copied", { ...was, heal: true });
        else {
          const mine = told.newest && was.v !== undefined && (was.gone ? !r.deleted : r.deleted || plain(r.data) !== was.v);
          t.put("copied", { ...was, ...(mine ? { heal: true } : {}) }); if (mine) decided.add(was.id);
        }
      }
      const news = await take(t, rows, decided);
      t.put("online", { ...(await t.get("online", "account")), copy: told.copy, restore: told.restore, upto: told.upto, since, moves: true });
      return news;
    });
  }

  // ---------- one round: finish what was being sent, fetch, send, fetch what that changed ----------
  let going = null, again = false, news = () => {};
  async function round(o) {
    for (let healed = 0, tries = 0; ; tries++) {
      try { return healed + (await once(o)); }
      catch (e) { if (!e.restored || tries > 2) throw e; healed += await recover(o?.onRows); }
    }
  }
  async function once({ onRows, retry } = {}) {
    let a = await account(), got = 0;
    if (!a?.shop || !a.signedIn) return 0;
    if (retry) await db.together(["copied"], "readwrite", async (t) => { for (const c of await t.all("copied")) if (c.refused) { const { refused, ...rest } = c; t.put("copied", rest); } });
    const left = await db.get("online", "sending");
    if (left) await send(a.shop);
    const get = async () => { const x = await account(), n = await fetchNews(a.shop, x.moves ? x.since || 0 : 0, onRows); if (n.rows.length) got += await keep(n.rows, n.since); };
    await get();
    if (await send(a.shop)) await get();
    await db.together(["online"], "readwrite", async (t) => { const x = await t.get("online", "account"); if (x) t.put("online", { ...x, last: Date.now() }); });
    return got;
  }
  // only one round at a time, also when Akontaa is open in two tabs
  const alone = (job) => (globalThis.navigator?.locks ? navigator.locks.request("akonta-sync", job) : job());
  async function count() {
    const a = await account(), { out, stuck, rows } = await db.together(ALL, "readonly", differences);
    const sending = await db.get("online", "sending");
    set({ on: !!(a?.shop && a.signedIn), needsSignIn: !!a?.expired, waiting: Math.max(out.length, sending?.list.length || 0), stuck, rows, last: a?.last || null, shopName: a?.shopName, email: a?.email });
    return state;
  }
  function now(opts) {
    if (going) { again = true; return going; }
    again = false;
    going = (async () => {
      try {
        if (!(await count()).on) return { ok: false, news: 0 };
        clearTimeout(timer); // this round takes whatever a waiting one would have
        set({ busy: true, error: null });
        const n = await alone(() => round(opts)); await count(); fails = 0; holdUntil = 0; return { ok: true, news: n };
      }
      catch (e) {
        if (e.signedOut) await db.together(["online"], "readwrite", async (t) => { const a = await t.get("online", "account"); if (a) t.put("online", { ...a, signedIn: false, expired: true }); });
        await count(); set({ error: e.signedOut ? "signin" : e.full ? "full" : e.busy ? "busy" : e.offline ? "offline" : "trouble" });
        if (!e.signedOut) { fails++; holdUntil = Date.now() + spread(Math.min(LONGEST, 15000 * 2 ** (fails - 1))); soon(0); }
        return { ok: false, news: 0, error: e };
      } finally { set({ busy: false }); going = null; }
    })().finally(() => { if (again && state.on && !state.error) soon(); });
    return going;
  }

  // ---------- when to sync by itself ----------
  // Thousands of phones share one database, so a phone that got no answer doesn't keep knocking. It waits about 15 seconds,
  // then 30, then 60, up to 5 minutes ("backoff"). Each wait is partly luck ("jitter"): phones that failed together don't come back together.
  // Only the owner's own tap on "Sync now" goes straight through.
  let timer = null, fails = 0, holdUntil = 0;
  const spread = (ms) => ms / 2 + Math.random() * (ms / 2), held = () => Date.now() < holdUntil;
  // shortly after the last change, but never before the wait is over
  function soon(ms = 1500) {
    clearTimeout(timer);
    timer = setTimeout(async () => { const r = await now(); if (r.news) news(r.news); }, Math.max(ms, holdUntil - Date.now()));
  }
  // the regular look for news, once a minute
  const check = async () => { if (going || held()) return; const r = await now(); if (r.news) news(r.news); };
  // The owner opened Akontaa again. No internet a moment ago says nothing about now, so look again, unless the database itself asked for time.
  const opened = async () => { if (state.error === "offline") holdUntil = 0; return check(); };
  // The internet is back, perhaps for a whole town at once: each phone picks its own moment in the next half minute.
  // Going on and off again never pushes that moment further away.
  function back() {
    const mine = Date.now() + Math.random() * BACK_WITHIN;
    if (!held() || (state.error === "offline" && mine < holdUntil)) holdUntil = mine;
    if (state.error === "offline") fails = 0;
    soon(0);
  }

  // ---------- joining and leaving ----------
  // Which shop's book is on this phone from before, if it isn't this one
  const otherShop = async (shop) => { const a = await account(); return a?.shop && a.shop !== shop ? a.shopName || "another shop" : null; };
  async function join(shop, shopName, who = {}) {
    clearTimeout(timer); await going; clearTimeout(timer); fails = 0; holdUntil = 0;
    await db.together(ALL, "readwrite", async (t) => {
      const a = await t.get("online", "account");
      if (a?.shop && a.shop !== shop) { // the owner was asked first: this phone changes books
        for (const s of ORDER) for (const v of await t.all(s)) s === "settings" ? t.put(s, { id: "shop", ...Object.fromEntries(PHONE_ONLY.filter((k) => k in v).map((k) => [k, v[k]])) }) : t.del(s, v.id);
        for (const c of await t.all("copied")) t.del("copied", c.id);
        t.del("online", "sending");
      }
      t.put("online", { id: "account", ...(a?.shop === shop ? { since: a.since, last: a.last, moves: a.moves, copy: a.copy, restore: a.restore, upto: a.upto, phone: a.phone } : {}), shop, shopName, ...who, signedIn: true });
    });
    return count();
  }
  // Signing out keeps the book on this phone, and remembers what was copied, so signing in again carries on from there
  async function leave({ forget = false, wipe = false } = {}) {
    clearTimeout(timer); await going; clearTimeout(timer); fails = 0; holdUntil = 0;
    await db.together(ALL, "readwrite", async (t) => {
      const a = await t.get("online", "account");
      if (wipe) for (const s of ORDER) for (const v of await t.all(s)) t.del(s, v.id); // the owner deleted the account
      if (!forget) { if (a) t.put("online", { ...a, signedIn: false, expired: false }); return; }
      t.del("online", "account"); t.del("online", "sending");
      for (const c of await t.all("copied")) t.del("copied", c.id);
    });
    return count();
  }
  return { now, soon, check, opened, back, count, join, leave, otherShop, state: () => state, onState: (fn) => { tell = fn; }, onNews: (fn) => { news = fn; } };
}
