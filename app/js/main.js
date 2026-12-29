// Akontaa app: a tiny hash router and one function per screen. Plain JS, no framework (decision 4).
import { cover, edge, yarnClass } from "./cloth.js";
import { loom, shopLoom, saleLoom, customerShare, share, folds, weeksLoom, weaveAll } from "./loom.js";
import { working, LOOM, SOON } from "./wait.js";
import * as db from "./db.js";
import * as lock from "./lock.js";
import { CONTACT, privacyText, termsText } from "./legal.js";
import { instalmentPlan, lowestSafePrice, profitCheck, roundMoney } from "./maths.js";
import { overview, customerState, saleState, todayISO, addDays, daysBetween, waNumber, parseAmount as num } from "./ledger.js";
import { suggestTone } from "./rules.js";
import * as E from "./engines.js";
import { weeklySales, payerRecords, baskets, planPayments, moneyRecovered, RECOVER_DAYS, findItems, soldLately, unitsOf } from "./insights.js";
import * as online from "./online.js";
import { named } from "./place.js";
import { makeSync } from "./sync.js";
import { accountScreens } from "./account.js";

const $ = (s, el = document) => el.querySelector(s);
const view = $("#view");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const figures = {}; // making one of these is slow, and a long list writes hundreds of amounts
const money = (x, dp = 0) => (figures[dp] ||= new Intl.NumberFormat("en-GB", { minimumFractionDigits: dp, maximumFractionDigits: dp === 0 ? 0 : 2 })).format(Number(x));
const ghs = (x) => "GH₵" + money(x, Number.isInteger(roundMoney(x)) ? 0 : 2);
const cash = (x) => money(x, Number.isInteger(roundMoney(x)) ? 0 : 2); // for the big figures: pesewas only when there are some
const daysLate = (n) => `${n} day${n === 1 ? "" : "s"} late`;
const ico = (n) => `<svg class="ico"><use href="#i-${n}"/></svg>`;
const initials = (n) => String(n || "?").trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
const nice = (iso) => new Date(iso + "T12:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" });
// Every customer and item has a cover: their own cloth, woven from the name (see cloth.js)
const grad = (name) => { const c = cover(name, true); return `${c.bg};color:${c.ink}`; };
const cloth = (name) => `<div class="cloth" style="background:${edge(name)}" aria-hidden="true"></div>`;
const artTile = (name, cls = "") => { const w = cover(name, cls === "sm"); return `<span class="art ${cls}" style="background:${w.bg};--artInk:${w.ink}" aria-hidden="true"><i>${esc(initials(name))}</i></span>`; };
const statusWord = (c) => c.status === "late" ? `<span class="late">${daysLate(c.daysLate)}</span>` : c.status === "due" ? `<span class="dueC">Due ${nice(c.worst.next.due)}</span>` : c.status === "paid" ? `<span class="okC">Paid up</span>` : `<span class="okC">On track</span>`;

// a customer's cloth, woven as far as they have paid
const custTile = (c, cls = "") => loom(c.customer.name, { paid: customerShare(c), late: c.status === "late", label: esc(initials(c.customer.name)), key: `${cls || "g"}:${c.customer.id}`, cls, esc });

// A payment weaves more of the cloth. When the last one comes in, the cloth is finished: it unrolls down the screen with the gold cedi coin.
// It never holds anyone up: the page underneath is ready, taps go through to it, and the first tap clears it.
function paidInFull(name) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  document.querySelector(".paidfull")?.remove();
  const c = document.createElement("div"); c.className = `paidfull ${yarnClass(name)}`; c.setAttribute("aria-hidden", "true");
  c.innerHTML = `<i></i><p>${[..."PAID"].map((l, k) => `<b style="--k:${k}">${l}</b>`).join("")}<img src="coin.svg" alt="" width="60" height="60"></p>`;
  const gone = () => { c.remove(); removeEventListener("pointerdown", gone); };
  document.body.append(c); setTimeout(gone, 2000); addEventListener("pointerdown", gone);
}

function toast(msg, action, onAction, ms = 2600) {
  document.querySelector(".toast")?.remove();
  const t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); t.textContent = msg;
  if (action) {
    const b = document.createElement("button"); b.type = "button"; b.textContent = action;
    b.addEventListener("click", once(async () => { t.remove(); await onAction(); return true; }));
    t.append(" ", b); ms = Math.max(ms, 9000);
  }
  // an open box covers the page, so a message has to go inside it to be seen
  (sheet.open ? sheet : document.body).append(t); setTimeout(() => t.remove(), ms);
}
// Saving didn't work: say so plainly. The change was not made, so trying again is safe.
function failed(e) {
  console.error(e);
  toast(/Quota/.test(e?.name) ? "Couldn't save: this phone is out of space. Free some, then try again." : "Couldn't save that. Nothing was changed. Try again.", null, null, 7000);
}
// For buttons that save: a second tap while the first is still saving does nothing, and a failure is shown.
// If the job returns true it's finished, and further taps are ignored too.
const once = (job) => {
  let busy = false;
  return async (e) => {
    e?.preventDefault?.();
    if (busy) return;
    busy = true;
    // the button that was tapped shows it, if the job takes long enough to notice
    const rest = working(e?.submitter || (e?.type === "submit" ? e.target.querySelector("[type=submit]") : e?.currentTarget));
    let done = false;
    try { done = (await job(e)) === true; } catch (err) { failed(err); } finally { rest(); }
    if (!done) busy = false;
  };
};

// ---------- a guided tour for a new shop attendant ----------
const TOUR = [
  { t: "Welcome to Akontaa", b: "This is the shop's debt book. You'll use it to record sales on credit, take payments, remind customers and keep the stock right. This tour takes about a minute." },
  { sel: '.tabbar [data-tab="home"]', t: "Home", b: "Start here every day. It shows how much customers owe and who to chase first. Each customer is a strip of cloth, woven as far as they have paid, with bare threads for what they still owe. Below are quick buttons for a payment, a reminder or a price check." },
  { sel: '.tabbar [data-tab="sale"]', t: "New sale", b: "When a customer takes something on credit, record it here: the customer, the item, the price, then how many payments. If the price is too low, Akontaa warns you before you save. Don't go below it without asking the owner." },
  { sel: "#qaPay", alt: '.tabbar [data-tab="home"]', t: "Taking a payment", b: "When a customer pays, tap Payment (or Paid next to their name), enter the amount and save. Do it straight away, while the money is still in your hand." },
  { sel: "#qaRemind", alt: '.tabbar [data-tab="home"]', t: "Reminders", b: "Remind opens today's list of who is late. Tap Send and WhatsApp opens with the message already written in the customer's language. Or tap Send a voice note to open their chat and speak." },
  { sel: '.tabbar [data-tab="customers"]', t: "Customers", b: "Everyone who owes, most urgent first. Open a customer to see every payment, change their phone number under Details, or check whether to give them more credit." },
  { sel: '.tabbar [data-tab="stock"]', t: "Stock", b: "Every item in the shop, with its photo, cost and price. Each sale takes one off. When new goods arrive, open the item and fill in “Just received”." },
  { sel: '.tabbar [data-tab="insights"]', t: "Insights", b: "Helpers for the owner: likely sales, the best price, when to reorder. You don't need these for daily work." },
  { sel: '.tabbar [data-tab="settings"]', t: "Settings", b: "The owner's prices, credit limit and backups live here. Ask the owner before changing anything in Settings, and never tap “Delete everything”." },
  { t: "Your day with Akontaa", list: ["Morning: open Home and send today's reminders.", "All day: record every credit sale and every payment the moment it happens.", "Evening: check “Chase first” matches what really happened.", "When Home asks, save a backup."], b: "You can take this tour again any time from Settings." },
];
let tourAt = -1;
async function startTour() {
  if (location.hash !== "#/" && location.hash !== "") { location.hash = "#/"; await new Promise((r) => setTimeout(r, 350)); }
  sheet.open && sheet.close();
  tourAt = 0; drawTour();
}
async function endTour() {
  tourAt = -1; document.querySelector(".tour")?.remove(); removeEventListener("resize", drawTour);
  const s = await db.settings(); if (!s.toured) await db.patchSettings({ toured: true });
}
function drawTour() {
  if (tourAt < 0) return;
  const st = TOUR[tourAt], last = tourAt === TOUR.length - 1;
  const el = (st.sel && document.querySelector(st.sel)) || (st.alt && document.querySelector(st.alt)) || null;
  let box = document.querySelector(".tour");
  if (!box) { box = document.createElement("div"); box.className = "tour"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-labelledby", "tourTitle"); document.body.append(box); addEventListener("resize", drawTour); }
  const r = el?.getBoundingClientRect(), pad = 6;
  const ring = r ? `<div class="ring" style="left:${r.left - pad}px;top:${r.top - pad}px;width:${r.width + pad * 2}px;height:${r.height + pad * 2}px"></div>` : `<div class="ring none"></div>`;
  const where = !r ? "mid" : r.top + r.height / 2 > innerHeight / 2 ? "above" : "below";
  const pos = !r ? "" : where === "above" ? `bottom:${Math.max(12, innerHeight - r.top + 16)}px` : `top:${r.bottom + 16}px`;
  box.innerHTML = `${ring}<div class="tourcard ${where}" style="${pos}">
      <small class="eyebrow">${tourAt + 1} of ${TOUR.length}</small>
      <h2 id="tourTitle">${esc(st.t)}</h2>
      ${st.list ? `<ol class="tourlist">${st.list.map((x) => `<li>${esc(x)}</li>`).join("")}</ol>` : ""}
      <p>${esc(st.b)}</p>
      <div class="tourbtns"><button type="button" class="linkbtn" id="tourSkip">${last ? "" : "Skip tour"}</button>
        <span>${tourAt ? `<button type="button" class="pillbtn sm" id="tourBack">Back</button>` : ""}<button type="button" class="pillbtn sm pri" id="tourNext">${last ? "Start using Akontaa" : "Next"}</button></span></div>
    </div>`;
  box.querySelector("#tourNext").onclick = () => { if (last) endTour(); else { tourAt++; drawTour(); } };
  box.querySelector("#tourBack")?.addEventListener("click", () => { tourAt--; drawTour(); });
  box.querySelector("#tourSkip").onclick = () => { if (!last) endTour(); };
  box.onkeydown = (e) => { if (e.key === "Escape") endTour(); };
  box.querySelector("#tourNext").focus();
}

// ---------- PIN lock ----------
// The PIN itself is never stored: only a salted PBKDF2 hash, so reading the phone's storage doesn't reveal it.
// It keeps casual hands out of the book; it doesn't encrypt the records.
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
async function hashPin(pin, saltHex) {
  const salt = saltHex ? Uint8Array.from(saltHex.match(/../g).map((h) => parseInt(h, 16))) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: 150000 }, key, 256);
  return { salt: hex(salt), hash: hex(bits) };
}
const pinMatches = async (pin, saved) => saved && (await hashPin(pin, saved.salt)).hash === saved.hash;
// a number pad over the whole screen; resolves with the 4 digits, or null if cancelled
function pinPad({ title, sub = "", cancel = true, check = null }) {
  return new Promise((resolve) => {
    const box = document.createElement("dialog"); box.className = "pinpad"; box.setAttribute("aria-label", title);
    box.innerHTML = `<div class="pinin"><img src="coin.svg" alt="" width="54" height="54"><h2>${esc(title)}</h2><p class="pinsub">${esc(sub)}</p>
      <div class="dots" aria-live="polite">${"<i></i>".repeat(4)}</div><p class="pinerr" role="alert"></p>
      <div class="keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button type="button" data-k="${n}">${n}</button>`).join("")}
        <button type="button" class="ghostk" data-k="x">${cancel ? "Cancel" : ""}</button><button type="button" data-k="0">0</button><button type="button" class="ghostk" data-k="b" aria-label="Delete">⌫</button></div></div>`;
    // a dialog of its own, on top of whatever is open, so a half-typed payment is still there after the PIN
    document.body.append(box); box.showModal();
    let pin = "", busy = false, over = false;
    box.addEventListener("cancel", (e) => { e.preventDefault(); if (cancel) done(null); });
    box.addEventListener("close", () => { if (!over) box.showModal(); }); // the phone's Back button must not get past the lock
    const dots = () => box.querySelectorAll(".dots i").forEach((d, i) => d.classList.toggle("on", i < pin.length));
    const done = (v) => { if (over) return; over = true; box.close(); box.remove(); removeEventListener("keydown", onKey); resolve(v); };
    const press = async (k) => {
      if (busy) return;
      if (k === "x") { if (cancel) done(null); return; }
      if (k === "b") { pin = pin.slice(0, -1); dots(); return; }
      if (pin.length >= 4) return;
      pin += k; dots(); box.querySelector(".pinerr").textContent = "";
      if (pin.length < 4) return;
      if (!check) return done(pin);
      busy = true; const rest = working(box.querySelector(".dots")), msg = await check(pin).finally(rest); busy = false;
      if (msg === true) return done(pin);
      box.querySelector(".pinerr").textContent = msg; box.querySelector(".dots").classList.add("shake");
      setTimeout(() => { box.querySelector(".dots")?.classList.remove("shake"); pin = ""; dots(); }, 450);
    };
    const onKey = (e) => { if (/^\d$/.test(e.key)) press(e.key); else if (e.key === "Backspace") press("b"); };
    addEventListener("keydown", onKey);
    box.querySelectorAll("[data-k]").forEach((b) => b.addEventListener("click", () => press(b.dataset.k)));
  });
}
// Wrong tries are counted on the phone, so closing and opening the app doesn't give a guesser a fresh start.
// Every 5 wrong tries the wait gets longer: 30 seconds, 2 minutes, then 15 minutes. The right PIN clears the count.
const WAITS = [30, 120, 900];
const guesses = () => { try { const g = JSON.parse(localStorage.getItem(named("akonta-guesses"))); if (g?.fails > 0) return { fails: g.fails, until: Math.min(Number(g.until) || 0, Date.now() + 900000) }; } catch {} return { fails: 0, until: 0 }; };
const inWords = (sec) => sec < 60 ? `${sec} second${sec === 1 ? "" : "s"}` : `${Math.ceil(sec / 60)} minute${sec > 60 ? "s" : ""}`;
async function checkPin(pin) {
  const g = guesses(), left = Math.ceil((g.until - Date.now()) / 1000);
  if (left > 0) return `Too many tries. Wait ${inWords(left)}.`;
  if (await pinMatches(pin, (await db.settings()).pin)) { try { localStorage.removeItem(named("akonta-guesses")); } catch {} return true; }
  const fails = g.fails + 1, wait = fails % 5 ? 0 : WAITS[Math.min(fails / 5, WAITS.length) - 1];
  try { localStorage.setItem(named("akonta-guesses"), JSON.stringify({ fails, until: wait ? Date.now() + wait * 1000 : 0 })); } catch {}
  if (wait) return `Too many tries. Wait ${inWords(wait)}.`;
  const n = 5 - fails % 5; return `Wrong PIN. ${n} ${n === 1 ? "try" : "tries"} left before a short wait.`;
}
let locked = false, hiddenAt = 0;
// Refreshing the page is not leaving the app. While the book is open, this tab notes when it was last looked at, and a refresh soon after opens without the PIN.
// The note lives in sessionStorage, so closing Akontaa throws it away, and locking does too: refreshing the PIN screen brings the PIN screen back.
const SEEN = named("akonta-seen"), REFRESH = 30000; // how long a refresh may take, even when the lock is set to "straight away"
let bookOpen = false; // nothing is noted until this visit has passed the lock
const noteSeen = (inUse) => { if (bookOpen) try { sessionStorage.setItem(SEEN, JSON.stringify({ at: hiddenAt || Date.now(), inUse })); } catch {} };
const dropSeen = () => { bookOpen = false; try { sessionStorage.removeItem(SEEN); } catch {} };
function justRefreshed(s) {
  try {
    const { at, inUse } = JSON.parse(sessionStorage.getItem(SEEN)), gap = Date.now() - at, reload = performance.getEntriesByType("navigation")[0]?.type === "reload";
    return gap >= 0 && gap < Math.max((s.lockAfter ?? 60) * 1000, inUse && reload ? REFRESH : 0);
  } catch { return false; }
}
let closing = false;
addEventListener("pagehide", () => { online.stillHere(); if (!document.hidden) { closing = true; noteSeen(true); } }); // on a refresh the page is still showing at this moment
addEventListener("pageshow", () => { closing = false; });
async function lockNow() {
  if (locked) return;
  locked = true; dropSeen();
  const s = await db.settings(); if (!s.pin) { locked = false; bookOpen = true; return; }
  const boxOpen = sheet.open, place = location.hash;
  await pinPad({ title: s.shopName || "Akontaa", sub: "Enter your PIN", cancel: false, check: checkPin });
  locked = false; bookOpen = true; hiddenAt = document.hidden ? Date.now() : 0;
  // Back pressed on the lock screen can also close the box behind it: open it again, as it was
  if (boxOpen && !sheet.open && location.hash === place) sheet.showModal();
  if (shownDay && shownDay !== todayISO() && quiet()) render(); // locked overnight: who is late has changed
}
async function setPinFlow() {
  const first = await pinPad({ title: "Choose a 4-digit PIN", sub: "Don't use your birthday or 1234." }); if (!first) return false;
  if (/^(\d)\1{3}$/.test(first) || ["1234", "4321", "0123"].includes(first)) { toast("That PIN is too easy to guess. Try another."); return setPinFlow(); }
  const again = await pinPad({ title: "Enter it again", check: async (p) => (p === first ? true : "That didn't match. Try again.") }); if (!again) return false;
  await db.patchSettings({ pin: await hashPin(first) }); db.logChange("PIN lock turned on", "The app now asks for a PIN");
  return true;
}
const askCurrent = (title) => pinPad({ title, sub: "Enter your current PIN", check: checkPin });
document.addEventListener("visibilitychange", async () => {
  if (document.hidden) { hiddenAt ||= Date.now(); if (!closing) noteSeen(false); if (shownDay) keepPlace(); return; }
  const s = await db.settings();
  if (s.pin && hiddenAt && Date.now() - hiddenAt >= (s.lockAfter ?? 60) * 1000) lockNow();
  else hiddenAt = document.hidden ? Date.now() : 0; // back in time
  if (shownDay && shownDay !== todayISO() && quiet()) render(); // left open overnight: who is late has changed
});

// ---------- keeping records safe ----------
const BACKUP_EVERY = 7; // days
// ask the phone not to clear Akontaa's storage when space runs low (Chrome on Android usually says yes for installed apps)
async function protectStorage() {
  try { if (navigator.storage?.persisted && !(await navigator.storage.persisted())) await navigator.storage.persist(); } catch {}
}
const storageProtected = async () => { try { return !!(await navigator.storage?.persisted?.()); } catch { return false; } };
// days since the last backup, or null if there has never been one
const daysSinceBackup = (s, today) => (s.lastBackup ? daysBetween(s.lastBackup.slice(0, 10), today) : null);
function backupDue(data) {
  if (!data.customers.some((c) => !c.sample) && !data.items.some((x) => !x.sample)) return false; // nothing real to lose yet
  const s = data.settings;
  if (s.backupSnooze && s.backupSnooze >= data.today) return false;
  const d = daysSinceBackup(s, data.today);
  return d == null || d >= BACKUP_EVERY;
}
// one file with every record; on a phone it opens the share menu (WhatsApp it to yourself), elsewhere it downloads
async function saveBackup() {
  if (!(await db.settings()).backupLock && !(await db.settings()).backupOpen && !(await tieSheet())) return false; // the first time, offer a password
  const before = await db.settings(), stamp = new Date().toISOString();
  await db.patchSettings({ lastBackup: stamp, backupSnooze: null }); // so the file itself knows when it was made
  const data = await db.exportAll(), text = before.backupLock ? JSON.stringify(await lock.lockFile(data, before.backupLock)) : JSON.stringify(data, null, 1), name = `akontaa-backup-${todayISO()}.json`;
  const file = new File([text], name, { type: "application/json" });
  let shared = false;
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: "Akontaa backup" }); shared = true; }
    catch (e) { if (e.name === "AbortError") { await db.patchSettings({ lastBackup: before.lastBackup, backupSnooze: before.backupSnooze ?? null }); return false; } }
  }
  if (!shared) {
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(file), download: name });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  return true;
}
// The backup password. The backup is drawn as the shop's own account book: bound in its woven cloth, and tied shut with
// a gold band and the cedi coin once the password is good.
const book = (s, tied) => `<div class="tbook" data-tied="${tied}" aria-hidden="true"><span class="tcloth" style="background:${cover(s.shopName || "Akontaa").bg}"></span><span class="tlabel"><b>${esc(s.shopName || "Akontaa")}</b><i></i><i></i></span><span class="tband"></span><img class="tcoin" src="coin.svg" alt=""></div>`;
const passLine = (name, label, auto) => `<label class="tline-in"><span>${label}</span><input name="${name}" type="password" autocomplete="${auto}" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="100"></label>`;
const showWords = (el, f) => $("#tShow", el).addEventListener("click", (e) => { const on = e.target.getAttribute("aria-pressed") !== "true"; e.target.setAttribute("aria-pressed", on); e.target.textContent = on ? "Hide" : "Show"; f.querySelectorAll("input").forEach((i) => { i.type = on ? "text" : "password"; }); });
// opens a sheet and waits for an answer; closing it any other way answers null
const askSheet = (html, mount) => new Promise((resolve) => {
  const done = (v) => { sheet.removeEventListener("close", shut); resolve(v); }, shut = () => { if (!locked) done(null); }; // the PIN pad can close this box for a moment
  openSheet(html, (el) => mount(el, done)); sheet.addEventListener("close", shut);
});
// choose a password. Answers true when set, or when the owner chooses to go without
async function tieSheet({ change = false } = {}) {
  const s = await db.settings();
  return askSheet(`<div class="tiehead">${book(s, 0)}<div><h2 id="sheetTitle">${change ? "Tie it with a new password" : "Tie your book shut"}</h2><p>Only someone with the password can open the backup file.</p></div></div>
    <form id="tief" novalidate><div class="tlines">${passLine("pass", "Password", "new-password")}${passLine("again", "Write it again", "new-password")}</div>
      <div class="tfoot"><p id="tieNote" role="status">At least 8 letters or numbers. A few words you'll remember work well.</p><button type="button" class="linkbtn" id="tShow" aria-pressed="false">Show</button></div>
      <p class="twarn"><b>Write it down somewhere safe.</b> If you forget it, nobody can open the file, not even Akontaa.${change ? " Files you saved before still need the old password." : ""}</p>
      <button class="btn pri" type="submit">${change ? "Use this password" : "Tie it and save"}</button>
      ${change ? "" : `<button class="btn ghost" type="button" id="tieSkip">Save without a password</button>`}</form>`, (el, done) => {
    const f = $("#tief", el), bk = $(".tbook", el), note = $("#tieNote", el), names = [s.shopName, s.ownerName];
    const look = () => {
      const p = f.pass.value, w = lock.weakness(p, names), same = !w && f.again.value.trim() === p.trim();
      bk.style.setProperty("--pull", Math.min(p.trim().length / 8, 1)); bk.dataset.tied = same ? 1 : 0;
      note.className = ""; note.textContent = !p ? "At least 8 letters or numbers. A few words you'll remember work well." : w ? `${w}.` : same ? "Tied. This password will open it." : f.again.value ? "The two don't match yet." : "Good. Now write it again.";
      return w ? "pass" : same ? "" : "again";
    };
    f.addEventListener("input", look); showWords(el, f);
    f.addEventListener("submit", once(async () => {
      const wrong = look(); if (wrong) { note.className = "late"; f[wrong].focus(); return; }
      const b = $("[type=submit]", f), was = b.textContent; b.textContent = "Tying…";
      try { await db.patchSettings({ backupLock: await lock.newLock(f.pass.value), backupOpen: false }); } catch (e) { b.textContent = was; failed(e); return; }
      await db.logChange(change ? "Backup password changed" : "Backup password set", "Backup files now need the password");
      done(true); sheet.close(); return true;
    }));
    $("#tieSkip", el)?.addEventListener("click", once(async () => { await db.patchSettings({ backupOpen: true }); done(true); sheet.close(); return true; }));
  });
}
// open a locked file: with this phone's own key if it fits, or by asking for the password. Answers the records, or null
async function untieSheet(file) {
  lock.checkLocked(file);
  const s = await db.settings(), mine = s.backupLock;
  if (mine && mine.salt === file.salt) { const data = await lock.openFile(file, mine); if (data) return data; throw new Error("That backup file is damaged."); }
  return askSheet(`<div class="tiehead">${book(s, 1)}<div><h2 id="sheetTitle">This book is tied shut</h2><p>Saved on ${esc(/^\d{4}-\d{2}-\d{2}/.test(file.exportedAt) ? nice(file.exportedAt.slice(0, 10)) : "an unknown date")}. Write its password to open it.</p></div></div>
    <form id="tief" novalidate><div class="tlines">${passLine("pass", "Password", "current-password")}</div>
      <div class="tfoot"><p id="tieNote" role="status">Nothing on this phone changes yet.</p><button type="button" class="linkbtn" id="tShow" aria-pressed="false">Show</button></div>
      <button class="btn pri" type="submit">Open it</button><button class="btn ghost" type="button" data-close>Cancel</button></form>`, (el, done) => {
    const f = $("#tief", el), note = $("#tieNote", el), b = $("[type=submit]", f); showWords(el, f);
    f.addEventListener("submit", once(async () => {
      if (!f.pass.value.trim()) { f.pass.focus(); return; }
      b.textContent = "Opening…"; note.className = "";
      const key = await lock.lockFor(f.pass.value, file), data = await lock.openFile(file, key);
      if (!data) { b.textContent = "Open it"; note.className = "late"; note.textContent = "That password doesn't open this file."; f.pass.select(); return; }
      $(".tbook", el).dataset.tied = 0; $(".tbook", el).style.setProperty("--pull", 0); await new Promise((r) => setTimeout(r, 380));
      if (!mine) await db.patchSettings({ backupLock: key, backupOpen: false }); // on a new phone, keep using the same password
      done(data); return true;
    }));
  });
}

// read a backup file and show what is inside before anything is replaced
async function restoreSheet(file) {
  let data;
  try {
    const read = JSON.parse(await file.text()), inside = lock.isLocked(read) ? await untieSheet(read) : read;
    if (!inside) return; // closed without the password
    data = db.checkBackup(inside);
  } catch (err) { toast(err instanceof SyntaxError ? "That file isn't an Akontaa backup." : err.message); return; }
  const n = (st) => data[st].filter((v) => db.readable(st, v)).length, bad = db.unreadable(data), when = data.exportedAt ? nice(data.exportedAt.slice(0, 10)) : "an unknown date";
  const now = await db.exportAll();
  const badNote = bad ? `<p class="err">${bad} damaged record${bad === 1 ? "" : "s"} in this file can't be read and will be left out.</p>` : "";
  openSheet(`<h2 id="sheetTitle">Restore this backup?</h2>
    <p class="hint">Saved on ${esc(when)}. It holds:</p>
    <div class="list rows">
      <div class="li"><span class="t"><b>Customers</b></span><span class="a num">${n("customers")}</span></div>
      <div class="li"><span class="t"><b>Sales</b></span><span class="a num">${n("sales")}</span></div>
      <div class="li"><span class="t"><b>Payments</b></span><span class="a num">${n("payments")}</span></div>
      <div class="li"><span class="t"><b>Stock items</b></span><span class="a num">${n("items")}</span></div>
    </div>
    ${badNote}
    <p class="hint">This phone has ${now.customers.length} customers, ${now.sales.length} sales and ${now.items.length} stock items now. Restoring replaces them with the backup. You can undo it straight after.</p>
    <button class="btn pri" type="button" id="doRestore">Replace with this backup</button>
    <button class="btn ghost" type="button" id="noRestore">Cancel</button>`, (el) => {
    $("#noRestore", el).addEventListener("click", () => sheet.close());
    $("#doRestore", el).addEventListener("click", once(async () => {
      await db.importAll(data); await db.repair(); await db.logChange("Backup restored", `File saved ${when}`); sheet.close(); render();
      toast("Backup restored", "Undo", async () => { await db.importAll(now); await db.logChange("Undone", "Restoring a backup"); toast("Restore undone"); render(); });
      return true;
    }));
  });
}

async function load() {
  const read = async (st) => (await db.all(st)).filter((v) => db.readable(st, v));
  const [customers, sales, payments, settings, items] = await Promise.all([read("customers"), read("sales"), read("payments"), db.settings(), read("items")]);
  const known = new Set(sales.map((s) => s.id)); // a payment only counts with the sale it belongs to
  return { customers, sales, payments: payments.filter((p) => known.has(p.saleId)), settings, items, today: todayISO() };
}

// Dark is the default look; "light" is the only other choice
function applyTheme(theme) {
  if (theme === "light") document.documentElement.setAttribute("data-theme", "light");
  else document.documentElement.removeAttribute("data-theme");
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "light" ? "#fbf8f1" : "#0b0906");
}

// ---------- sheet (bottom drawer) ----------
const sheet = $("#sheet");
sheet.addEventListener("click", (e) => { if (e.target.closest("[data-close]")) sheet.close(); });
function openSheet(html, onMount) {
  sheet.innerHTML = `<div class="sheet" role="document"><div class="grab"></div>${html}</div>`;
  if (!sheet.open) sheet.showModal(); // some phones refuse to open a box that is already open
  sheet.onclick = (e) => { if (e.target === sheet) sheet.close(); };
  onMount && onMount($(".sheet", sheet));
}

// ---------- screens ----------
const greet = () => { const h = new Date().getHours(); return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"; };


// The amount owed is different from the last time it was on this screen: roll just the figures that changed
let shownOwed = null;
function rollOwed() {
  const el = $("#owed"); if (!el) return;
  const now = el.textContent, was = shownOwed; shownOwed = now;
  if (was == null || was === now || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const old = was.padStart(now.length), up = num(now) > num(was);
  el.innerHTML = [...now].map((ch, i) => (ch === old[old.length - now.length + i] ? esc(ch) : `<span class="roll"><i style="--from:${up ? "" : "-"}70%;animation-delay:${i * 35}ms">${esc(ch)}</i></span>`)).join("");
}

async function home() {
  const data = await load(), s = data.settings, o = overview(data, data.today);
  const name = s.ownerName ? ", " + esc(s.ownerName) : "";
  const dateLine = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
  const head = `<header class="lt"><div><small class="eyebrow">${dateLine}</small><h1>Today</h1></div>${await account.homeLine()}</header>`;
  if (!data.customers.length) {
    return `${head}
      <section class="feature empty-feature"><div class="shoploom"><div class="beam" aria-hidden="true"></div><div class="strips"><span class="strip">${loom(s.shopName || "Akontaa", { paid: 0.12, key: "empty" }).replace("data-loom", "data-first data-loom")}</span></div></div><small class="eyebrow">Akwaaba${name || (s.shopName ? ", " + esc(s.shopName) : "")}</small><h2>Your debt book is empty</h2><p>Record a sale on credit and Akontaa keeps every payment, tells you who to chase, and checks your price.</p>
        <div class="pills"><a class="pillbtn pri" href="#/sale/new?fresh">${ico("plus")} New sale</a><button class="pillbtn" id="sample">Try a sample shop</button><button class="pillbtn" id="tourBtn">Show me around</button></div></section>`;
  }
  const states = data.customers.map((c) => customerState(c, data.sales, data.payments, data.today));
  // "Today": who to chase, each with its action right on the row
  const today = o.chase.slice(0, 6).map((c, i) => {
    const late = c.status === "late", amt = late ? c.lateAmount : c.worst.next.amount - c.worst.next.paid;
    const action = late ? `<a class="pillbtn sm" href="#/remind/${esc(c.worst.sale.id)}">${ico("wa")}Remind</a>` : `<button class="pillbtn sm" data-pay="${esc(c.customer.id)}">Paid</button>`;
    return `<div class="track"><span class="no">${i + 1}</span><a href="#/customer/${esc(c.customer.id)}" tabindex="-1" aria-hidden="true">${custTile(c, "sm")}</a>
      <a class="t" href="#/customer/${esc(c.customer.id)}"><b>${esc(c.customer.name)}</b><small class="${late ? "late" : "soon"}"><span class="ph-amt">${ghs(amt)} · </span>${late ? daysLate(c.daysLate) : "Due " + nice(c.worst.next.due)}<span class="what"> · ${esc(c.worst.sale.item)}</span></small></a>
      <span class="amt num">${ghs(amt)}</span>${action}</div>`;
  }).join("");
  const due = backupDue(data), since = daysSinceBackup(s, data.today);
  const copied = sync.state().on && Date.now() - (sync.state().last || 0) < 7 * 86400000; // an online copy from this week does the same job
  const moveCard = await account.moveCard(s);
  const backupCard = moveCard ? "" : due && !copied ? `<div class="check thin backupnote" role="note"><b>${since == null ? "Save your first backup" : `Last backup ${since} days ago`}</b>Your records live only on this phone. If it is lost or broken, a backup file brings them back. <div><button type="button" id="homeBackup">Save backup now</button> <button type="button" id="laterBackup">Tomorrow</button></div></div>` : "";
  return `${head}
    ${moveCard}${backupCard}
    <label class="search">${ico("search")}<span class="sr">Search customers</span><input id="q" placeholder="Find a customer" autocomplete="off"><kbd>/</kbd></label>
    <div class="results" id="results"></div>
    <section class="feature ledger${cash(o.owed).length > 5 ? " long" : ""}${cash(o.owed).length > 8 ? " longer" : ""}" aria-label="Summary">
      <div class="fcopy"><small class="eyebrow">Owed to you by ${o.owing} customer${o.owing === 1 ? "" : "s"}</small>
        <div class="big num"><span class="sum2"><span>GH₵</span><b id="owed">${cash(o.owed)}</b></span></div>
        ${o.owing ? shopLoom(states, { esc, ghs, initials, daysLate, shop: s.shopName || "Akontaa" }) : `<div class="shoploom"><div class="beam" aria-hidden="true"></div><div class="strips"><span class="strip">${loom(s.shopName || "Akontaa", { paid: 1 })}</span></div><p class="loomkey">Everybody has paid. Every cloth is finished.</p></div>`}
        <dl class="lines"><div><dt>Late</dt><dd class="${o.late > 0 ? "late" : ""}">${o.late > 0 ? ghs(o.late) : "Nobody"}</dd></div>
          <div><dt>Due this week</dt><dd>${ghs(o.dueWeek)}</dd></div><div><dt>Came in this week</dt><dd>${ghs(o.inWeek)}</dd></div></dl></div>
    </section>
    <nav class="actions" aria-label="Quick actions">
      <a class="qa pri" href="#/sale/new?fresh">${ico("plus")}<span>New sale</span></a>
      <button class="qa" id="qaPay">${ico("cash")}<span>Payment</span></button>
      <button class="qa" id="qaRemind">${ico("wa")}<span>Remind</span></button>
      <button class="qa" id="qaCheck">${ico("tag")}<span>Price check</span></button>
    </nav>
    <div class="homegrid"><div class="col-a">
      <div class="h"><h2>Chase first</h2><a href="#/customers">See all</a></div>
      ${today ? `<div class="tracks">${today}</div>` : `<div class="empty">Nobody is late or due in the next 3 days.</div>`}
    </div><div class="col-b">
      <div class="h"><h2>This month</h2><a href="#/insights">Insights</a></div>
      <div class="tiles">
        <div class="tile"><small>Collected</small><b class="num">${ghs(o.monthIn)}</b></div>
        <div class="tile"><small>Average mark-up</small><b class="num">${o.avgMargin == null ? "–" : Math.round(o.avgMargin * 100) + "%"}</b></div>
      </div>
      ${(() => { const r = moneyRecovered(data.sales, data.payments, data.today.slice(0, 8) + "01", data.today); return `<button class="recov" type="button" id="recovBtn"><span><small>Money recovered by reminders</small><b class="num">${ghs(r.total)}</b></span><em>${r.count ? `${r.count} payment${r.count > 1 ? "s" : ""} after ${r.sent} reminder${r.sent === 1 ? "" : "s"}` : r.sent ? `${r.sent} reminder${r.sent > 1 ? "s" : ""} sent, nothing back yet` : "Send reminders to see this grow"}</em></button>`; })()}
    </div></div>`;
}
function mountHome() {
  rollOwed();
  account.mountMove();
  $("#sample")?.addEventListener("click", once(async () => { await sampleShop("Sample shop loaded. Clear it in Settings."); render(); return true; }));
  $("#tourBtn")?.addEventListener("click", startTour);
  view.querySelectorAll("[data-pay]").forEach((b) => b.addEventListener("click", () => paySheet(b.dataset.pay)));
  $("#qaPay")?.addEventListener("click", () => pickCustomer("Payment from…", (c) => paySheet(c.id)));
  $("#qaRemind")?.addEventListener("click", () => { location.hash = "#/reminders"; });
  $("#qaCheck")?.addEventListener("click", () => priceCheckSheet());
  $("#recovBtn")?.addEventListener("click", recoveredSheet);
  $("#homeBackup")?.addEventListener("click", once(async () => { if (await saveBackup()) { toast("Backup saved"); render(); } }));
  $("#laterBackup")?.addEventListener("click", once(async () => { await db.patchSettings({ backupSnooze: todayISO() }); render(); }));
  const q = $("#q"); if (!q) return;
  q.addEventListener("input", async () => {
    const term = q.value.trim().toLowerCase(), box = $("#results");
    if (!term) { box.innerHTML = ""; return; }
    const cs = (await db.all("customers")).filter((c) => c.name.toLowerCase().includes(term) || (c.phone || "").includes(term)).slice(0, 5);
    box.innerHTML = `<div class="list">${cs.map((c) => `<a class="li" href="#/customer/${esc(c.id)}"><span class="av" style="background:${grad(c.name)}">${esc(initials(c.name))}</span><span class="t"><b>${esc(c.name)}</b><small>${esc(c.area || c.phone || "")}</small></span></a>`).join("")}
      <a class="li" href="#/sale/new?name=${encodeURIComponent(q.value.trim())}"><span class="av" style="background:var(--plus);color:var(--plusInk)">${ico("plus")}</span><span class="t"><b>New sale${cs.length ? "" : " for “" + esc(q.value.trim()) + "”"}</b><small>Record a sale on credit</small></span></a></div>`;
  });
  q.addEventListener("keydown", (e) => { if (e.key === "Enter") { const first = $("#results a"); first && first.click(); } });
}

async function customers() {
  const data = await load();
  const cs = data.customers.map((c) => customerState(c, data.sales, data.payments, data.today))
    .sort((a, b) => ({ late: 0, due: 1, ok: 2, paid: 3 }[a.status] - { late: 0, due: 1, ok: 2, paid: 3 }[b.status]) || b.daysLate - a.daysLate || b.balance - a.balance);
  return `<header class="lt"><div><small class="eyebrow">${cs.length} customer${cs.length === 1 ? "" : "s"}</small><h1>Customers</h1></div><button class="iconbtn" id="addC" aria-label="Add customer">${ico("plus")}</button></header>
    ${cs.length ? `<div class="grid looms">${cs.map((c) => `<a class="album" href="#/customer/${esc(c.customer.id)}" >${custTile(c)}
      <b>${esc(c.customer.name)}</b><small>${c.balance > 0 ? ghs(c.balance) + " · " : ""}${statusWord(c)}</small></a>`).join("")}</div>`
      : `<div class="empty">${ico("users")}<b>No customers yet</b>They're added when you record a sale, or here.</div>`}`;
}
function mountCustomers() { $("#addC")?.addEventListener("click", () => customerSheet()); }

const tidy = (s) => String(s ?? "").trim().replace(/\s+/g, " ");
const sameName = (a, b) => tidy(a).toLowerCase() === tidy(b).toLowerCase();
async function customerSheet(existing, after) {
  const c = existing || {}, lang = c.lang || (await db.settings()).reminderLang || "en";
  openSheet(`<h2 id="sheetTitle">${existing ? "Edit customer" : "New customer"}</h2>
    <form id="cf" class="stack" novalidate>
      <label class="field"><span>Name</span><input name="name" required value="${esc(c.name)}" autocomplete="off"></label>
      <label class="field"><span>Phone (for WhatsApp)</span><input name="phone" inputmode="tel" value="${esc(c.phone)}" placeholder="024 123 4567"></label>
      <label class="field"><span>Area (optional)</span><input name="area" value="${esc(c.area)}" placeholder="Madina"></label>
      <label class="field"><span>Reminder language</span><select name="lang">${LANGS.map(([k, v]) => `<option value="${k}" ${lang === k ? "selected" : ""}>${v}</option>`).join("")}</select></label>
      <label class="field"><span>Note (optional)</span><input name="note" value="${esc(c.note)}" placeholder="Works at the market, pays on Fridays"></label>
      <p class="hint">Ask before you save someone's number. Use it only for their account with you.</p>
      <p class="err" id="cerr"></p>
      <button class="btn pri" type="submit">Save</button>
    </form>`, (el) => {
    $("#cf", el).addEventListener("submit", once(async (e) => {
      const f = new FormData(e.target), name = tidy(f.get("name"));
      if (!name) { $("#cerr", el).textContent = "Add the customer's name."; return; }
      if (!sameName(name, c.name) && (await db.all("customers")).some((x) => sameName(x.name, name))) { $("#cerr", el).textContent = `You already have a customer called ${name}. Add something to tell them apart, such as “${name} Madina”.`; return; }
      const rec = { ...c, id: c.id || db.uid(), name, phone: f.get("phone").trim(), area: f.get("area").trim(), note: f.get("note").trim(), lang: f.get("lang") || "en", createdAt: c.createdAt || Date.now() };
      await db.put("customers", rec); db.logChange(existing ? "Customer edited" : "Customer added", rec.name + (existing && existing.phone !== rec.phone ? `, phone ${existing.phone || "none"} → ${rec.phone || "none"}` : ""));
      sheet.close(); toast("Saved"); after ? after(rec) : render();
      return true;
    }));
  });
}

async function customer(id) {
  const data = await load(), c = data.customers.find((x) => x.id === id);
  if (!c) return `<div class="top"><a class="iconbtn" href="#/customers" aria-label="Back">${ico("back")}</a><h1>Not found</h1></div><div class="empty">This customer doesn't exist any more.</div>`;
  const cs = customerState(c, data.sales, data.payments, data.today), w = cs.worst;
  const sales = cs.states.sort((a, b) => b.sale.soldOn.localeCompare(a.sale.soldOn));
  const pct = w ? Math.round((w.paid / w.sale.price) * 100) : 100;
  const record = w ? (w.timesLate === 0 && w.timesOnTime > 0 ? "usually pays on time" : w.timesLate > 0 ? `${w.timesLate} payment${w.timesLate > 1 ? "s" : ""} came late before` : "") : "";
  const sub = [c.area, cs.open.length ? cs.open.length + " open sale" + (cs.open.length > 1 ? "s" : "") : "nothing owed", record].filter(Boolean).join(" · ");
  const cloths = (st) => saleLoom(c.name, st.rows.map((r) => {
    const done = r.paid >= r.amount - 0.004, late = !done && r.due < data.today, next = !done && !late && r === st.next;
    const sub = done ? (r.paidOn > r.due ? `paid ${nice(r.paidOn)} · ${daysLate(daysBetween(r.due, r.paidOn))}` : `paid ${nice(r.paidOn)}`) : (late ? `due ${nice(r.due)} · ${daysLate(daysBetween(r.due, data.today))}` : `due ${nice(r.due)}`) + (r.paid > 0 ? ` · ${ghs(r.paid)} paid so far` : "");
    return { title: r.kind === "deposit" ? "Deposit" : r.kind === "full" ? "Full price" : "Payment " + esc(r.n), sub, amount: ghs(r.amount), state: done ? "done" : late ? "late" : next ? "next" : "", part: done ? 1 : share(r.paid, r.amount) };
  }), { key: `s:${st.sale.id}`, late: st.status === "late", label: esc(initials(c.name)), esc,
    head: `<span class="t"><h2>${esc(goods(st.sale))}</h2><small class="num">${ghs(st.balance)} left of ${ghs(st.sale.price)}</small></span><button class="linkbtn" type="button" data-sale="${esc(st.sale.id)}">Edit</button>` });
  const open = sales.filter((st) => st.balance > 0.004);
  const rule = E.creditRule({ owed: cs.balance, daysLate: cs.daysLate, timesLate: cs.states.reduce((t, x) => t + x.timesLate, 0), limit: data.settings.creditLimit, lateDays: data.settings.lateDays });
  let clear = null;
  if (w) { try { clear = E.willItClear({ balance: w.balance, payments: planPayments(w.sale, data.payments) }); } catch (e) { clear = e; } }
  const checks = `<div class="h"><h2>Details</h2></div><div class="list">
      <button class="li" id="editRow"><span class="av" style="background:var(--s3)">${ico("edit")}</span><span class="t"><b>${c.phone ? esc(c.phone) : "No phone number yet"}</b><small>${esc([c.area, c.note].filter(Boolean).join(" · ") || "Add an area or a note")}</small></span><span class="a">Edit</span></button>
    </div>
    <div class="h"><h2>Checks</h2></div><div class="list">
      <button class="li" id="ruleBtn"><span class="av" style="background:var(--s3)">${ico("users")}</span><span class="t"><b>${esc(rule.label)}</b><small>Your credit rule: over ${ghs(data.settings.creditLimit)} and ${data.settings.lateDays}+ days late</small></span><span class="a ${["okC", "dueC", "late"][rule.answer]}">${["OK", "Careful", "Stop"][rule.answer]}</span></button>
      ${w ? `<button class="li" id="clearBtn"><span class="av" style="background:var(--s3)">${ico("trend")}</span><span class="t"><b>Will ${esc(w.sale.item)} be paid off?</b><small class="${clear instanceof Error ? "" : clear.answer ? "" : "late"}">${clear instanceof Error ? "Not enough payments yet to tell" : clear.answer ? `At this rate, ${clear.answer} more payment${clear.answer > 1 ? "s" : ""}` : "Not at this rate: payments are shrinking"}</small></span></button>
      <button class="li" id="weeklyBtn"><span class="av" style="background:var(--s3)">${ico("cash")}</span><span class="t"><b>Spread ${ghs(cs.balance)} over weeks</b><small>See a weekly plan to agree with ${esc(c.name.split(" ")[0])}</small></span></button>` : ""}
    </div>`;
  // the customer's own page: who they are and what is left, then each open sale as a cloth with its payments written beside it
  return `<div class="navrow"><a class="iconbtn" href="#/customers" aria-label="Back">${ico("back")}</a><button class="iconbtn" id="editC" aria-label="Edit customer">${ico("edit")}</button></div>
    <header class="albumhead">
      <div class="ah-copy">
        <small class="eyebrow ${cs.status === "late" ? "late" : ""}">${cs.status === "late" ? daysLate(cs.daysLate) : cs.status === "paid" ? "All paid up" : cs.status === "due" ? "Payment due soon" : "On track"}</small>
        <h1>${esc(c.name)}</h1><p class="sub">${esc(sub)}</p>
        <div class="big num"><span>GH₵</span>${cash(cs.balance)}<em>${w ? "left" + (cs.open.length === 1 ? " of " + ghs(w.sale.price) : "") : "owed"}</em></div>
        ${w ? `<small class="meta">${pct}% paid${w.next ? " · next " + ghs(w.next.amount - w.next.paid) + " on " + nice(w.next.due) : ""}</small>` : ""}
        <div class="pills dock">${w ? `<a class="pillbtn pri lg" href="#/remind/${esc(w.sale.id)}">${ico("wa")} Remind</a><button class="pillbtn lg" id="pay">${ico("cash")} Record payment</button>` : `<a class="pillbtn pri lg" href="#/sale/new?c=${esc(c.id)}">${ico("plus")} New sale</a>`}</div>
      </div>
    </header>
    <div class="custbody"><div>
      ${open.length ? open.map(cloths).join("") : `<div class="finished">${loom(c.name, { paid: 1, key: `c:${esc(c.id)}`, cls: "wide" })}<p>Nothing owed. Every sale is paid up, so ${esc(c.name.split(" ")[0])}'s cloth is finished.</p></div>`}
      ${checks}
    </div><div>
      <div class="h"><h2>All sales</h2><span class="meta">${sales.length}</span></div>
      <div class="tracks plain">${sales.map((st) => `<div class="track tap ${st.balance > 0.004 ? "" : "is-done"}" role="button" tabindex="0" data-sale="${esc(st.sale.id)}" aria-description="Edit this sale"><span class="no">${st.balance > 0.004 ? "₵" : "✓"}</span><span class="t"><b>${esc(goods(st.sale))}</b><small>sold ${nice(st.sale.soldOn)} · ${st.balance > 0.004 ? ghs(st.balance) + " left" : "paid up"}</small></span><span class="amt num">${ghs(st.sale.price)}</span></div>`).join("")}</div>
      <a class="pillbtn wide" style="margin-top:12px" href="#/sale/new?c=${esc(c.id)}">${ico("plus")} New sale for ${esc(c.name.split(" ")[0])}</a>
    </div></div>`;
}
function mountCustomer(id) {
  $("#editC")?.addEventListener("click", async () => customerSheet(await db.get("customers", id)));
  $("#editRow")?.addEventListener("click", async () => customerSheet(await db.get("customers", id)));
  const again = async () => {
    const data = await load(), c = data.customers.find((x) => x.id === id), cs = customerState(c, data.sales, data.payments, data.today);
    return { data, c, cs, rule: E.creditRule({ owed: cs.balance, daysLate: cs.daysLate, timesLate: cs.states.reduce((t, x) => t + x.timesLate, 0), limit: data.settings.creditLimit, lateDays: data.settings.lateDays }) };
  };
  $("#ruleBtn")?.addEventListener("click", async () => { const { c, rule } = await again(); resultSheet(`Credit for ${c.name.split(" ")[0]}`, "creditRule", rule, "Change the limit and the days in Settings."); });
  $("#clearBtn")?.addEventListener("click", async () => {
    const { data, cs } = await again(), w = cs.worst;
    try { resultSheet(`Will ${w.sale.item} be paid off?`, "willItClear", E.willItClear({ balance: w.balance, payments: planPayments(w.sale, data.payments) }), "Based on how each payment compares with the one before it."); }
    catch (e) { toast(e.message); }
  });
  $("#weeklyBtn")?.addEventListener("click", async () => {
    const { cs } = await again();
    calcSheet({ title: "Weekly plan", kind: "weeklyPlan", intro: "A plan to agree with the customer. It doesn't change the sale.",
      fields: [[["balance", "Amount owed (GH₵)", cs.balance], ["weeks", "Weeks", "4"]]], run: (v) => E.weeklyPlan({ balance: v.balance, weeks: v.weeks, firstDue: addDays(todayISO(), 7) }) });
  });
  $("#pay")?.addEventListener("click", () => paySheet(id));
  view.querySelectorAll("[data-sale]").forEach((b) => {
    b.addEventListener("click", () => saleSheet(b.dataset.sale));
    b.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); saleSheet(b.dataset.sale); } });
  });
  view.querySelectorAll("[data-tab]").forEach((t) => t.addEventListener("click", () => {
    view.querySelectorAll("[data-tab]").forEach((x) => x.setAttribute("aria-selected", x === t));
    view.querySelectorAll("[data-panel]").forEach((p) => (p.hidden = p.dataset.panel !== t.dataset.tab));
  }));
}


// ---------- asking before a big step, and opening WhatsApp ----------
// The app's own "Are you sure?" box: the browser's confirm() is silently blocked in some places (such as previews)
function ask(title, body = "", ok = "Delete", danger = true) {
  return new Promise((resolve) => {
    const d = document.createElement("dialog"); d.className = "askbox"; d.setAttribute("aria-labelledby", "askT");
    d.innerHTML = `<h2 id="askT">${esc(title)}</h2>${body ? `<p>${esc(body)}</p>` : ""}<div class="two"><button type="button" class="btn" data-a="0">Cancel</button><button type="button" class="btn ${danger ? "dangerfill" : "pri"}" data-a="1">${esc(ok)}</button></div>`;
    document.body.append(d); d.showModal();
    const end = (v) => { d.close(); d.remove(); resolve(v); };
    d.querySelectorAll("[data-a]").forEach((b) => b.addEventListener("click", () => end(b.dataset.a === "1")));
    d.addEventListener("cancel", (e) => { e.preventDefault(); end(false); });
    d.querySelector('[data-a="0"]').focus();
  });
}
// Open a WhatsApp link. Where pop-ups are blocked (a preview), show the message so it can be copied instead.
function openOut(url, text = "") {
  let w = null;
  try { w = window.open(url, "_blank"); if (w) w.opener = null; } catch {}
  if (w) return true;
  const d = document.createElement("dialog"); d.className = "askbox";
  d.innerHTML = `<h2>WhatsApp couldn't open here</h2><p>${inPreview ? "This preview blocks other apps. On your phone, the button opens WhatsApp with the message ready." : "Your browser stopped it from opening. Copy the message, then paste it in WhatsApp."}${text ? " Here is the message:" : ""}</p>
    ${text ? `<textarea readonly rows="6">${esc(text)}</textarea>` : ""}<div class="two"><button type="button" class="btn" data-a="close">Close</button><button type="button" class="btn pri" data-a="copy">Copy message</button></div>`;
  document.body.append(d); d.showModal();
  d.querySelector('[data-a="close"]').onclick = () => { d.close(); d.remove(); };
  d.querySelector('[data-a="copy"]').onclick = async () => {
    const ta = d.querySelector("textarea");
    try { await navigator.clipboard.writeText(text); } catch { ta?.select(); document.execCommand?.("copy"); }
    d.querySelector('[data-a="copy"]').textContent = "Copied";
  };
  return false;
}
const inPreview = (() => { try { return window.top !== window.self; } catch { return true; } })();

// what was sold, with how many when it's more than one: "3 × Rice" on screens, "Rice (3)" inside a message
const goods = (sale) => (unitsOf(sale) > 1 ? `${unitsOf(sale)} × ${sale.item}` : sale.item);
const goodsInWords = (sale) => (unitsOf(sale) > 1 ? `${sale.item} (${unitsOf(sale)})` : sale.item);

// ---------- fixing mistakes: edit or delete a sale or a payment, with Undo ----------
async function saleSheet(saleId) {
  const data = await load(), sale = data.sales.find((x) => x.id === saleId);
  if (!sale) return;
  const c = data.customers.find((x) => x.id === sale.customerId), st = saleState(sale, data.payments, data.today);
  const how = sale.how === "full" ? "Paid in full" : sale.how === "later" ? "Pay later" : `${sale.plan.length} ${sale.every === "week" ? "weekly" : "monthly"} payments`;
  openSheet(`<h2 id="sheetTitle">${esc(goods(sale))}</h2>
    <p class="hint" style="margin-top:-6px">Sold to ${esc(c?.name || "")} on ${nice(sale.soldOn)} · ${ghs(sale.price)}${unitsOf(sale) > 1 ? ` (${ghs(roundMoney(sale.price / unitsOf(sale)))} each)` : ""} · ${how}</p>
    <div class="h"><h2>Payments</h2><span class="meta">${st.payments.length ? "Tap one to fix it" : ""}</span></div>
    ${st.payments.length ? `<div class="list">${st.payments.map((p) => `<button class="li" type="button" data-p="${esc(p.id)}"><span class="t"><b class="num">${ghs(p.amount)}</b><small>${nice(p.paidOn)} · ${esc(p.method || "")}</small></span><span class="a">Edit</span></button>`).join("")}</div>` : `<p class="hint">No payments yet.</p>`}
    <div class="h"><h2>Sale details</h2></div>
    <form id="esf" class="stack" novalidate>
      <label class="field"><span>Item</span><input name="item" value="${esc(sale.item)}"></label>
      <label class="field"><span>${unitsOf(sale) > 1 ? `You paid for all ${unitsOf(sale)} (cost)` : "You paid (cost)"}</span><input name="cost" inputmode="decimal" value="${esc(sale.cost)}" placeholder="Not recorded"></label>
      <p class="err" id="eserr"></p>
      <button class="btn pri" type="submit">Save changes</button>
      <p class="hint">To change how many, the price or the plan, delete this sale and record it again.</p>
      <button class="btn ghost danger" type="button" id="delSale">Delete this sale</button>
    </form>`, (el) => {
    el.querySelectorAll("[data-p]").forEach((b) => b.addEventListener("click", () => paymentSheet(b.dataset.p)));
    $("#esf", el).addEventListener("submit", once(async (e) => {
      const f = e.target, item = tidy(f.item.value), cost = f.cost.value.trim() ? num(f.cost.value) : null;
      if (!item) { $("#eserr", el).textContent = "What was sold?"; return; }
      if (cost != null && !(cost > 0)) { $("#eserr", el).textContent = "The cost must be more than 0, or left empty."; return; }
      // the item was wrong and the right one is in Stock: put the wrong one back on the shelf and take the right one off
      const items = await db.all("items"), right = findItem(items, item), wrong = items.find((x) => x.id === sale.itemId), after = { ...sale, item, cost }, moves = [];
      if (!sameItem(item, sale.item) && right && right.id !== sale.itemId) {
        after.itemId = right.id; after.took = Math.min(unitsOf(sale), Math.max(0, right.qty));
        moves.push(right.id, -after.took); if (wrong) moves.push(wrong.id, tookOf(sale));
      }
      await db.batch([["sales", "put", after], ...(await stockMoves(moves))]);
      db.logChange("Sale edited", `${c?.name}: ${sale.item}${sale.item !== item ? ` → ${item}` : ""}${(sale.cost ?? null) !== cost ? `, cost ${sale.cost == null ? "none" : ghs(sale.cost)} → ${cost == null ? "none" : ghs(cost)}` : ""}`);
      sheet.close(); render();
      toast("Sale saved", "Undo", async () => { await db.batch([["sales", "put", sale], ...(await stockMoves(moves.map((x, i) => (i % 2 ? -x : x))))]); db.logChange("Undone", `Editing ${sale.item}`); render(); });
      return true;
    }));
    $("#delSale", el).addEventListener("click", once(async () => {
      if (!(await ask(`Delete the ${goods(sale)} sale?`, `This removes the sale to ${c?.name} and its ${st.payments.length} payment${st.payments.length === 1 ? "" : "s"}. You can undo it straight after.`, "Delete sale"))) return;
      const back = sale.itemId ? [sale.itemId, tookOf(sale)] : []; // what the sale took goes back on the shelf
      await db.batch([["sales", "del", sale.id], ...st.payments.map((p) => ["payments", "del", p.id]), ...(await stockMoves(back))]);
      db.logChange("Sale deleted", `${goods(sale)} to ${c?.name}, ${ghs(sale.price)}, with ${st.payments.length} payment${st.payments.length === 1 ? "" : "s"}`);
      sheet.close(); render();
      toast("Sale deleted", "Undo", async () => {
        await db.batch([["sales", "put", sale], ...st.payments.map((p) => ["payments", "put", p]), ...(await stockMoves(back.length ? [back[0], -back[1]] : []))]);
        db.logChange("Undone", `Deleting the ${sale.item} sale`); render();
      });
      return true;
    }));
  });
}
// how many a sale took off the shelf: none if the stock count was already 0. Sales from before this was kept took one.
const tookOf = (sale) => (sale.itemId ? sale.took ?? 1 : 0);
// stock changes ready to save with others: [item id, how many to add, item id, how many to add, …]
async function stockMoves(moves) {
  const out = [];
  for (let i = 0; i < moves.length; i += 2) { const it = await db.get("items", moves[i]); if (it && moves[i + 1]) out.push(["items", "put", { ...it, qty: Math.max(0, it.qty + moves[i + 1]) }]); }
  return out;
}
async function paymentSheet(payId) {
  const data = await load(), p = data.payments.find((x) => x.id === payId);
  if (!p) return;
  const sale = data.sales.find((x) => x.id === p.saleId), c = data.customers.find((x) => x.id === p.customerId);
  const st = saleState(sale, data.payments, data.today), most = roundMoney(st.balance + p.amount);
  openSheet(`<h2 id="sheetTitle">Fix a payment</h2>
    <p class="hint" style="margin-top:-6px">${esc(c?.name || "")} · ${esc(goods(sale))}</p>
    <form id="epf" class="stack" novalidate>
      <label class="field"><span>Amount (GH₵)</span><input name="amount" inputmode="decimal" value="${p.amount}"></label>
      <div class="two"><label class="field"><span>Date</span><input name="date" type="date" value="${p.paidOn}" max="${data.today}"></label>
      <label class="field"><span>How</span><select name="method">${["MoMo", "Cash", "Bank", "At sale"].map((m) => `<option ${m === p.method ? "selected" : ""}>${m}</option>`).join("")}</select></label></div>
      <p class="err" id="eperr"></p>
      <button class="btn pri" type="submit">Save payment</button>
      <button class="btn ghost danger" type="button" id="delPay">Delete this payment</button>
    </form>`, (el) => {
    $("#epf", el).addEventListener("submit", once(async (e) => {
      const f = e.target, amount = roundMoney(num(f.amount.value));
      if (!(amount > 0)) { $("#eperr", el).textContent = "Enter an amount more than 0."; return; }
      if (amount > most + 0.004) { $("#eperr", el).textContent = `That's more than the ${ghs(most)} this sale can take.`; return; }
      if (f.date.value > todayISO()) { $("#eperr", el).textContent = NOT_YET; return; }
      const after = { ...p, amount, paidOn: f.date.value || p.paidOn, method: f.method.value };
      await db.put("payments", after);
      db.logChange("Payment edited", `${c?.name}, ${sale.item}: ${ghs(p.amount)} on ${nice(p.paidOn)} → ${ghs(amount)} on ${nice(after.paidOn)}`);
      sheet.close(); render();
      toast("Payment saved", "Undo", async () => { await db.put("payments", p); db.logChange("Undone", `Editing a ${ghs(p.amount)} payment`); render(); });
      return true;
    }));
    $("#delPay", el).addEventListener("click", once(async () => {
      if (!(await ask(`Delete this ${ghs(p.amount)} payment?`, `From ${c?.name} for ${sale.item}. You can undo it straight after.`, "Delete payment"))) return;
      await db.del("payments", p.id);
      db.logChange("Payment deleted", `${ghs(p.amount)} from ${c?.name} for ${sale.item}, paid ${nice(p.paidOn)}`);
      sheet.close(); render();
      toast("Payment deleted", "Undo", async () => { await db.put("payments", p); db.logChange("Undone", `Deleting a ${ghs(p.amount)} payment`); render(); });
      return true;
    }));
  });
}

// ---------- money recovered ----------
async function recoveredSheet() {
  const data = await load(), month = moneyRecovered(data.sales, data.payments, data.today.slice(0, 8) + "01", data.today), ever = moneyRecovered(data.sales, data.payments);
  const name = (id) => data.customers.find((c) => c.id === id)?.name || "";
  openSheet(`<h2 id="sheetTitle">Money recovered</h2>
    <section class="hero" style="margin-top:0"><small>This month</small><div class="big num"><span>GH₵</span>${cash(month.total)}</div><small>${month.count} payment${month.count === 1 ? "" : "s"} · ${month.sent} reminder${month.sent === 1 ? "" : "s"} sent</small></section>
    <div class="tiles" style="margin-top:12px"><div class="tile"><small>Since you started</small><b class="num">${ghs(ever.total)}</b></div><div class="tile"><small>Customers who paid</small><b class="num">${ever.customers}</b></div></div>
    ${ever.rows.length ? `<div class="h"><h2>Payments after a reminder</h2></div><div class="list">${ever.rows.slice(0, 12).map((r) => `<div class="li hist"><span class="t"><b>${esc(name(r.customerId))} · ${esc(r.item)}</b><small>Reminded ${nice(r.remindedOn)}, paid ${nice(r.paidOn)} (${r.days} day${r.days === 1 ? "" : "s"} later)</small></span><span class="a num">${ghs(r.amount)}</span></div>`).join("")}</div>` : ""}
    <p class="hint">A payment counts when it comes in within ${RECOVER_DAYS} days after you send a reminder for that sale from Akontaa.</p>
    <button class="btn pri" data-close>Done</button>`);
}

// ---------- shop health report: one page, saved as a PDF with the phone's Print → Save as PDF ----------
async function reportView() {
  const data = await load(), s = data.settings, o = overview(data, data.today), today = data.today, from = today.slice(0, 8) + "01";
  const monthName = new Date(today + "T12:00:00").toLocaleDateString("en-GB", { month: "long", year: "numeric" });
  const sold = data.sales.filter((x) => x.soldOn >= from && x.soldOn <= today);
  const credit = sold.filter((x) => x.how !== "full"), withCost = sold.filter((x) => x.cost > 0);
  const profit = withCost.reduce((t, x) => t + x.price - x.cost, 0);
  const rec = moneyRecovered(data.sales, data.payments, from, today);
  const R = fromRecords(data);
  const late = o.customers.filter((c) => c.status === "late").sort((a, b) => b.lateAmount - a.lateAmount).slice(0, 6);
  const low = data.items.filter((it) => it.qty <= (it.reorderAt ?? 0));
  const stockCost = data.items.reduce((t, it) => t + it.cost * it.qty, 0);
  const pctLate = o.owed > 0 ? Math.round((o.late / o.owed) * 100) : 0;
  const verdict = pctLate >= 40 ? ["red", "Too much of what you're owed is late. Chase the list below before giving more credit."] : pctLate >= 20 ? ["gold", "Some debts are slipping. Send reminders this week."] : ["green", "Healthy. Most of what you're owed is on time."];
  const row = (k, v) => `<tr><td>${k}</td><td class="num">${v}</td></tr>`;
  return `<div class="noprint top"><a class="iconbtn" href="#/insights" aria-label="Back">${ico("back")}</a><h1>Shop health report</h1></div>
    <div class="noprint" style="margin:6px 0 14px"><button class="btn pri" type="button" id="printBtn">Save as PDF</button><p class="hint">${inPreview ? "Printing is blocked inside this preview. In the app on your phone, this opens the print screen, where you choose “Save as PDF”." : "On the next screen, choose “Save as PDF”, then share it to WhatsApp or keep it."}</p></div>
    <article class="report">
      <header><div><small>Shop health report</small><h1>${esc(s.shopName || "Your shop")}</h1><p>${esc(monthName)} · made ${nice(today)}</p></div><img src="coin.svg" alt="" width="44" height="44"></header>
      <p class="verdict ${verdict[0]}"><b>${pctLate}% of what you're owed is late.</b> ${verdict[1]}</p>
      <div class="rgrid">
        <section><h2>Money owed to you</h2><table>${row("Owed now", ghs(o.owed))}${row("Of that, late", ghs(o.late))}${row("Due in the next 7 days", ghs(o.dueWeek))}${row("Customers owing", o.owing)}</table></section>
        <section><h2>This month</h2><table>${row("Collected", ghs(o.monthIn))}${row("Recovered after reminders", ghs(rec.total))}${row("Reminders sent", rec.sent)}${row("Sales", `${sold.length} · ${ghs(sold.reduce((t, x) => t + x.price, 0))}`)}${row("Of those on credit", credit.length)}${row("Profit on sales (before waiting)", withCost.length ? ghs(profit) : "–")}</table></section>
        <section><h2>Stock</h2><table>${row("Items", data.items.length)}${row("Stock at cost", ghs(stockCost))}${row("Running low", low.length ? low.map((x) => esc(x.name)).join(", ") : "None")}</table></section>
        <section><h2>Customers</h2><table>${R.groups instanceof Error ? row("Payer groups", "Not enough records yet") : row("Steady", R.groups.stats.Steady) + row("Slow", R.groups.stats.Slow) + row("Risky", R.groups.stats.Risky)}${R.forecast instanceof Error ? "" : row("Likely sales next week", ghs(R.forecast.answer))}</table></section>
      </div>
      <section><h2>Chase first</h2>${late.length ? `<table class="wide"><tr><th>Customer</th><th>Item</th><th>Days late</th><th>Late</th><th>Owes</th></tr>${late.map((c) => `<tr><td>${esc(c.customer.name)}</td><td>${esc(goods(c.worst.sale))}</td><td class="num">${c.daysLate}</td><td class="num">${ghs(c.lateAmount)}</td><td class="num">${ghs(c.balance)}</td></tr>`).join("")}</table>` : `<p>Nobody is late. Well done.</p>`}</section>
      <footer>Made with Akontaa from the records on this phone. Figures are estimates, not financial advice.</footer>
    </article>`;
}
function mountReport() { $("#printBtn")?.addEventListener("click", () => print()); }

// ---------- privacy, and reporting a problem ----------
const reading = (title, text) => `<div class="top"><a class="iconbtn" href="#/settings" aria-label="Back to settings">${ico("back")}</a><h1>${title}</h1></div><article class="prose">${text}</article>`;
const privacyView = () => reading("Privacy", privacyText({ accounts: online.ready }));
const termsView = () => reading("Terms", termsText({ accounts: online.ready }));
// both can be read before signing in: then Back goes to where the person was
const mountReading = async () => { if (await account.locked()) { $(".top .iconbtn").href = readFrom; document.body.classList.add("reading"); } };
let readFrom = "#/welcome";
// Who receives problem reports on WhatsApp (international format, e.g. "233241234567"). Empty: WhatsApp asks which chat.
const SUPPORT_WA = "";     // the owner's WhatsApp number, country code first with no + (e.g. 233241234567)
const SUPPORT_EMAIL = CONTACT;  // the support email address
function reportProblemSheet() {
  openSheet(`<h2 id="sheetTitle">Report a problem</h2>
    <form id="rpf" class="stack" novalidate>
      <label class="field"><span>What went wrong?</span><textarea name="what" rows="4" placeholder="I recorded a payment but the balance didn't change…"></textarea></label>
      <label class="field"><span>What were you doing?</span><input name="doing" placeholder="Recording a payment for Kwame"></label>
      <p class="hint">This opens your email app with your message and your phone's app details, addressed to the Akontaa team. No customer records are included.</p>
      <p class="err" id="rperr"></p>
      <button class="btn pri" type="submit">${SUPPORT_EMAIL ? "Send by email" : `${ico("wa")} Send on WhatsApp`}</button>
    </form>`, (el) => {
    $("#rpf", el).addEventListener("submit", (e) => {
      e.preventDefault();
      const f = e.target, what = f.what.value.trim();
      if (!what) { $("#rperr", el).textContent = "Tell us what went wrong."; return; }
      const info = `Akontaa problem report\n\nWhat went wrong: ${what}\nDoing: ${f.doing.value.trim() || "-"}\n\nScreen: ${lastRoute || "#/"}\nPhone: ${navigator.userAgent}\nDate: ${new Date().toISOString()}`;
      sheet.close();
      if (SUPPORT_EMAIL) { location.href = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("Akontaa problem report")}&body=${encodeURIComponent(info)}`; toast("Thank you. Your email app is opening."); }
      else if (openOut(`https://wa.me/${SUPPORT_WA}?text=${encodeURIComponent(info)}`, info)) toast("Thank you. WhatsApp is opening.");
    });
  });
}

// ---------- change history ----------
async function historyView() {
  const rows = (await db.all("history")).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 300);
  const day = (iso) => new Date(iso).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
  let last = "", out = "";
  for (const r of rows) {
    const d = day(r.at); if (d !== last) { out += `${last ? "</div>" : ""}<div class="h"><h2>${esc(d)}</h2></div><div class="list">`; last = d; }
    const t = new Date(r.at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
    out += `<div class="li hist"><span class="when num">${t}</span><span class="t"><b class="${/deleted|Undone/i.test(r.action) ? "warn" : ""}">${esc(r.action)}</b><small>${esc(r.what)}</small></span></div>`;
  }
  if (last) out += "</div>";
  return `<div class="top"><a class="iconbtn" href="#/settings" aria-label="Back to settings">${ico("back")}</a><h1>Change history</h1></div>
    <p class="hint">Every sale, payment and change made on this phone, newest first. It can't be edited, and it's kept in your backups.</p>
    ${out || `<div class="empty" style="margin-top:18px">Nothing recorded yet.</div>`}`;
}

const NOT_YET = "That date hasn't come yet. Use today, or the day they paid.";
async function paySheet(customerId) {
  const data = await load(), c = data.customers.find((x) => x.id === customerId);
  if (!c) return;
  const cs = customerState(c, data.sales, data.payments, data.today), open = cs.open;
  if (!open.length) return;
  const st = cs.worst, suggested = st.lateAmount || (st.next ? roundMoney(st.next.amount - st.next.paid) : st.balance);
  openSheet(`<h2 id="sheetTitle">Payment from ${esc(c.name)}</h2>
    <form id="pf" class="stack" novalidate>
      <div class="payloom">${loom(c.name, { paid: share(st.paid, st.sale.price), late: st.status === "late", cls: "pay" })}<p id="after" aria-live="polite"></p></div>
      ${open.length > 1 ? `<label class="field"><span>For</span><select name="sale">${open.map((x) => `<option value="${esc(x.sale.id)}" ${x === st ? "selected" : ""}>${esc(goods(x.sale))} · ${ghs(x.balance)} left</option>`).join("")}</select></label>` : `<input type="hidden" name="sale" value="${esc(st.sale.id)}">`}
      <label class="field"><span>Amount (GH₵)</span><input name="amount" inputmode="decimal" value="${suggested}" required></label>
      <div class="two"><label class="field"><span>Date</span><input name="date" type="date" value="${data.today}" max="${data.today}"></label>
      <label class="field"><span>How</span><select name="method"><option>MoMo</option><option>Cash</option><option>Bank</option></select></label></div>
      <p class="err" id="perr"></p>
      <button class="btn gr" type="submit">Record payment</button>
    </form>`, (el) => {
    // the cloth shows where this payment will take it, while the amount is typed
    const pf = $("#pf", el), show = () => {
      const x = open.find((o) => o.sale.id === pf.sale.value) || st, a = roundMoney(num(pf.amount.value)), good = a > 0 && a <= x.balance + 0.004, after = x.paid + (good ? a : 0), left = roundMoney(x.sale.price - after);
      $(".loom", el).style.setProperty("--p", share(after, x.sale.price)); $(".loom", el).classList.toggle("late-thread", x.status === "late" && !(good && a >= x.lateAmount - 0.004));
      const html = !good ? `<b>${ghs(x.balance)} left</b>of ${ghs(x.sale.price)}` : left <= 0.004 ? `<b>Paid in full</b>This finishes the cloth` : `<b>${ghs(left)} left</b>after this, ${Math.round(share(after, x.sale.price) * 100)}% paid`;
      if ($("#after", el).innerHTML !== html) $("#after", el).innerHTML = html;
    };
    pf.addEventListener("input", show); requestAnimationFrame(() => requestAnimationFrame(show));
    $("#pf", el).addEventListener("submit", once(async (e) => {
      const f = new FormData(e.target), amount = roundMoney(num(f.get("amount")));
      const target = open.find((x) => x.sale.id === f.get("sale"));
      if (!(amount > 0)) { $("#perr", el).textContent = "Enter an amount more than 0."; return; }
      if (amount > target.balance + 0.004) { $("#perr", el).textContent = `That's more than the ${ghs(target.balance)} left.`; return; }
      if (f.get("date") > todayISO()) { $("#perr", el).textContent = NOT_YET; return; }
      await db.put("payments", { id: db.uid(), saleId: target.sale.id, customerId, amount, paidOn: f.get("date") || data.today, method: f.get("method"), createdAt: Date.now() });
      db.logChange("Payment recorded", `${ghs(amount)} from ${c.name} for ${target.sale.item}`);
      const last = amount >= target.balance - 0.004;
      sheet.close(); if (last) paidInFull(c.name); toast(last ? `${ghs(amount)} recorded. ${goods(target.sale)} is paid in full` : `${ghs(amount)} recorded`); render();
      return true;
    }));
  });
}

// pick a customer who owes something, latest-trouble first, then run what was asked
async function pickCustomer(title, then) {
  const data = await load();
  const cs = data.customers.map((c) => customerState(c, data.sales, data.payments, data.today)).filter((c) => c.open.length)
    .sort((a, b) => ({ late: 0, due: 1, ok: 2 }[a.status] - { late: 0, due: 1, ok: 2 }[b.status]) || b.daysLate - a.daysLate);
  openSheet(`<h2 id="sheetTitle">${esc(title)}</h2>${cs.length ? `<div class="list">${cs.map((c, i) => `<button class="li" data-i="${i}"><span class="av" style="background:${grad(c.customer.name)}">${esc(initials(c.customer.name))}</span>
    <span class="t"><b>${esc(c.customer.name)}</b><small>${statusWord(c)}</small></span><span class="a num">${ghs(c.balance)}</span></button>`).join("")}</div>` : `<div class="empty">Nobody owes you anything right now.</div>`}`,
    (el) => el.querySelectorAll("[data-i]").forEach((b) => b.addEventListener("click", () => { const c = cs[+b.dataset.i]; sheet.close(); then(c.customer, c); })));
}

// quick price check without recording a sale
async function priceCheckSheet() {
  const st = await db.settings();
  openSheet(`<h2 id="sheetTitle">Price check</h2>
    <form id="qc" class="stack" novalidate>
      <div class="two"><label class="field"><span>You paid (cost)</span><input name="cost" inputmode="decimal" placeholder="1450"></label>
      <label class="field"><span>Selling for</span><input name="price" inputmode="decimal" placeholder="1600"></label></div>
      <div class="two"><label class="field"><span>Paid now</span><input name="deposit" inputmode="decimal" placeholder="0"></label>
      <label class="field"><span>Payments</span><select name="count">${[0, 1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 26].map((n) => `<option value="${n}" ${n === 4 ? "selected" : ""}>${n === 0 ? "None, full now" : n}</option>`).join("")}</select></label></div>
      <label class="field"><span>How often</span><select name="every"><option value="week" ${st.planEvery === "week" ? "selected" : ""}>Weekly</option><option value="month" ${st.planEvery === "week" ? "" : "selected"}>Monthly</option></select></label>
      <div id="qcOut" aria-live="polite"></div>
    </form>`, (el) => {
    const f = $("#qc", el), out = $("#qcOut", el);
    f.addEventListener("input", () => {
      const cost = num(f.cost.value), price = num(f.price.value), count = +f.count.value, deposit = count ? Math.min(num(f.deposit.value) || 0, price) : price;
      if (!(cost > 0 && price > 0)) { out.innerHTML = ""; return; }
      try {
        const every = f.every.value;
        const pc = profitCheck({ cost, price, deposit, count, yearlyRate: st.yearlyRate, every });
        const safe = lowestSafePrice({ cost, targetMargin: st.targetMargin, deposit, count, yearlyRate: st.yearlyRate, every });
        const m = pc.stats["Margin (%)"], target = st.targetMargin * 100;
        out.innerHTML = `<div class="check ${pc.answer < 0 ? "" : m < target ? "thin" : "good"}"><b>${pc.answer < 0 ? "You'd lose " + ghs(-pc.answer) : "You'd make " + ghs(pc.answer) + " (" + m.toFixed(0) + "%)"}</b>
          ${m < target ? `To make your ${target.toFixed(0)}%, sell for <u>${ghs(safe.answer)}</u>.` : `That clears your ${target.toFixed(0)}% target.`}</div>`;
      } catch { out.innerHTML = ""; }
    });
    f.addEventListener("change", () => f.dispatchEvent(new Event("input")));
  });
}

// ---------- new sale ----------
// The sale being typed. It is also kept on the phone for the rest of the day, so the phone closing the app half way (to answer a call, say) doesn't lose it.
let draft = null;
try { draft = JSON.parse(localStorage.getItem(named("akonta-draft"))); if (draft?.day !== todayISO()) draft = null; } catch {}
const keepDraft = () => { try { draft ? localStorage.setItem(named("akonta-draft"), JSON.stringify({ ...draft, day: todayISO() })) : localStorage.removeItem(named("akonta-draft")); } catch {} };
const typed = () => !!draft && [draft.customerName, draft.item, draft.price, draft.cost].some((v) => String(v || "").trim());
async function newSale(params) {
  const data = await load(), s = data.settings;
  // start again only when the page is opened, not when it redraws or comes back after the phone closed it
  const opened = lastRoute !== "" && lastRoute !== location.hash;
  if (!typed() || (opened && (params.get("fresh") !== null || params.get("c") || params.get("name")))) {
    const pre = data.customers.find((c) => c.id === params.get("c"));
    draft = { customerId: pre?.id || "", customerName: pre?.name || params.get("name") || "", item: "", units: "1", cost: "", price: "", how: "plan", deposit: "", count: s.defaultCount || 4, every: s.planEvery || "month", laterDue: addDays(data.today, s.laterDays || 14), firstDue: addDays(data.today, (s.planEvery === "week" ? 7 : s.firstDueDays) || 30) };
  }
  // layout A: three short steps. 1 who and what, 2 the price (with the price check), 3 how they pay
  return `<div class="top"><a class="iconbtn" href="#/" aria-label="Close" id="close">${ico("x")}</a><h1>New sale</h1><span class="stepno" id="stepNo">1 / 3</span></div>
    <div class="stepbar" aria-hidden="true" style="--cloth:${edge(s.shopName || "Akontaa", 8)}"><i class="on"></i><i></i><i></i></div>
    <form id="sf" novalidate>
      <div class="stp" data-step="1">
        <h2 class="ask">Who is buying, and what?</h2>
        <label class="field"><span>Customer</span><input name="customerName" value="${esc(draft.customerName)}" autocomplete="off" required placeholder="Kwame Mensah"></label>
        <div class="list picks" id="whoPicks" aria-label="Your customers" hidden></div>
        <div class="quick" id="whoQuick" role="group" aria-label="Customers who bought lately" hidden></div>
        <label class="field" style="margin-top:9px"><span>Item</span><input name="item" value="${esc(draft.item)}" autocomplete="off" placeholder="Samsung A15" required></label>
        <div class="list picks" id="picks" aria-label="Items in your stock" hidden></div>
        <div class="quick" id="itemQuick" role="group" aria-label="Items that sell most" hidden></div>
      </div>
      <div class="stp" data-step="2" hidden>
        <small class="ctx" id="ctx2"></small><h2 class="ask">Count and price</h2>
        <div class="tally"><label for="units">How many</label><div class="tcount"><button type="button" class="iconbtn" data-units="-1" aria-label="One less">−</button><input id="units" name="units" inputmode="numeric" maxlength="5" autocomplete="off" value="${esc(draft.units ?? "1")}"><button type="button" class="iconbtn" data-units="1" aria-label="One more">+</button></div><div class="strokes" id="strokes" aria-hidden="true"></div></div>
        <div class="two"><label class="field"><span id="costL">You paid (cost)</span><input name="cost" inputmode="decimal" value="${esc(draft.cost)}" placeholder="0"></label>
        <label class="field"><span id="priceL">Selling for</span><input name="price" inputmode="decimal" value="${esc(draft.price)}" placeholder="0" required></label></div>
        <div id="sum" aria-live="polite"></div>
        <div id="check" aria-live="polite"></div>
        <p class="hint" id="costHint">Add what you paid and Akontaa checks your profit, counting the wait if they pay over time.</p>
      </div>
      <div class="stp" data-step="3" hidden>
        <small class="ctx" id="ctx3"></small><h2 class="ask">How will they pay?</h2>
        <div class="seg" role="group" aria-label="How will they pay">${[["full", "Full now"], ["plan", "Instalments"], ["later", "Later"]].map(([k, v]) => `<button type="button" data-how="${k}" aria-pressed="${draft.how === k}">${v}</button>`).join("")}</div>
        <div id="howBox" style="margin-top:9px"></div>
        <div id="plan" aria-live="polite"></div>
      </div>
      <p class="err" id="serr"></p>
      <div class="two stepnav"><button type="button" class="btn" id="back" hidden>Back</button><button type="button" class="btn pri" id="next">Next</button><button class="btn pri" type="submit" id="save" hidden>Save sale</button></div>
    </form>`;
}
// how many was typed: a whole number from 1, or 0 if it isn't one
const countIn = (v) => { const n = num(v ?? 1); return Number.isInteger(n) && n >= 1 && n <= 99999 ? n : 0; };
// market tally marks, the way stock is counted by hand: four strokes and one across. Past 25, only the number.
const tallyMarks = (n) => (n > 25 || !n ? "" : Array.from({ length: Math.ceil(n / 5) }, (_, g) => { const k = Math.min(5, n - g * 5);
  return `<svg viewBox="0 0 40 26" class="${g === Math.ceil(n / 5) - 1 ? "last" : ""}">${[0, 1, 2, 3].slice(0, k).map((i) => `<path d="M${7 + i * 8 + (i % 2)} ${3 + (i % 3)}L${5.5 + i * 8} 23"/>`).join("")}${k === 5 ? `<path d="M1 20L38 6"/>` : ""}</svg>`; }).join(""));
// the letters that were typed, picked out in a name
const lit = (name, q) => { const at = q ? name.toLowerCase().indexOf(q) : -1; return at < 0 ? esc(name) : `${esc(name.slice(0, at))}<mark>${esc(name.slice(at, at + q.length))}</mark>${esc(name.slice(at + q.length))}`; };
function mountNewSale(settings) {
  const form = $("#sf");
  const howBox = () => {
    const counts = draft.every === "week" ? [1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 26] : [1, 2, 3, 4, 5, 6, 8, 10, 12];
    if (!counts.includes(+draft.count)) draft.count = Math.max(...counts.filter((n) => n <= draft.count)); // 26 weeks has no monthly match: use the nearest below
    $("#howBox").innerHTML = draft.how === "plan" ? `<div class="seg sm" role="group" aria-label="How often" style="margin-bottom:9px">${[["week", "Weekly"], ["month", "Monthly"]].map(([k, v]) => `<button type="button" data-every="${k}" aria-pressed="${draft.every === k}">${v}</button>`).join("")}</div>
      <div class="two"><label class="field"><span>Deposit</span><input name="deposit" inputmode="decimal" value="${esc(draft.deposit)}" placeholder="0"></label>
      <label class="field"><span>${draft.every === "week" ? "Weekly" : "Monthly"} payments</span><select name="count">${counts.map((n) => `<option ${n == draft.count ? "selected" : ""}>${n}</option>`).join("")}</select></label></div>
      <label class="field" style="margin-top:9px"><span>First payment due</span><input name="firstDue" type="date" value="${esc(draft.firstDue)}"></label>`
      : draft.how === "later" ? `<div class="two"><label class="field"><span>Paid now</span><input name="deposit" inputmode="decimal" value="${esc(draft.deposit)}" placeholder="0"></label>
      <label class="field"><span>Rest due on</span><input name="laterDue" type="date" value="${esc(draft.laterDue)}"></label></div>` : "";
    $("#howBox").querySelectorAll("[data-every]").forEach((b) => b.addEventListener("click", () => {
      if (!draft) return;
      sync(); const was = draft.every; draft.every = b.dataset.every; if (was === draft.every) return;
      // weekly and monthly each remember what was chosen for them
      const kept = (draft.kept ||= {}); kept[was] = { count: draft.count, firstDue: draft.firstDue };
      // the first time, move the first due date with the choice, unless it was changed by hand
      const def = (e) => addDays(todayISO(), e === "week" ? 7 : settings.firstDueDays || 30), back = kept[draft.every];
      if (back) Object.assign(draft, back);
      else if (!draft.firstDue || draft.firstDue === def(was)) draft.firstDue = def(draft.every);
      howBox(); update();
    }));
  };
  const sync = () => { if (!draft) return; const f = new FormData(form); for (const [k, v] of f) draft[k] = v; draft.count = Number(draft.count) || 4; keepDraft(); };
  const update = () => {
    if (!draft) return; // saved or closed, and the page is on its way out
    sync();
    // the boxes hold the cost and price of one; everything after this works on the whole sale
    const units = countIn(draft.units), n = units || 1, one = { cost: num(draft.cost), price: num(draft.price) };
    const cost = roundMoney(one.cost * n), price = roundMoney(one.price * n), deposit = draft.how === "full" ? price : num(draft.deposit) || 0;
    const count = draft.how === "plan" ? draft.count : draft.how === "later" ? 1 : 0;
    $("#costL").textContent = n > 1 ? "You paid for one" : "You paid (cost)"; $("#priceL").textContent = n > 1 ? "Selling one for" : "Selling for";
    const marks = tallyMarks(units); if ($("#strokes").dataset.n !== String(units)) { $("#strokes").innerHTML = marks; $("#strokes").dataset.n = units; }
    const it = findItem(shelf, draft.item), left = it ? it.qty - n : 0;
    const stock = !it || !units ? "" : left >= 0 ? (n > 1 ? `<small>${left} left in Stock after this</small>` : "") : `<small class="late">Only ${Math.max(0, it.qty)} in Stock. You can still record it.</small>`;
    const sumHtml = (n > 1 && price > 0 ? `<div class="sumline num"><span>${n} × ${ghs(one.price)}</span><i></i><b>${ghs(price)}</b></div>` : "") + stock;
    if ($("#sum").dataset.html !== sumHtml) { $("#sum").innerHTML = sumHtml; $("#sum").dataset.html = sumHtml; }
    const box = $("#check");
    let html = "", hook = null;
    if (cost > 0 && price > 0 && deposit >= 0) {
      try {
        const every = draft.how === "plan" ? draft.every : "month";
        const pc = profitCheck({ cost, price, deposit: Math.min(deposit, price), count, yearlyRate: settings.yearlyRate, every });
        const safe = lowestSafePrice({ cost: one.cost, targetMargin: settings.targetMargin, deposit: Math.min(deposit, price) / n, count, yearlyRate: settings.yearlyRate, every });
        const m = pc.stats["Margin (%)"], target = settings.targetMargin * 100;
        const cls = pc.answer < 0 ? "" : m < target ? "thin" : "good";
        html = `<div class="check ${cls}"><b>${pc.answer < 0 ? "You'd lose " + ghs(-pc.answer) : "You'd make " + ghs(pc.answer) + " (" + m.toFixed(0) + "%)"}${n > 1 ? ` on all ${n}` : ""}</b>
          ${m < target ? `Below your ${target.toFixed(0)}% target${count ? " once the wait is counted" : ""}. Try <u>${ghs(safe.answer)}</u>${n > 1 ? " each" : ""} to stay safe.` : `That clears your ${target.toFixed(0)}% target${count ? ", even after waiting " + count + " " + every + (count > 1 ? "s" : "") : ""}.`}
          <div><button type="button" id="why">Why?</button>${m < target ? ` <button type="button" id="useSafe">Use ${ghs(safe.answer)}</button>` : ""}</div></div>`;
        hook = () => { $("#why").onclick = () => whySheet(pc, safe); $("#useSafe") && ($("#useSafe").onclick = () => { form.price.value = safe.answer; update(); }); };
      } catch { /* incomplete numbers: no check yet */ }
    }
    // only redraw when the message changes, so a tap on "Why?" isn't lost when an input loses focus
    if (box.dataset.html !== html) { box.innerHTML = html; box.dataset.html = html; }
    $("#costHint").hidden = !!html; // it has been checked
    hook && hook();
    const pb = $("#plan"); let ph = "";
    if (draft.how === "plan" && price > 0) {
      try {
        const p = instalmentPlan({ price, deposit: Math.min(num(draft.deposit) || 0, price), count: draft.count, firstDue: draft.firstDue || addDays(todayISO(), 30), every: draft.every });
        const dep = Math.min(num(draft.deposit) || 0, price), all = [...(dep > 0 ? [{ title: "Deposit", sub: "today", amount: ghs(dep), state: "done", part: 1 }] : []), ...p.table.map((r) => ({ title: `Payment ${r.n}`, sub: `due ${nice(r.due)}`, amount: ghs(r.amount), state: "", part: 0 }))];
        ph = `<div class="newloom">${saleLoom(draft.customerName || "Akontaa", all, { late: false, label: esc(initials(draft.customerName || "Akontaa")), esc, head: `<span class="t"><h2>${ghs(p.answer)} a ${draft.every}</h2><small>${p.stats["Last payment"] !== p.answer ? `last ${ghs(p.stats["Last payment"])} · ` : ""}${ghs(p.stats["Left to pay"])} on credit</small></span>` })}</div>`;
      } catch (e) { ph = `<p class="err">${esc(e.message)}</p>`; }
    }
    if (pb.dataset.html !== ph) { pb.innerHTML = ph; pb.dataset.html = ph; }
  };
  let step = 1;
  const STEP_OF = { customerName: 1, item: 1, units: 2, cost: 2, price: 2, deposit: 3, count: 3, firstDue: 3, laterDue: 3 };
  const go = (n, focus = true) => {
    step = draft.step = n; keepDraft();
    form.querySelectorAll(".stp").forEach((el) => (el.hidden = +el.dataset.step !== n));
    view.querySelectorAll(".stepbar i").forEach((el, i) => el.classList.toggle("on", i < n));
    $("#stepNo").textContent = n + " / 3";
    $("#back").hidden = n === 1; $("#next").hidden = n === 3; $("#save").hidden = n !== 3;
    $("#next").textContent = "Next";
    const n1 = countIn(draft.units) || 1, what = `${n === 3 && n1 > 1 ? n1 + " × " : ""}${esc(draft.item || "Item")} for ${esc(draft.customerName || "customer")}`;
    $("#ctx2").innerHTML = what; $("#ctx3").innerHTML = what + (num(draft.price) > 0 ? " · " + ghs(roundMoney(roundMoney(num(draft.price)) * n1)) : "");
    $("#serr").textContent = "";
    if (focus) form.querySelector(n === 2 ? "[name=cost]" : `.stp[data-step="${n}"] input`)?.focus({ preventScroll: true });
  };
  $("#next").addEventListener("click", () => {
    if (!draft) return;
    sync();
    const err = (n, msg) => { form[n]?.closest(".field")?.classList.add("bad"); $("#serr").textContent = msg; form[n]?.focus(); };
    form.querySelectorAll(".field").forEach((f) => f.classList.remove("bad"));
    if (step === 1 && !draft.customerName.trim()) return err("customerName", "Who is buying?");
    if (step === 1 && !draft.item.trim()) return err("item", "What are they buying?");
    if (step === 2 && !countIn(draft.units)) return err("units", "How many? Enter a whole number, 1 or more.");
    if (step === 2 && draft.cost.trim() && !(num(draft.cost) >= 0)) return err("cost", "Enter what you paid as a number, or leave it empty.");
    if (step === 2 && !(num(draft.price) > 0)) return err("price", "Enter the selling price.");
    go(step + 1);
  });
  $("#back").addEventListener("click", () => { if (!draft) return; sync(); go(step - 1); });
  form.addEventListener("keydown", (e) => { if (e.key === "Enter" && step < 3 && e.target.tagName === "INPUT") { e.preventDefault(); $("#next").click(); } });
  let shelf = []; // the shop's items, for the list under Item and what is left after this sale
  db.all("items").then((items) => { shelf = items; if (form.isConnected) update(); }).catch(() => {});
  form.querySelectorAll("[data-units]").forEach((b) => b.addEventListener("click", () => { form.units.value = Math.min(99999, Math.max(1, (countIn(form.units.value) || 0) + +b.dataset.units)); update(); }));
  form.units.addEventListener("focus", () => form.units.select());
  howBox(); update();
  if (draft.step > 1) go(draft.step, false); // back to the step they were on
  form.addEventListener("input", update);
  form.addEventListener("change", update);
  // your customers under the Customer box: whoever bought last first, with what they owe
  const whoPicks = $("#whoPicks");
  let people = [], lastBought = {};
  const showWho = () => {
    const name = tidy(form.customerName.value), q = name.toLowerCase(), r = findItems(people, q, lastBought);
    const same = r.items.filter((p) => sameName(p.name, name)).length, done = same === 1 && r.items.length === 1;
    const rows = done ? [] : r.items.map((p) => `<button class="li" type="button" data-who="${esc(p.id)}">${artTile(p.name, "sm")}<span class="t"><b>${lit(p.name, q)}</b><small>${p.cs.states.length ? statusWord(p.cs) : "No sales yet"}${p.area ? " · " + esc(p.area) : p.phone ? " · " + esc(p.phone) : ""}</small></span>${p.cs.balance > 0 ? `<span class="a num">${ghs(p.cs.balance)}</span>` : ""}</button>`);
    if (r.close && rows.length) rows.unshift(`<p class="picknote">Did you mean</p>`);
    if (q && r.close) rows.push(`<p class="picknote new">“${esc(name)}” will be added as a new customer.</p>`);
    whoPicks.hidden = !rows.length; whoPicks.innerHTML = rows.join(""); whoPicks.scrollTop = 0;
  };
  form.customerName.addEventListener("focus", async () => {
    const d = await load(); lastBought = {};
    for (const s of d.sales) { const c = d.customers.find((x) => x.id === s.customerId), k = c?.name.trim().toLowerCase(); if (c) lastBought[k] = Math.max(lastBought[k] || 0, Date.parse(s.soldOn)); }
    people = d.customers.map((c) => ({ ...c, qty: 1, cs: customerState(c, d.sales, d.payments, d.today) }));
    if (form.isConnected && document.activeElement === form.customerName) showWho();
  });
  form.customerName.addEventListener("input", showWho);
  form.customerName.addEventListener("keydown", (e) => { if (e.key === "Escape") whoPicks.hidden = true; });
  form.item.addEventListener("focus", () => { whoPicks.hidden = true; });
  whoPicks.addEventListener("click", (e) => {
    const p = people.find((x) => x.id === e.target.closest("[data-who]")?.dataset.who); if (!p) return;
    form.customerName.value = p.name; draft.customerId = p.id; whoPicks.hidden = true; update();
    if (!form.item.value) form.item.focus(); // straight on to what they're buying
  });
  // the shop's own items under the Item box: all of them while it's empty, then only the ones that match what's typed
  const picks = $("#picks");
  let sold = {};
  const showPicks = () => {
    const name = tidy(form.item.value), q = name.toLowerCase(), r = findItems(shelf, q, sold), done = !!findItem(shelf, name) && r.items.length === 1;
    const rows = done ? [] : r.items.map((it) => { const n = sold[q ? "" : it.name.trim().toLowerCase()] || 0;
      return `<button class="li" type="button" data-pick="${esc(it.id)}">${itemAv(it)}<span class="t"><b>${lit(it.name, q)}</b><small class="${it.qty > 0 ? "" : "late"}">${it.qty > 0 ? it.qty + " in stock" : "None left"}${n ? ` · ${n} sold lately` : ""}</small></span><span class="a num">${ghs(it.price)}</span></button>`; });
    if (r.close && rows.length) rows.unshift(`<p class="picknote">Did you mean</p>`);
    if (q.length > 1 && r.close) rows.push(`<button class="li" type="button" id="pickAdd"><span class="av" style="background:var(--s3)">${ico("plus")}</span><span class="t"><b>Add “${esc(name)}” to Stock</b><small>Or tap Next to sell it without adding it</small></span></button>`);
    picks.hidden = !rows.length; picks.innerHTML = rows.join(""); picks.scrollTop = 0;
  };
  form.item.addEventListener("focus", async () => { const d = await load(); shelf = d.items; sold = soldLately(d.sales, d.today); if (form.isConnected && document.activeElement === form.item) showPicks(); });
  form.item.addEventListener("input", showPicks);
  form.item.addEventListener("keydown", (e) => { if (e.key === "Escape") picks.hidden = true; });
  form.customerName.addEventListener("focus", () => { picks.hidden = true; });
  const useItem = (it) => { form.item.value = it.name; picks.hidden = true; form.item.dispatchEvent(new Event("change", { bubbles: true })); };
  picks.addEventListener("click", (e) => {
    if (e.target.closest("#pickAdd")) { itemSheet(null, { name: tidy(form.item.value), after: useItem }); return; }
    const it = shelf.find((x) => x.id === e.target.closest("[data-pick]")?.dataset.pick); if (it) useItem(it);
  });
  // before anything is typed: the last customers and the best sellers, to tap instead of typing
  const quick = () => {
    $("#whoQuick").hidden = !$("#whoQuick").innerHTML || !!form.customerName.value.trim() || !whoPicks.hidden;
    $("#itemQuick").hidden = !$("#itemQuick").innerHTML || !!form.item.value.trim() || !picks.hidden;
  };
  load().then((d) => {
    if (!form.isConnected) return;
    const last = {}; for (const s of d.sales) last[s.customerId] = Math.max(last[s.customerId] || 0, Date.parse(s.soldOn));
    const who = d.customers.slice().sort((a, b) => (last[b.id] || 0) - (last[a.id] || 0)).slice(0, 8), n = soldLately(d.sales, d.today), key = (x) => x.name.trim().toLowerCase();
    const what = d.items.filter((x) => x.qty > 0).sort((a, b) => (n[key(b)] || 0) - (n[key(a)] || 0)).slice(0, 8);
    $("#whoQuick").innerHTML = who.map((c) => `<button type="button" data-q="${esc(c.id)}">${custTile(customerState(c, d.sales, d.payments, d.today), "sm")}<span>${esc(c.name.split(" ")[0])}</span></button>`).join("");
    $("#itemQuick").innerHTML = what.map((it) => `<button type="button" data-q="${esc(it.id)}">${itemAv(it)}<span>${esc(it.name)}</span></button>`).join("");
    $("#whoQuick").onclick = (e) => { const c = who.find((x) => x.id === e.target.closest("[data-q]")?.dataset.q); if (c) { form.customerName.value = c.name; draft.customerId = c.id; update(); quick(); } };
    $("#itemQuick").onclick = (e) => { const it = what.find((x) => x.id === e.target.closest("[data-q]")?.dataset.q); if (it) { useItem(it); quick(); } };
    quick();
  });
  new MutationObserver(quick).observe(whoPicks, { attributeFilter: ["hidden"] }); new MutationObserver(quick).observe(picks, { attributeFilter: ["hidden"] });
  form.addEventListener("input", quick);
  // picking an item from stock fills in what you pay and the usual price
  form.item?.addEventListener("change", async () => {
    const it = findItem(await db.all("items"), form.item.value);
    if (!form.isConnected || !draft) return;
    // fill in what's empty or was filled in for another item; never touch what was typed by hand
    const was = draft.filled || {}, now = { cost: it ? String(it.cost) : "", price: it ? String(it.price) : "" };
    for (const k of ["cost", "price"]) if (!form[k].value || form[k].value === was[k]) form[k].value = now[k];
    draft.filled = now; update();
  });
  form.querySelectorAll("[data-how]").forEach((b) => b.addEventListener("click", () => {
    if (!draft) return;
    sync(); draft.how = b.dataset.how;
    form.querySelectorAll("[data-how]").forEach((x) => x.setAttribute("aria-pressed", x === b));
    howBox(); update();
  }));
  $("#close").addEventListener("click", () => { draft = null; keepDraft(); });
  form.addEventListener("submit", once(async () => {
    if (!draft) return;
    sync();
    const err = $("#serr"), name = tidy(draft.customerName), item = tidy(draft.item);
    const units = countIn(draft.units), price = roundMoney(roundMoney(num(draft.price)) * units), cost = roundMoney(num(draft.cost) * units); // the whole sale
    form.querySelectorAll(".field").forEach((f) => f.classList.remove("bad"));
    const bad = (n, msg) => { if (STEP_OF[n] && STEP_OF[n] !== step) go(STEP_OF[n]); form[n]?.closest(".field")?.classList.add("bad"); err.textContent = msg; form[n]?.focus(); };
    if (!name) return bad("customerName", "Who is buying?");
    if (!item) return bad("item", "What are they buying?");
    if (!units) return bad("units", "How many? Enter a whole number, 1 or more.");
    if (!(price > 0)) return bad("price", "Enter the selling price.");
    if (draft.cost.trim() && !(cost >= 0)) return bad("cost", "Enter what you paid as a number, or leave it empty.");
    const deposit = draft.how === "full" ? price : roundMoney(String(draft.deposit).trim() ? num(draft.deposit) : 0);
    if (Number.isNaN(deposit)) return bad("deposit", "Enter the amount paid now as a number, or leave it empty.");
    if (deposit < 0 || deposit > price) return bad("deposit", "The amount paid now can't be more than the price.");
    if (draft.how !== "full" && deposit >= price) return bad("deposit", "If it's all paid now, choose “Full now”.");
    // everything this sale changes is saved in one go, so it can't end up half recorded
    const changes = [], called = (await db.all("customers")).filter((c) => sameName(c.name, name));
    let cust = called.find((c) => c.id === draft.customerId) || called[0];
    if (!cust) { cust = { id: db.uid(), name, phone: "", area: "", createdAt: Date.now() }; changes.push(["customers", "put", cust]); }
    const today = todayISO();
    let plan = [];
    if (draft.how === "plan") plan = instalmentPlan({ price, deposit, count: draft.count, firstDue: draft.firstDue || addDays(today, 30), every: draft.every }).table;
    if (plan.some((r) => !(r.amount > 0))) return bad("count", "That's too many payments for such a small amount. Choose fewer.");
    if (draft.how === "later") plan = [{ n: 1, due: draft.laterDue || addDays(today, 14), amount: roundMoney(price - deposit) }];
    const stocked = findItem(await db.all("items"), item);
    const took = stocked ? Math.min(units, Math.max(0, stocked.qty)) : 0; // when the count was short, only what was there
    if (took) changes.push(...(await stockMoves([stocked.id, -took])));
    const lowNote = () => { if (stocked && stocked.qty - took <= (stocked.reorderAt ?? 0)) setTimeout(() => toast(`${stocked.name}: ${stocked.qty - took} left, time to reorder`), 2700); }
    const sale = { id: db.uid(), customerId: cust.id, itemId: stocked?.id || null, count: units, took, item, cost: cost > 0 ? cost : null, price, deposit: draft.how === "full" ? 0 : deposit, soldOn: today, how: draft.how, every: draft.how === "plan" ? draft.every : null, plan, createdAt: Date.now() };
    if (draft.how === "full") sale.plan = [];
    changes.push(["sales", "put", sale]);
    const paidNow = draft.how === "full" ? price : deposit;
    if (paidNow > 0) changes.push(["payments", "put", { id: db.uid(), saleId: sale.id, customerId: cust.id, amount: paidNow, paidOn: today, method: "At sale", kind: draft.how === "full" ? "full-at-sale" : "deposit-at-sale", createdAt: Date.now() }]);
    await db.batch(changes);
    lowNote();
    db.logChange("Sale recorded", `${goods(sale)} to ${cust.name} for ${ghs(price)}${draft.how === "plan" ? `, ${draft.count} ${draft.every}ly payments` : draft.how === "later" ? ", pay later" : ", paid in full"}`);
    const askPhone = !cust.phone && draft.how !== "full";
    draft = null; keepDraft();
    toast("Sale saved");
    location.hash = `#/customer/${cust.id}`;
    if (askPhone) setTimeout(() => { if (location.hash === `#/customer/${cust.id}` && !sheet.open && !locked) customerSheet(cust, () => render()); }, 350);
    return true;
  }));
}

function whySheet(pc, safe) {
  const target = safe.answer, pos = Math.max(2, Math.min(98, 45 + (pc.stats["Margin (%)"] - 15) * 2.2));
  openSheet(`<h2 id="sheetTitle">Why ${ghs(target)}?</h2>
    <section class="hero" style="margin-top:0"><small>Lowest safe price</small><div class="big num"><span>GH₵</span>${money(target)}</div>
      <div class="gauge" aria-hidden="true"><i style="left:${pos}%"></i></div><div class="scale"><span>Loss</span><span>Thin</span><span>Healthy</span></div>
      <small style="margin-top:6px">The marker shows your price now: ${pc.stats["Margin (%)"].toFixed(1)}% real profit</small></section>
    <p class="hint">“Waiting” is what the money tied up in the plan would earn elsewhere, at your yearly rate in Settings. These are estimates, not financial advice.</p>
    <button class="btn pri" data-close>Got it</button>`);
}

// ---------- reminder ----------
const TONES = {
  // English follows the date: "was due" only once the day has passed, "is due today", or "is due on" a day still to come
  friendly: (v) => `Hi ${v.first} 👋 hope you're well. Just a reminder that ${v.amount} for the ${v.item} ${v.when}. ${v.left} is left. ${v.pay}Thank you! – ${v.shop}`,
  firm: (v) => v.late ? `Hello ${v.first}, your payment of ${v.amount} for the ${v.item} was due on ${v.due} and is now ${v.days} day${v.days === 1 ? "" : "s"} late. Please pay by ${v.by}. ${v.pay}Thank you. – ${v.shop}`
    : `Hello ${v.first}, your payment of ${v.amount} for the ${v.item} ${v.when}. Please make sure it is paid on time. ${v.pay}Thank you. – ${v.shop}`,
  final: (v) => v.late ? `Dear ${v.first}, this is a final reminder: ${v.amount} for the ${v.item} has been overdue since ${v.due}. ${v.left} is still unpaid. Please pay by ${v.by} or call me today. ${v.pay}– ${v.shop}`
    : `Dear ${v.first}, your payment of ${v.amount} for the ${v.item} ${v.when}. ${v.left} is still unpaid. Please pay on time or call me today. ${v.pay}– ${v.shop}`,
  twi: (v) => `${v.first}, maakye 👋 Mepa wo kyɛw, ɛyɛ nkaebɔ: ${v.amount} a ɛfa ${v.item} no ho no, ɛsɛ sɛ wotua no ${v.due}. ${v.left} na aka. ${v.pay}Medaase! – ${v.shop}`,
  // Ga, Ewe and Hausa are drafts: the app asks the owner to check them with a speaker before sending
  ga: (v) => `${v.first}, ojekoo 👋 Ofainɛ, ekaimɔ ni: ${v.amount} ni okɛ he ${v.item} lɛ, esa akɛ owo lɛ ${v.due}. ${v.left} eshwɛ. ${v.pay}Oyiwaladonn! – ${v.shop}`,
  ee: (v) => `${v.first}, ŋdi 👋 Meɖe kuku, ŋkuɖodzinya aɖe enye sia: ${v.amount} si nèle be nàxe ɖe ${v.item} la ŋu, eƒe ŋkekea nye ${v.due}. ${v.left} susɔ. ${v.pay}Akpe! – ${v.shop}`,
  ha: (v) => `${v.first}, sannu 👋 Don Allah, wannan tunatarwa ce: ${v.amount} na ${v.item} ya kamata a biya a ranar ${v.due}. ${v.left} ya rage. ${v.pay}Na gode! – ${v.shop}`,
};
const LANGS = [["en", "English"], ["twi", "Twi"], ["ga", "Ga"], ["ee", "Ewe"], ["ha", "Hausa"]];
const DRAFT_LANGS = ["twi", "ga", "ee", "ha"];
// the words of a reminder, for one sale, in one tone or language
function reminderText(c, sale, st, s, today, key) {
  const row = st.rows.find((r) => r.paid < r.amount - 0.004) || st.rows.at(-1);
  const v = { first: c.name.split(" ")[0], item: goodsInWords(sale), amount: ghs(st.lateAmount || (row ? row.amount - row.paid : st.balance)), due: row ? nice(row.due) : "", left: ghs(st.balance), days: st.daysLate,
    by: nice(addDays(today, s.payByDays || 3)), shop: s.shopName || s.ownerName || "your shop", pay: s.momo ? `You can pay by MoMo to ${s.momo}. ` : "" };
  v.late = !!row && row.due < today;
  v.when = !row ? "is due" : v.late ? `was due on ${v.due}` : row.due === today ? "is due today" : `is due on ${v.due}`;
  return TONES[key](v);
}
// which tone or language to start with: the customer's language if it isn't English, else the suggested tone
const startKey = (c, s, suggested) => { const l = c.lang || s.reminderLang || "en"; return l !== "en" && TONES[l] ? l : suggested; };
// keep a record of each reminder on its sale (used for "money recovered")
async function logReminder(saleId, key) {
  const sale = await db.get("sales", saleId); if (!sale) return;
  await db.put("sales", { ...sale, reminders: [...(sale.reminders || []), { on: todayISO(), key }] });
}
let tone = null;
async function remind(saleId) {
  const data = await load(), sale = data.sales.find((s) => s.id === saleId);
  if (!sale || !data.customers.some((x) => x.id === sale.customerId)) return `<div class="top"><a class="iconbtn" href="#/customers" aria-label="Back">${ico("back")}</a><h1>Not found</h1></div><div class="empty">That sale doesn't exist any more.</div>`;
  const c = data.customers.find((x) => x.id === sale.customerId), st = saleState(sale, data.payments, data.today), s = data.settings;
  const suggested = suggestTone(st.daysLate, st.timesLate, st.timesOnTime);
  tone = tone && TONES[tone] ? tone : startKey(c, s, suggested);
  const row = st.rows.find((r) => r.paid < r.amount - 0.004) || st.rows.at(-1);
  const why = suggested === "friendly" ? (st.timesOnTime ? `${esc(c.name.split(" ")[0])} usually pays on time` : "it's early, so start gently") : suggested === "firm" ? `it's ${daysLate(st.daysLate)}` : st.daysLate >= 30 ? "it's a month or more late" : "payments have been late before";
  return `<div class="top"><a class="iconbtn" href="#/customer/${esc(c.id)}" aria-label="Back">${ico("back")}</a><h1>Remind ${esc(c.name.split(" ")[0])}</h1></div>
    <span class="label" style="margin-top:0">How should it sound?</span>
    <div class="tones" role="group" aria-label="Tone">${[["friendly", "Friendly"], ["firm", "Firm"], ["final", "Final"], ["twi", "Twi"], ["ga", "Ga"], ["ee", "Ewe"], ["ha", "Hausa"]].map(([k, v]) => `<button type="button" data-tone="${k}" aria-pressed="${tone === k}">${v}</button>`).join("")}</div>
    <div class="chat"><div class="bub" id="msg" contenteditable="true" aria-label="Message, you can edit it">${esc(reminderText(c, sale, st, s, data.today, tone))}</div></div>
    <p class="hint">Suggested: ${suggested}, because ${why}. You can edit the message before sending.${DRAFT_LANGS.includes(tone) ? ` <b>The ${LANGS.find((l) => l[0] === tone)[1]} wording is a draft: please check it with a speaker before sending.</b>` : ""}</p>
    <div class="h"><h2>Voice note</h2></div>
    <p class="hint" style="margin-top:0">${c.phone ? `Opens your chat with ${esc(c.name.split(" ")[0])} in WhatsApp. Hold WhatsApp's microphone, speak in any language, and let go to send.` : `Add ${esc(c.name.split(" ")[0])}'s phone number to open their chat straight away.`}</p>
    <button class="btn" id="voiceNote" type="button">${ico("wa")} Send a voice note</button>
    ${c.phone ? `<button class="btn wa" id="send" style="margin-top:10px">${ico("wa")} Open in WhatsApp</button>` : `<button class="btn" id="addPhone">Add ${esc(c.name.split(" ")[0])}'s phone number first</button><button class="btn wa" id="send" style="margin-top:9px">${ico("wa")} Choose a chat in WhatsApp</button>`}`;
}
function mountRemind(saleId) {
  document.querySelectorAll("[data-tone]").forEach((b) => b.addEventListener("click", () => { tone = b.dataset.tone; render(); }));
  $("#send")?.addEventListener("click", async () => {
    const text = $("#msg")?.innerText.trim() ?? ""; // read it before anything can change the page
    const sale = await db.get("sales", saleId), c = await db.get("customers", sale.customerId);
    const n = waNumber(c.phone);
    openOut(`https://wa.me/${n}?text=${encodeURIComponent(text)}`, text);
    logReminder(saleId, tone);
  });
  // voice note: open the customer's own WhatsApp chat; the owner records with WhatsApp's microphone there
  $("#voiceNote")?.addEventListener("click", async () => {
    const sale = await db.get("sales", saleId), c = await db.get("customers", sale.customerId);
    openOut(`https://wa.me/${waNumber(c.phone)}`, "");
    logReminder(saleId, "voice");
  });
  $("#addPhone")?.addEventListener("click", async () => { const sale = await db.get("sales", saleId); customerSheet(await db.get("customers", sale.customerId), () => render()); });
}

// ---------- insights & settings ----------
// ---------- reminders for today: everyone to remind, each one tap away ----------
async function reminders() {
  const data = await load(), s = data.settings, soon = addDays(data.today, 1);
  const list = data.customers.map((c) => customerState(c, data.sales, data.payments, data.today))
    .filter((c) => c.worst && (c.status === "late" || (c.worst.next && c.worst.next.due <= soon)))
    .sort((a, b) => b.daysLate - a.daysLate);
  const sentToday = (st) => (st.sale.reminders || []).some((r) => r.on === data.today);
  const rows = list.map((c) => {
    const w = c.worst, key = startKey(c.customer, s, suggestTone(w.daysLate, w.timesLate, w.timesOnTime)), lang = LANGS.find((l) => l[0] === (c.customer.lang || s.reminderLang || "en"))[1];
    return `<div class="track"><a href="#/customer/${esc(c.customer.id)}" tabindex="-1" aria-hidden="true">${custTile(c, "sm")}</a>
      <a class="t" href="#/remind/${esc(w.sale.id)}"><b>${esc(c.customer.name)}</b><small class="${c.status === "late" ? "late" : "soon"}"><span class="nb">${ghs(w.lateAmount || w.next?.amount || w.balance)} · ${c.status === "late" ? daysLate(c.daysLate) : "Due " + nice(w.next.due)} ·</span> ${lang}${sentToday(w) ? " · sent today ✓" : ""}</small></a>
      ${c.customer.phone ? `<button class="pillbtn sm ${sentToday(w) ? "" : "pri"}" data-send="${esc(w.sale.id)}" data-key="${key}">${ico("wa")}${sentToday(w) ? "Again" : "Send"}</button>` : `<a class="pillbtn sm" href="#/remind/${esc(w.sale.id)}">Add phone</a>`}</div>`;
  });
  const left = list.filter((c) => !sentToday(c.worst) && c.customer.phone).length;
  return `<div class="top"><a class="iconbtn" href="#/" aria-label="Back">${ico("back")}</a><h1>Reminders today</h1></div>
    ${list.length ? `<p class="hint" style="margin-top:0">${left ? `${left} to send.` : "All sent for today."} Each one opens WhatsApp with the message ready in the customer's language; tap a name to change the words or send a voice note.</p>
    <div class="tracks">${rows.join("")}</div>` : `<div class="empty">Nobody is late or due tomorrow. Nothing to send today.</div>`}
    <p class="hint">WhatsApp only lets you send yourself, so Akontaa gets each message ready and you press send. Fully automatic sending needs a paid service; see the plan.</p>`;
}
function mountReminders() {
  view.querySelectorAll("[data-send]").forEach((b) => b.addEventListener("click", async () => {
    const data = await load(), sale = data.sales.find((x) => x.id === b.dataset.send), c = data.customers.find((x) => x.id === sale.customerId);
    const st = saleState(sale, data.payments, data.today), text = reminderText(c, sale, st, data.settings, data.today, b.dataset.key);
    openOut(`https://wa.me/${waNumber(c.phone)}?text=${encodeURIComponent(text)}`, text);
    await logReminder(sale.id, b.dataset.key); render();
  }));
}

// ---------- insights: the maths engines at work ----------
// How each engine's table reads as rows: [title, small line, right-hand figure]
const ROWS = {
  weeklyPlan: (r) => [`Week ${r.n}`, nice(r.due), ghs(r.amount)],
  breakEvenSales: (r) => [`Try ${r.try} sales`, r.enough ? "enough" : "too few", ghs(r.profit)],
  budgetSplit: (r) => [r.name, `${r.units} to buy · ${ghs(r.spend)}`, ghs(r.profit)],
  payerGroups: (r) => [r.name, `${r.on_time}% on time · ${r.days_late} days late on average`, r.group],
  boughtTogether: (r) => [`${r.a} + ${r.b}`, "", `${r.customers} customers`],
};
const big = (r) => r.label.startsWith("Never") ? "Never" : r.label.includes("credit") && r.unit === "" && r.stats && "p" in r.stats ? ["OK", "Careful", "Stop"][r.answer] : r.unit === "GHS" ? `<span>GH₵</span>${money(r.answer, Number.isInteger(roundMoney(r.answer)) ? 0 : 2)}` : r.unit === "min" ? `${money(r.answer)}<span> min</span>` : money(r.answer);
const statVal = (k, v) => /%\)$/.test(k) ? `${v}%` : /^(Steps|Weeks|Orders|Reorder|Customers|Items|Steady|Slow|Risky|p|q|r|Never|Ratio|Sales a week|Weeks between)/.test(k) ? money(v, Number.isInteger(v) ? 0 : 1) : ghs(v);
function details(kind, r) {
  const rows = r.table && ROWS[kind] ? `<div class="tracks plain" style="margin-top:10px">${r.table.map((t) => { const [b, sm, a] = ROWS[kind](t); return `<div class="track"><span class="t"><b>${esc(b)}</b>${sm ? `<small>${esc(sm)}</small>` : ""}</span><span class="amt num">${esc(a)}</span></div>`; }).join("")}</div>` : "";
  const stats = Object.entries(r.stats || {}).filter(([k]) => !/^(p|q|r|Never clears|Ratio q)$/.test(k));
  return `${stats.length ? `<div class="tiles" style="margin-top:12px">${stats.map(([k, v]) => `<div class="tile"><small>${esc(k.replace(/ \(%\)$/, ""))}</small><b class="num">${esc(statVal(k, v))}</b></div>`).join("")}</div>` : ""}
    ${rows}`;
}
function resultSheet(title, kind, r, note = "") {
  openSheet(`<h2 id="sheetTitle">${esc(title)}</h2>
    <section class="hero" style="margin-top:0"><small>${esc(r.label)}</small><div class="big num">${big(r)}</div></section>
    ${details(kind, r)}${note ? `<p class="hint">${note}</p>` : ""}
    <button class="btn pri" data-close>Done</button>`);
}
// A calculator: fields on top, the answer updates as you type
function calcSheet({ title, intro, kind, fields, run, note = "" }) {
  const field = ([name, label, value = "", ph = ""]) => `<label class="field"><span>${esc(label)}</span><input name="${name}" inputmode="decimal" value="${esc(value)}" placeholder="${esc(ph)}"></label>`;
  const rowsHtml = fields.map((f) => Array.isArray(f[0]) ? `<div class="two">${f.map(field).join("")}</div>` : field(f)).join("");
  openSheet(`<h2 id="sheetTitle">${esc(title)}</h2>${intro ? `<p class="hint" style="margin-top:0">${intro}</p>` : ""}
    <form class="stack" id="calc" novalidate>${rowsHtml}</form><div id="calcOut" aria-live="polite"></div>${note ? `<p class="hint">${note}</p>` : ""}`, (el) => {
    const f = $("#calc", el), out = $("#calcOut", el);
    const go = () => {
      const v = Object.fromEntries([...f.elements].filter((x) => x.name).map((x) => [x.name, x.dataset.text != null ? x.value : num(x.value)]));
      try {
        const r = run(v);
        out.innerHTML = `<section class="hero" style="margin-top:14px"><small>${esc(r.label)}</small><div class="big num">${big(r)}</div></section>${details(kind, r)}`;
      } catch (e) { out.innerHTML = `<p class="hint">${esc(e.message)}</p>`; }
    };
    f.addEventListener("input", go); go();
  });
}
const pctIn = (v) => v / 100;
function openTool(id, s) {
  const yr = Math.round(s.yearlyRate * 1000) / 10;
  const T = {
    plan: () => calcSheet({ title: "Weekly payment plan", kind: "weeklyPlan", intro: "Split a debt into fair weekly payments in whole cedis.",
      fields: [[["balance", "Amount owed (GH₵)", "900"], ["weeks", "Weeks", "4"]]], run: (v) => E.weeklyPlan({ balance: v.balance, weeks: v.weeks, firstDue: addDays(todayISO(), 7) }) }),
    credit: () => calcSheet({ title: "True cost of credit", kind: "creditCost", intro: "What waiting for your money really costs, at the value of money in Settings.",
      fields: [[["amount", "Amount on credit (GH₵)", "1500"], ["days", "Days you wait", "60"]], ["rate", "Value of money (% a year)", yr]], run: (v) => E.creditCost({ amount: v.amount, days: v.days, yearlyRate: pctIn(v.rate) }) }),
    supplier: () => calcSheet({ title: "Pay the supplier now or later?", kind: "supplierDiscount", intro: "Your supplier gives a discount for paying early. Is it worth it?",
      fields: [[["price", "Supplier's price (GH₵)", "5000"], ["disc", "Discount (%)", "2"]], [["dd", "Pay within (days) for it", "10"], ["cd", "Or full price within (days)", "30"]], ["rate", "Value of money (% a year)", yr]],
      run: (v) => E.supplierDiscount({ price: v.price, discountRate: pctIn(v.disc), discountDays: v.dd, creditDays: v.cd, yearlyRate: pctIn(v.rate) }) }),
    breakeven: () => calcSheet({ title: "Break-even finder", kind: "breakEvenSales", intro: "How many sales a month pay for rent, transport, wages and other costs. Found step by step by halving.",
      fields: [["fixed", "Monthly costs (GH₵)", "2000"], [["price", "Usual price (GH₵)", "300"], ["cost", "Usual cost (GH₵)", "240"]], [["share", "Sold on credit (%)", "60"], ["months", "Usual months to pay", "4"]]],
      run: (v) => E.breakEvenSales({ fixedCosts: v.fixed, avgPrice: v.price, avgCost: v.cost, creditShare: pctIn(v.share), avgMonths: Math.round(v.months), yearlyRate: s.yearlyRate }) }),
    bestprice: () => calcSheet({ title: "Best price", kind: "bestPrice", intro: "Tell us two prices you've tried and how many you sold a week at each.",
      fields: [["cost", "What you pay for one (GH₵)", "80"], [["p1", "First price (GH₵)", "100"], ["q1", "Sold a week", "30"]], [["p2", "Second price (GH₵)", "120"], ["q2", "Sold a week", "20"]]],
      run: (v) => E.bestPrice({ cost: v.cost, price1: v.p1, qty1: v.q1, price2: v.p2, qty2: v.q2 }), note: "Assumes sales fall in a straight line as the price goes up. Try the new price for a week and check." }),
    budget: () => calcSheet({ title: "Split a restock budget", kind: "budgetSplit", intro: "Up to four products: what each costs you, what you sell it for, and how many you could sell.",
      fields: [["budget", "Budget (GH₵)", "1000"], ...[["Rice", 50, 60, 10], ["Oil", 30, 40, 20], ["", "", "", ""], ["", "", "", ""]].map(([n, c, p, m], i) => [[`n${i}`, `Product ${i + 1}`, n], [`c${i}`, "Cost", c]]).flatMap((pair, i) => [pair, [[`p${i}`, "Price", [60, 40, "", ""][i]], [`m${i}`, "Could sell", [10, 20, "", ""][i]]]])],
      run: (v) => E.budgetSplit({ budget: v.budget, items: [0, 1, 2, 3].map((i) => ({ name: v["n" + i], cost: v["c" + i], price: v["p" + i], most: v["m" + i] })) }) }),
    reorder: () => calcSheet({ title: "When and how much to reorder", kind: "reorderPlan", intro: "Order too often and transport eats your profit; order too much and your money sits on the shelf.",
      fields: [[["weekly", "Sold a week", "10"], ["cost", "Cost of one (GH₵)", "50"]], [["trip", "One restock trip (GH₵)", s.tripCost], ["lead", "Days for stock to arrive", s.leadDays]]],
      run: (v) => E.reorderPlan({ weeklyUnits: v.weekly, unitCost: v.cost, tripCost: v.trip, yearlyRate: s.yearlyRate, leadDays: v.lead }) }),
  };
  T[id]();
  if (id === "budget") $("#calc").querySelectorAll("[name^=n]").forEach((x) => { x.dataset.text = ""; x.inputMode = "text"; x.dispatchEvent(new Event("input", { bubbles: true })); });
}

// The everyday calculators have their own rows; the rest share one row, with chips on top to switch between them
const TOOLS = [["till", "cash", "Total and change", "Tap what they're buying, then the money they give"],
  ["plan", "cash", "Weekly payment plan", "Split a debt into weekly payments"], ["reorder", "box", "When to reorder", "How many to order, and when"],
  ["bestprice", "tag", "Best price", "The price that makes the most profit"], ["breakeven", "trend", "Break-even", "Sales a month that cover your costs"],
  ["more", "plus", "More calculators", "Restock budget, supplier discount, cost of credit"]];
const MORE = [["budget", "Split a budget"], ["supplier", "Pay supplier"], ["credit", "Cost of credit"]];
// A till: tap items from Stock to add them up, type what the customer gives, see the change. It only counts; it doesn't record a sale.
async function tillSheet() {
  const items = (await db.all("items")).sort((a, b) => a.name.localeCompare(b.name)), cart = new Map(); // key → { name, price, n, left }
  let extra = 0;
  openSheet(`<h2 id="sheetTitle">Total and change</h2>
    ${items.length > 8 ? `<label class="search">${ico("search")}<span class="sr">Find an item</span><input id="tFind" placeholder="Find an item" autocomplete="off"></label>` : ""}
    ${items.length ? `<div class="tgrid">${items.map((it) => `<button type="button" class="titem" data-add="${esc(it.id)}" data-name="${esc(it.name.toLowerCase())}">${itemAv(it)}<b>${esc(it.name)}</b><small class="num">${ghs(it.price)}</small><i class="tn" hidden></i></button>`).join("")}</div>`
      : `<p class="hint" style="margin-top:0">Items you add in Stock show here to tap. For now, type a price below.</p>`}
    <form class="tother" id="tOther" novalidate><label class="field"><span>Something else</span><input name="what" autocomplete="off" placeholder="Name (optional)"></label>
      <label class="field"><span>Price (GH₵)</span><input name="price" inputmode="decimal" placeholder="0"></label><button class="pillbtn" type="submit">Add</button></form>
    <div id="tCart"></div>
    <div class="ttotal" id="tBar" hidden><span>Total <small id="tCount"></small></span><b class="num" id="tTotal" aria-live="polite"></b></div>
    <div class="tpay" id="tPay" hidden>
      <label class="field"><span>They gave (GH₵)</span><input id="tGave" inputmode="decimal" autocomplete="off" placeholder="0"></label>
      <div class="fam" id="tQuick" role="group" aria-label="They gave"></div>
      <div id="tOut" aria-live="polite"></div>
      <button class="btn ghost" type="button" id="tClear">Start again</button>
    </div>`, (el) => {
    const gave = $("#tGave", el), total = () => roundMoney([...cart.values()].reduce((t, x) => t + x.price * x.n, 0));
    const change = () => {
      const t = total(), paid = num(gave.value), out = $("#tOut", el);
      if (!(paid > 0)) { out.innerHTML = ""; return; }
      if (paid < t - 0.004) { out.innerHTML = `<div class="tchange short"><small>Still to pay</small><b class="num">${ghs(roundMoney(t - paid))}</b></div>`; return; }
      const r = E.giveChange({ price: t, paid });
      out.innerHTML = r.stats.Change > 0 ? `<div class="tchange"><small>Change to give</small><b class="num">${ghs(r.stats.Change)}</b><p>${r.table.map((x) => `${esc(x.piece)} × ${x.count}`).join(" · ")}</p></div>` : `<div class="tchange"><small>Change to give</small><b>None, exact money</b></div>`;
    };
    const draw = () => {
      const t = total(), n = [...cart.values()].reduce((a, x) => a + x.n, 0);
      el.querySelectorAll("[data-add]").forEach((b) => { const c = cart.get(b.dataset.add), k = $(".tn", b); k.hidden = !c; k.textContent = c ? c.n : ""; b.classList.toggle("on", !!c); });
      $("#tCart", el).innerHTML = [...cart].map(([k, x]) => `<div class="tline"><span class="t"><b>${esc(x.name)}</b><small class="${x.n > x.left ? "late" : ""}">${ghs(x.price)} each${x.n > x.left ? ` · only ${x.left} in stock` : ""}</small></span>
        <button type="button" class="iconbtn" data-less="${esc(k)}" aria-label="One less ${esc(x.name)}">−</button><span class="num tq">${x.n}</span><button type="button" class="iconbtn" data-more="${esc(k)}" aria-label="One more ${esc(x.name)}">+</button><span class="num ta">${ghs(roundMoney(x.price * x.n))}</span></div>`).join("");
      $("#tPay", el).hidden = $("#tBar", el).hidden = !n;
      $("#tTotal", el).textContent = ghs(t); $("#tCount", el).textContent = `${n} item${n === 1 ? "" : "s"}`;
      // the exact money, then the next notes someone is likely to hand over
      const quick = [t, ...(t > 100 ? [20, 50, 100, 200] : [5, 10, 20, 50, 100, 200]).map((d) => Math.ceil(t / d - 1e-9) * d)].filter((x, i, a) => x > 0 && a.indexOf(x) === i).sort((a, b) => a - b).slice(0, 4);
      $("#tQuick", el).innerHTML = quick.map((q) => `<button type="button" data-gave="${q}" aria-pressed="${num(gave.value) === q}">${q === t ? "Exact" : ghs(q)}</button>`).join("");
      change();
    };
    const step = (k, by) => { const x = cart.get(k); x.n += by; if (x.n < 1) cart.delete(k); draw(); };
    el.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.add) { const it = items.find((x) => x.id === b.dataset.add); if (!cart.has(it.id)) cart.set(it.id, { name: it.name, price: it.price, n: 0, left: it.qty }); step(it.id, 1); }
      else if (b.dataset.more) { const k = b.dataset.more; step(k, 1); el.querySelector(`[data-more="${k}"]`)?.focus({ preventScroll: true }); }
      else if (b.dataset.less) { const k = b.dataset.less; step(k, -1); el.querySelector(`[data-less="${k}"]`)?.focus({ preventScroll: true }); }
      else if (b.dataset.gave) { gave.value = b.dataset.gave; draw(); }
      else if (b.id === "tClear") { cart.clear(); gave.value = ""; draw(); el.scrollTo({ top: 0 }); }
    });
    gave.addEventListener("input", draw);
    $("#tOther", el).addEventListener("submit", (e) => {
      e.preventDefault(); const f = e.target, price = roundMoney(num(f.price.value)), box = f.price.closest(".field");
      box.classList.toggle("bad", !(price > 0)); if (!(price > 0)) return f.price.focus();
      const k = "x" + ++extra; cart.set(k, { name: f.what.value.trim() || "Other item", price, n: 0, left: Infinity }); f.reset(); step(k, 1);
    });
    $("#tFind", el)?.addEventListener("input", (e) => { const q = e.target.value.trim().toLowerCase(); el.querySelectorAll("[data-add]").forEach((b) => (b.hidden = !b.dataset.name.includes(q))); });
  });
}
function openMore(settings, id = MORE[0][0]) {
  openTool(id, settings);
  const chips = document.createElement("div");
  chips.className = "fam"; chips.setAttribute("role", "group"); chips.setAttribute("aria-label", "More calculators");
  chips.innerHTML = MORE.map(([k, name]) => `<button type="button" data-k="${k}" aria-pressed="${k === id}">${name}</button>`).join("");
  $(".grab", sheet).after(chips);
  chips.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => {
    if (b.dataset.k === id) return;
    sheet.close(); openMore(settings, b.dataset.k); $(".fam [aria-pressed=true]", sheet)?.focus();
  }));
}

function fromRecords(data) {
  const tryRun = (f) => { try { return f(); } catch (e) { return e; } };
  return {
    forecast: tryRun(() => E.salesForecast({ weekly: weeklySales(data.sales, data.today) })),
    groups: tryRun(() => E.payerGroups({ people: payerRecords(data.customers, data.sales, data.payments, data.today) })),
    together: tryRun(() => E.boughtTogether({ baskets: baskets(data.customers, data.sales) })),
  };
}

async function insights() {
  const data = await load(), o = overview(data, data.today), R = fromRecords(data);
  const line = (r, ok) => (r instanceof Error ? `<small>${esc(r.message)}</small>` : (([a, b]) => `<b>${a}</b><small>${b}</small>`)(ok(r)));
  const cards = [
    ["forecast", "Sales next week", line(R.forecast, (r) => [`About ${ghs(Math.round(r.answer))}`, `Give or take ${ghs(Math.round(r.stats["Give or take"]))}`])],
    ["groups", "How customers pay", line(R.groups, (r) => [`${r.stats.Steady} pay on time`, `${r.stats.Slow} slow · ${r.stats.Risky} risky`])],
    ["together", "Often bought together", line(R.together, (r) => r.answer ? [`${esc(r.table[0].a)} + ${esc(r.table[0].b)}`, r.answer > 1 ? `and ${r.answer - 1} more pair${r.answer === 2 ? "" : "s"}` : ""] : ["No pairs yet", ""])],
  ];
  return `<header class="lt"><div><h1>Insights</h1></div></header>
    <div class="tiles">
      <div class="tile"><small>Collected this month</small><b class="num">${ghs(o.monthIn)}</b></div>
      <div class="tile"><small>Average mark-up</small><b class="num">${o.avgMargin == null ? "–" : Math.round(o.avgMargin * 100) + "%"}</b></div>
    </div>
    ${data.payments.length ? `<div class="h"><h2>What came in each week</h2></div>${weeksLoom(data.settings.shopName || "Akontaa", Array.from({ length: 6 }, (_, k) => { const to = addDays(data.today, -7 * (5 - k)), from = addDays(to, -7); return { to: nice(to), sum: roundMoney(data.payments.filter((p) => p.paidOn > from && p.paidOn <= to).reduce((t, p) => t + p.amount, 0)) }; }), { ghs, cash })}` : ""}
    <a class="recov" href="#/report"><span><small>Shop health report</small><b>This month, ready to save as PDF</b></span><em>Open ›</em></a>
    <div class="h"><h2>From your records</h2></div>
    <div class="says">${cards.map(([id, t, said]) => `<button type="button" data-rec="${id}"><span>${t}</span>${said}</button>`).join("")}</div>
    <div class="h"><h2>Work it out</h2></div>
    <div class="list tools">${TOOLS.map(([id, , t, d]) => `<button class="li" data-tool="${id}"><span class="t"><b>${t}</b><small>${d}</small></span><span class="a chev" aria-hidden="true">›</span></button>`).join("")}</div>
    <p class="hint">These are estimates from your own records, not financial advice.</p>`;
}
async function mountInsights() {
  const data = await load(), R = fromRecords(data);
  view.querySelectorAll("[data-tool]").forEach((b) => b.addEventListener("click", () => b.dataset.tool === "till" ? tillSheet() : b.dataset.tool === "more" ? openMore(data.settings) : openTool(b.dataset.tool, data.settings)));
  const titles = { forecast: ["Sales next week", "salesForecast", "A straight line through your weekly sales, fitted by least squares."],
    groups: ["How customers pay", "payerGroups", "Groups come from each customer's record: the share paid on time and how late, on average."],
    together: ["Often bought together", "boughtTogether", "When someone buys one, offer the other."] };
  view.querySelectorAll("[data-rec]").forEach((b) => b.addEventListener("click", () => {
    const id = b.dataset.rec;
    const r = R[id];
    if (r instanceof Error) return toast(r.message);
    resultSheet(titles[id][0], titles[id][1], r, titles[id][2]);
  }));
}

// ---------- stock: every item in the shop ----------
const sameItem = (a, b) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();
const findItem = (items, name) => items.find((it) => sameItem(it.name, name));
// how many of an item sold a week, from the last 4 weeks of sales
const weeklyUnits = (sales, name, today) => sales.filter((s) => sameItem(s.item, name) && s.soldOn > addDays(today, -28)).reduce((n, s) => n + unitsOf(s), 0) / 4;

async function stock() {
  const data = await load(), items = data.items.slice();
  const low = (it) => it.qty <= (it.reorderAt ?? 0);
  items.sort((a, b) => (low(b) - low(a)) || a.name.localeCompare(b.name));
  const tm = data.settings.targetMargin, target = (it) => lowestSafePrice({ cost: it.cost, targetMargin: tm, deposit: 0, count: 0, yearlyRate: data.settings.yearlyRate }).answer;
  const aim = new Map(items.map((it) => [it, target(it)])), under = items.filter((it) => it.price < aim.get(it));
  const value = items.reduce((t, it) => t + it.cost * it.qty, 0), worth = items.reduce((t, it) => t + it.price * it.qty, 0);
  return `<header class="lt"><div><h1>Stock</h1></div><button class="pillbtn pri" id="addItem">${ico("plus")} Add item</button></header>
    <div class="tiles">
      <div class="tile"><small>Stock cost</small><b class="num">${ghs(value)}</b></div>
      <div class="tile"><small>Sells for</small><b class="num">${ghs(worth)}</b></div>
    </div>
    ${under.length ? `<div class="check thin" style="margin-top:14px"><b>${under.length} item${under.length > 1 ? "s are" : " is"} priced below your ${Math.round(tm * 100)}% profit target</b>Changing the target in Settings doesn't change your prices by itself. <div><button type="button" id="useTargets">Set all to target prices</button></div></div>` : ""}
    ${items.length ? `<div class="h"><h2>Items</h2><span class="meta">${items.length} · ${items.filter(low).length} running low</span></div>
    <div class="list">${items.map((it) => `<button class="li" data-item="${esc(it.id)}">${itemAv(it)}
      <span class="t"><b>${esc(it.name)}</b><small>Sells for ${ghs(it.price)}</small>${it.price < aim.get(it) ? `<small class="dueC">Below your ${Math.round(tm * 100)}% target: ${ghs(aim.get(it))}</small>` : ""}</span>
      <span class="left${low(it) ? " late" : ""}"><b>${it.qty}</b><small>${low(it) ? "reorder" : "left"}</small></span></button>`).join("")}</div>`
    : `<div class="empty" style="margin-top:18px">No items yet. Add what you sell, and each sale will take one off the stock.</div>`}
    <p class="hint">Each sale of an item takes one off its stock. Cost and price fill in for you on a new sale.</p>`;
}
function mountStock() {
  $("#addItem")?.addEventListener("click", () => itemSheet());
  $("#useTargets")?.addEventListener("click", once(async () => {
    const s = await db.settings(); let n = 0;
    for (const it of await db.all("items")) {
      const t = lowestSafePrice({ cost: it.cost, targetMargin: s.targetMargin, deposit: 0, count: 0, yearlyRate: s.yearlyRate }).answer;
      if (it.price < t) { await db.put("items", { ...it, price: t }); db.logChange("Price raised to target", `${it.name}: ${ghs(it.price)} → ${ghs(t)}`); n++; }
    }
    toast(`${n} price${n === 1 ? "" : "s"} raised to your target`); render();
  }));
  view.querySelectorAll("[data-item]").forEach((b) => b.addEventListener("click", async () => itemSheet(await db.get("items", b.dataset.item))));
}
// ---------- product photos ----------
// photos are shrunk to a small JPEG and kept with the item, so they work offline and fit in a backup
function shrinkImage(src, max = 360) {
  return new Promise((ok, no) => {
    const img = new Image(), url = typeof src === "string" ? src : URL.createObjectURL(src);
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement("canvas");
      c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      if (typeof src !== "string") URL.revokeObjectURL(url);
      try { ok(c.toDataURL("image/jpeg", 0.72)); } catch (e) { no(e); }
    };
    img.onerror = () => no(new Error("Couldn't open that picture."));
    img.src = url;
  });
}
// free, openly licensed pictures; the owner picks one and Akontaa keeps a small copy with its credit.
// Wikimedia Commons is asked first. Openverse allows only 10 searches a day from one network, so it is the backup.
const secure = (url) => String(url || "").replace(/^http:/, "https:"); // the app only loads pictures over https
const plain = (html) => new DOMParser().parseFromString(String(html || ""), "text/html").body.textContent.replace(/\s+/g, " ").trim().slice(0, 80);
async function askFor(url, wait = 10000) {
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), wait);
  try { const r = await fetch(url, { signal: stop.signal }); if (!r.ok) throw new Error(`answered ${r.status}`); const d = await r.json(); if (d.error) throw new Error(d.error.code); return d; } finally { clearTimeout(t); }
}
async function fromCommons(term) {
  const d = await askFor("https://commons.wikimedia.org/w/api.php?" + new URLSearchParams({ action: "query", format: "json", formatversion: 2, origin: "*", generator: "search",
    gsrsearch: `${term} filetype:bitmap`, gsrnamespace: 6, gsrlimit: 12, prop: "imageinfo", iiprop: "url|extmetadata", iiextmetadatafilter: "LicenseShortName|Artist", iiurlwidth: 330 }));
  return (d.query?.pages || []).sort((a, b) => a.index - b.index).filter((p) => p.imageinfo?.[0]?.thumburl).map((p) => {
    const x = p.imageinfo[0], m = x.extmetadata || {};
    return { thumb: secure(x.thumburl), title: p.title.replace(/^File:|\.\w+$/g, ""), credit: [plain(m.Artist?.value), plain(m.LicenseShortName?.value), "Wikimedia Commons"].filter(Boolean).join(", ") };
  });
}
// only pictures a business may use and shrink
async function fromOpenverse(term) {
  const d = await askFor(`https://api.openverse.org/v1/images/?q=${encodeURIComponent(term)}&page_size=12&mature=false&license_type=commercial,modification`);
  return (d.results || []).filter((x) => x.thumbnail).map((x) => ({ thumb: secure(x.thumbnail), title: x.title || term,
    credit: `${x.creator ? x.creator + ", " : ""}${String(x.license || "").toUpperCase() === "CC0" ? "CC0" : "CC " + String(x.license || "").toUpperCase()} ${x.license_version || ""}`.trim() }));
}
async function findPictures(term) {
  let answered = false;
  for (const from of [fromCommons, fromOpenverse]) {
    try { const pics = await from(term); answered = true; if (pics.length) return pics; } catch {}
  }
  if (!answered) throw new Error("The picture search is busy. Try again in a few minutes, or take a photo.");
  return [];
}
async function keepPicture(url) {
  try { const r = await fetch(url); if (!r.ok) throw 0; return await shrinkImage(await r.blob()); } catch { return shrinkImage(url); }
}
const itemAv = (it) => it.photo ? `<span class="av pic"><img src="${esc(it.photo)}" alt=""></span>` : folds(it.name, it.qty);

// `start`: a name to begin with, and what to do with the new item (New sale uses both)
async function itemSheet(it, start = {}) {
  const data = await load(), per = it ? weeklyUnits(data.sales, it.name, data.today) : 0;
  openSheet(`<h2 id="sheetTitle">${it ? esc(it.name) : "Add an item"}</h2>
    <form id="itf" class="stack" novalidate>
      <div class="photo" id="itPhoto"></div>
      <div class="photobtns">
        <label class="pillbtn sm" for="itCam">Take photo</label><input type="file" id="itCam" accept="image/*" capture="environment" hidden>
        <label class="pillbtn sm" for="itGal">From gallery</label><input type="file" id="itGal" accept="image/*" hidden>
        <button class="pillbtn sm" type="button" id="itFind">Find online</button>
      </div>
      <div id="itPics"></div>
      <label class="field"><span>Name</span><input name="name" value="${esc(it?.name || start.name || "")}" placeholder="Phone case" required></label>
      <div class="two"><label class="field"><span>You pay (GH₵)</span><input name="cost" inputmode="decimal" value="${esc(it?.cost)}" placeholder="15"></label>
      <label class="field"><span>You sell for (GH₵)</span><input name="price" inputmode="decimal" value="${esc(it?.price)}" placeholder="35"></label></div>
      <div class="two"><label class="field"><span>In stock</span><input name="qty" inputmode="numeric" value="${esc(it?.qty)}" placeholder="20"></label>
      <label class="field"><span>Reorder when down to</span><input name="reorderAt" inputmode="numeric" value="${esc(it?.reorderAt ?? data.settings.reorderAtDefault)}" placeholder="5"></label></div>
      ${it ? `<label class="field"><span>Just received (adds to stock)</span><input name="add" inputmode="numeric" placeholder="0"></label>` : ""}
      <p class="err" id="iterr"></p>
      <button class="btn pri" type="submit">${it ? "Save" : "Add item"}</button>
      ${it ? `<p class="hint">Selling about ${money(per, per % 1 ? 1 : 0)} a week (last 4 weeks). What's left cost you ${ghs(it.cost * it.qty)}.</p><button class="btn ghost" type="button" id="itReorder">When to reorder</button><button class="btn ghost danger" type="button" id="itDel">Remove item</button>` : ""}
    </form>`, (el) => {
    const f = $("#itf", el);
    let photo = it?.photo || null, credit = it?.photoCredit || null;
    const showPhoto = () => {
      $("#itPhoto", el).innerHTML = photo
        ? `<img src="${esc(photo)}" alt="Photo of the item"><div class="pcap">${credit ? `<small>Photo: ${esc(credit)}</small>` : "<small>Your photo</small>"}<button type="button" class="linkbtn" id="itNoPhoto">Remove photo</button></div>`
        : `<div class="nophoto">${ico("box")}<small>No photo yet</small></div>`;
      $("#itNoPhoto", el)?.addEventListener("click", () => { photo = credit = null; showPhoto(); });
    };
    showPhoto();
    const fromFile = async (e) => {
      const file = e.target.files[0]; e.target.value = ""; if (!file) return;
      const rest = working($("#itPhoto", el));
      try { photo = await shrinkImage(file); credit = null; showPhoto(); $("#itPics", el).innerHTML = ""; } catch (err) { toast(err.message); } finally { rest(); }
    };
    $("#itCam", el).addEventListener("change", fromFile);
    $("#itGal", el).addEventListener("change", fromFile);
    $("#itFind", el).addEventListener("click", async () => {
      const term = f.name.value.trim(), box = $("#itPics", el);
      if (!term) { $("#iterr", el).textContent = "Type the item's name first, then find a picture."; return; }
      if (!navigator.onLine) { box.innerHTML = `<p class="hint">Finding pictures needs internet. You can take a photo instead.</p>`; return; }
      box.innerHTML = `<div class="weaves" role="status">${LOOM}<p>Looking for “${esc(term)}”…</p></div>`;
      let pics;
      try { pics = await findPictures(term); } catch (err) { box.innerHTML = `<p class="hint">${esc(err.message && !/fetch/i.test(err.message) ? err.message : "Couldn't reach the picture search. Check your internet.")}</p>`; return; }
      if (!pics.length) { box.innerHTML = `<p class="hint">No pictures found for “${esc(term)}”. Try a shorter name, or take a photo.</p>`; return; }
      box.innerHTML = `<p class="hint">Tap one to use it. Free pictures from the internet; the credit is kept with it.</p><div class="picgrid">${pics.map((p, i) => `<button type="button" data-pic="${i}" aria-label="${esc(p.title)}"><img src="${esc(p.thumb)}" alt="" loading="lazy"></button>`).join("")}</div>`;
      // a picture that won't load is taken away, instead of leaving an empty square
      box.querySelectorAll(".picgrid img").forEach((im) => im.addEventListener("error", () => {
        im.closest("button").remove();
        if (!box.querySelector(".picgrid button")) box.innerHTML = `<p class="hint">The pictures couldn't load. Try again in a few minutes, or take a photo.</p>`;
      }));
      box.querySelectorAll("[data-pic]").forEach((b) => b.addEventListener("click", async () => {
        const p = pics[+b.dataset.pic], rest = working(b); b.classList.add("busy");
        try { photo = await keepPicture(p.thumb); credit = p.credit; showPhoto(); box.innerHTML = ""; }
        catch { rest(); b.classList.remove("busy"); toast("Couldn't save that picture. Try another one."); }
      }));
    });
    f.addEventListener("submit", once(async () => {
      const count = (x) => (x?.value.trim() ? Math.round(num(x.value)) : 0); // empty is 0; words are not a number
      const name = tidy(f.name.value), cost = num(f.cost.value), price = num(f.price.value), qty = count(f.qty) + count(f.add), reorderAt = count(f.reorderAt);
      const err = (m) => { $("#iterr", el).textContent = m; };
      if (!name) return err("What is the item called?");
      if (!(cost > 0) || !(price > 0)) return err("Enter what you pay and what you sell it for.");
      if (Number.isNaN(qty) || Number.isNaN(reorderAt)) return err("Stock and reorder must be numbers, such as 20.");
      if (qty < 0) return err("Stock can't be below 0.");
      const clash = (await db.all("items")).find((x) => sameItem(x.name, name) && x.id !== it?.id);
      if (clash) return err(`${clash.name} is already in your stock.`);
      const rec = { ...(it || { id: db.uid(), createdAt: Date.now() }), name, cost, price, qty, reorderAt, photo, photoCredit: photo ? credit : null };
      await db.put("items", rec);
      db.logChange(it ? "Stock item edited" : "Stock item added", `${name}: ${qty} in stock, sells for ${ghs(price)}${it && it.price !== price ? ` (was ${ghs(it.price)})` : ""}`);
      sheet.close(); toast(it ? "Item saved" : "Item added"); start.after ? start.after(rec) : render();
      return true;
    }));
    $("#itReorder", el)?.addEventListener("click", () => {
      const s = data.settings;
      calcSheet({ title: `Reorder ${it.name}`, kind: "reorderPlan", intro: "Order too often and transport eats your profit; order too much and your money sits on the shelf.",
        fields: [[["weekly", "Sold a week", per || 1], ["cost", "Cost of one (GH₵)", it.cost]], [["trip", "One restock trip (GH₵)", s.tripCost], ["lead", "Days for stock to arrive", s.leadDays]]],
        run: (v) => E.reorderPlan({ weeklyUnits: v.weekly, unitCost: v.cost, tripCost: v.trip, yearlyRate: s.yearlyRate, leadDays: v.lead }) });
    });
    $("#itDel", el)?.addEventListener("click", async () => { if (!(await ask(`Remove ${it.name} from your stock?`, "Past sales stay. You can undo it straight after.", "Remove"))) return; await db.del("items", it.id); db.logChange("Stock item removed", it.name); sheet.close(); toast("Item removed", "Undo", async () => { await db.put("items", it); db.logChange("Undone", `Removing ${it.name}`); render(); }); render(); });
  });
}

// ---------- settings: grouped, and every change saves itself ----------
const SET_NUM = { targetMargin: [0, 500, 100], yearlyRate: [0, 200, 100], creditLimit: [1, 1e9, 1], lateDays: [1, 365, 1], defaultCount: [1, 52, 1], firstDueDays: [1, 365, 1],
  laterDays: [1, 365, 1], payByDays: [1, 60, 1], reorderAtDefault: [0, 1e6, 1], tripCost: [0, 1e6, 1], leadDays: [0, 365, 1], lockAfter: [0, 3600, 1] }; // [min, max, divide by]
// Settings reads like a page of the account book, in sections: a name, a dotted line, and how it is set now. Most rows open a page of their own.
// A row: page or link, name, and what to say at the end when no setting fills it in
const SECTIONS = [
  ["Your shop", [...(online.ready ? [["online", "Account"]] : []), ["shop", "Shop details"]]],
  ["Selling", [["prices", "Prices and profit"], ["sales", "New sales"], ["credit", "Credit and reminders"], ["stock", "Stock"]]],
  ["Safety and records", [["lock", "PIN lock"], ["backup", "Backup"], ["#/history", "Change history", "See all"], ["data", "Data", "Sample, delete"]]],
  ["This app", [["look", "Dark mode"], ["tourRow", "Show me around", "1 minute"]]],
  ["Help and rules", [["reportBtn", "Report a problem", "Email us"], ["#/privacy", "Privacy", "Read"], ["#/terms", "Terms", "Read"]]],
];
const setRow = ([id, name, does], s, now) => {
  const inside = `<b>${name}</b><i aria-hidden="true"></i>`, end = does ? `<em class="does">${does}</em>` : `<em>${esc(now[id])}</em>`;
  if (id === "look") return `<label class="led">${inside}<em id="lookSub">${now.look}</em><span class="switch"><input type="checkbox" id="darkToggle" role="switch" aria-label="Dark mode" ${s.theme === "light" ? "" : "checked"}><i aria-hidden="true"></i></span></label>`;
  if (does && id[0] !== "#" && id !== "data") return `<button class="led" type="button" id="${id}">${inside}${end}</button>`;
  return `<a class="led" href="${id[0] === "#" ? id : `#/settings/${id}`}">${inside}${end}</a>`;
};
async function settingsView(open) {
  if (open === "online") { if (online.ready) return account.onlineView(); location.hash = "#/settings"; return ""; }
  const s = await db.settings(), keep = await db.persistent(), safe = await storageProtected();
  const lb = s.lastBackup ? `Last backup ${nice(s.lastBackup.slice(0, 10))}` : "No backup yet";
  const pc = (n) => Math.round(s[n] * 1000) / 10;
  const f = (name, label, value, ph = "", mode = "decimal") => `<label class="field"><span>${label}</span><input name="${name}" inputmode="${mode}" value="${esc(value)}" placeholder="${esc(ph)}"></label>`;
  const seg = (name, opts, cur) => `<div class="seg two-seg" role="group" data-seg="${name}">${opts.map(([k, v]) => `<button type="button" data-v="${k}" aria-pressed="${cur === k}">${v}</button>`).join("")}</div>`;
  const G = {}, group = (id, hint, body) => (G[id] = `<section class="setgroup">${hint ? `<p class="say">${hint}</p>` : ""}<div class="setcard">${body}</div></section>`);
  void ` // build every group's page once (each group() call stores its HTML in G)
      ${group("shop", "Your name, shop name and MoMo number appear in reminders.",
        `<div class="two">${f("ownerName", "Your name", s.ownerName, "Ama", "text")}${f("shopName", "Shop name", s.shopName, "Ama's Phones", "text")}</div>
         ${online.ready ? `<div class="two">${f("phone", "Phone number", s.phone || "", "024 123 4567", "tel")}${f("area", "Town or area", s.area || "", "Madina", "text")}</div>` : ""}
         ${f("momo", "MoMo number (for reminders)", s.momo, "024 123 4567", "tel")}
         <button class="btn pri" type="submit" id="shopSave">Save</button>`)}
      ${group("prices", "Every price check uses these. Changing them doesn't change prices you've already set.",
        `<div class="two">${f("targetMargin", "Profit target (%)", pc("targetMargin"))}${f("yearlyRate", "Value of money (% a year)", pc("yearlyRate"))}</div><div id="setLive" aria-live="polite"></div>`)}
      ${group("sales", "What a new sale starts with. You can still change it on each sale.",
        `<p class="hint" style="margin:0 0 6px">Instalments are usually</p>${seg("planEvery", [["week", "Weekly"], ["month", "Monthly"]], s.planEvery === "week" ? "week" : "month")}
         <label class="field" style="margin-top:9px"><span>Usual number of payments</span><select name="defaultCount">${[1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 26].map((n) => `<option ${n === s.defaultCount ? "selected" : ""}>${n}</option>`).join("")}</select></label>
         <div class="two">${f("firstDueDays", "First monthly payment after (days)", s.firstDueDays, "30", "numeric")}${f("laterDays", "“Pay later” due after (days)", s.laterDays, "14", "numeric")}</div><div id="setPlan" aria-live="polite"></div>`)}
      ${group("credit", `A customer is “Stop” when they owe more than the limit <b>and</b> are that many days late, or have paid late 3 times.`,
        `<div class="two">${f("creditLimit", "Credit limit (GH₵)", s.creditLimit)}${f("lateDays", "Stop credit when late (days)", s.lateDays, "14", "numeric")}</div>
         ${f("payByDays", "Reminders ask to pay within (days)", s.payByDays, "3", "numeric")}
         <label class="field"><span>Usual reminder language (each customer can have their own)</span><select name="reminderLang">${LANGS.map(([k, v]) => `<option value="${k}" ${s.reminderLang === k ? "selected" : ""}>${v}</option>`).join("")}</select></label><div id="setStop" aria-live="polite"></div>`)}
      ${group("stock", "Used for new items and the “When to reorder” calculator.",
        `${f("reorderAtDefault", "Warn me when an item is down to", s.reorderAtDefault, "5", "numeric")}
         <div class="two">${f("tripCost", "One restock trip costs (GH₵)", s.tripCost, "40")}${f("leadDays", "Days for stock to arrive", s.leadDays, "3", "numeric")}</div>`)}
      ${group("look", "", seg("theme", [["dark", "Dark"], ["light", "Light"]], s.theme === "light" ? "light" : "dark"))}
    ${group("lock", s.pin ? "The app asks for the PIN when it opens, and again after it has been out of sight for a while. Refreshing the page doesn't ask again. Give the PIN only to people you trust with the book." : "Ask for a PIN when the app opens, so nobody can read or change the book without it.",
      s.pin ? `<label class="field"><span>Lock again after</span><select name="lockAfter">${[[0, "Straight away"], [60, "1 minute"], [300, "5 minutes"], [900, "15 minutes"]].map(([v, t]) => `<option value="${v}" ${(s.lockAfter ?? 60) === v ? "selected" : ""}>${t}</option>`).join("")}</select></label>
        <div class="two"><button class="btn" type="button" id="pinChange">Change PIN</button><button class="btn ghost danger" type="button" id="pinOff">Turn off</button></div>
        <p class="hint">Forgot the PIN? It can't be reset from here. Clear Akontaa's data in your phone's settings, then restore your last backup.</p>`
      : `<button class="btn pri" type="button" id="pinOn">Set a PIN</button>`)}
    ${group("backup", `${lb}. ${sync.state().on ? "Your online copy doesn't include photos." : "Your records live only on this phone."} Save a backup file every week and keep it somewhere safe, such as your own WhatsApp chat.`,
      `<div class="two"><button class="btn" type="button" id="exp">Save backup</button><label class="btn" for="imp">Restore</label></div><input type="file" id="imp" hidden>
      <div class="tierow">${book(s, s.backupLock ? 1 : 0)}<div><b>${s.backupLock ? "Tied with a password" : "No password yet"}</b><p>${s.backupLock ? "Only someone with the password can open your backup files." : "Anyone who gets a backup file can read your customers and what they owe."}</p>
        <div class="pills"><button class="pillbtn sm${s.backupLock ? "" : " pri"}" type="button" id="tieSet">${s.backupLock ? "Change" : "Set a password"}</button>${s.backupLock ? `<button class="pillbtn sm" type="button" id="tieOff">Remove</button>` : ""}</div></div></div>
      <p class="hint">${safe ? "This phone has agreed not to clear Akontaa's records when it runs low on space." : "This phone may clear website data when it runs low on space. Adding Akontaa to your home screen helps it keep your records."} Home reminds you when your last backup is ${BACKUP_EVERY} days old.</p>`)}
    ${group("data", `${keep ? "Saved on this phone." : "This browser can't save data here, so nothing will be kept after you close it."} ${sync.state().on ? "Your records are also copied online." : "Akontaa never sends your records anywhere."}`,
      `<button class="btn ghost" type="button" id="sample2">Load a sample shop</button><button class="btn ghost danger" type="button" id="wipe">Delete everything</button>`)}`;
  const now = { online: account.summary(), shop: s.shopName || s.ownerName || "Add your name", prices: `${pc("targetMargin")}% profit`, sales: `${s.defaultCount} ${s.planEvery === "week" ? "weekly" : "monthly"}`,
    credit: ghs(s.creditLimit), stock: `Warn at ${s.reorderAtDefault}`, look: s.theme === "light" ? "Off" : "On", backup: s.lastBackup ? nice(s.lastBackup.slice(0, 10)) : "None yet", lock: s.pin ? "On" : "Off" };
  const g = G[open] && SECTIONS.flatMap(([, rows]) => rows).find(([id]) => id === open);
  if (!g) return `<header class="lt"><div><h1>Settings</h1></div></header>
    <a class="shopsign" href="#/settings/shop" aria-label="${esc(s.shopName || "Your shop")}: change shop details"><canvas width="0" height="0" aria-hidden="true"></canvas></a>
    <div class="setgrid">${SECTIONS.map(([title, rows], i) => `<section class="setsec" aria-labelledby="set${i}"><h2 id="set${i}">${title}</h2>${rows.map((r) => setRow(r, s, now)).join("")}</section>`).join("")}</div>`;
  return `<div class="top"><a class="iconbtn" href="#/settings" aria-label="Back to settings">${ico("back")}</a><h1>${g[1]}</h1></div>
    <form id="setf" novalidate>${G[open]}</form>`;
}
// the boxes on Your shop, and what was in them when they were last saved
const SHOP = ["ownerName", "shopName", "phone", "area", "momo"];
let shopBefore = "";
const shopTyped = () => { const f = $("#setf"); return f?.shopName ? Object.fromEntries(SHOP.filter((k) => f[k]).map((k) => [k, tidy(f[k].value)])) : null; };
const shopChanged = () => { const v = shopTyped(); return !!v && JSON.stringify(v) !== shopBefore; };
async function saveShop(v) {
  const s = await db.settings(); await db.patchSettings(v); shopBefore = JSON.stringify(v);
  const names = { ownerName: "Your name", shopName: "Shop name", phone: "Phone number", area: "Town or area", momo: "MoMo number" };
  for (const k of Object.keys(v)) if ((s[k] || "") !== v[k]) db.logChange("Setting changed", `${names[k]}: ${s[k] || "none"} → ${v[k] || "none"}`);
}
// an example under the boxes, written out like a sum in the account book
const worked = (title, rows) => `<div class="worked"><h2>${title}</h2>${rows.map(([a, b]) => `<p class="led"><b>${a}</b><i aria-hidden="true"></i><em>${b}</em></p>`).join("")}</div>`;
// the shop itself at the top of Settings, painted with its own name and cloth. It stands still, and Settings works without it
async function paintShop() {
  const el = $(".shopsign canvas"); if (!el) return;
  try { const s = await db.settings(), { front } = await import("./front.js"); if (el.isConnected) front(el, { up: 1, name: s.shopName || "" }); } catch { el.parentElement?.remove(); }
}
function mountSettings(m) {
  paintShop();
  if (m?.[1] === "online") return account.mountOnline();
  $("#tourRow")?.addEventListener("click", startTour);
  $("#reportBtn")?.addEventListener("click", reportProblemSheet);
  $("#pinOn")?.addEventListener("click", async () => { if (await setPinFlow()) { toast("PIN set"); render(); } });
  $("#pinChange")?.addEventListener("click", async () => { if (!(await askCurrent("Change PIN"))) return; if (await setPinFlow()) { db.logChange("PIN changed", "A new PIN was set"); toast("PIN changed"); render(); } });
  $("#pinOff")?.addEventListener("click", async () => {
    if (!(await askCurrent("Turn off the PIN"))) return;
    await db.patchSettings({ pin: null }); db.logChange("PIN lock turned off", "The app no longer asks for a PIN"); toast("PIN turned off"); render();
  });
  $("#darkToggle")?.addEventListener("change", async (e) => {
    const theme = e.target.checked ? "dark" : "light";
    applyTheme(theme); $("#lookSub").textContent = theme === "light" ? "Off" : "On";
    await db.patchSettings({ theme });
  });
  const form = $("#setf");
  if (!form) return;
  // Your shop has one Save button for all its boxes; on the other pages every field saves itself
  form.addEventListener("submit", once(async () => {
    const v = shopTyped(); if (!v) return;
    await saveShop(v); toast("Shop details saved");
  }));
  if (form.shopName) shopBefore = JSON.stringify(shopTyped());
  // the two percentages change every price check: show what they mean as you type
  const live = () => {
    const tm = num(form.targetMargin.value) / 100, yr = num(form.yearlyRate.value) / 100, box = $("#setLive");
    if (!(tm >= 0 && tm <= 5) || !(yr >= 0 && yr <= 2)) { box.innerHTML = `<p class="err">Enter percentages between 0 and 500.</p>`; return; }
    const cash = lowestSafePrice({ cost: 1000, targetMargin: tm, deposit: 0, count: 0, yearlyRate: yr });
    const plan = lowestSafePrice({ cost: 1000, targetMargin: tm, deposit: 200, count: 4, yearlyRate: yr });
    box.innerHTML = worked("The lowest safe price for something that cost you GH₵1,000", [["Paid in full", ghs(cash.answer)], ["GH₵200 down, then 4 months", ghs(plan.answer)], ["What the waiting costs you", ghs(plan.stats["Cost of waiting"])]]);
  };
  // a new sale and the credit rule, worked out the same way
  const plan = async () => {
    const s = await db.settings(), box = $("#setPlan"), week = s.planEvery === "week"; if (!box) return;
    const rows = instalmentPlan({ price: 1000, deposit: 0, count: s.defaultCount, every: s.planEvery, firstDue: addDays(todayISO(), week ? 7 : s.firstDueDays) }).table;
    box.innerHTML = worked("GH₵1,000 sold today would be paid", [...rows.slice(0, 4).map((r) => [nice(r.due), ghs(r.amount)]), ...(rows.length > 4 ? [[`and ${rows.length - 4} more, until ${nice(rows.at(-1).due)}`, ""]] : [])]);
  };
  const stops = async () => {
    const d = await load(), s = d.settings, box = $("#setStop"); if (!box || !d.customers.length) return;
    const at = [0, 0, 0]; d.customers.forEach((c) => { const cs = customerState(c, d.sales, d.payments, d.today); at[E.creditRule({ owed: cs.balance, daysLate: cs.daysLate, timesLate: cs.states.reduce((t, x) => t + x.timesLate, 0), limit: s.creditLimit, lateDays: s.lateDays }).answer]++; });
    box.innerHTML = worked("Your customers by this rule today", [["OK to sell on credit", at[0]], ["Careful", at[1]], ["Stop", at[2]]]);
  };
  plan(); stops();
  if (form.targetMargin) { live(); form.targetMargin.addEventListener("input", live); form.yearlyRate.addEventListener("input", live); }
  const save = async (name, value, label) => {
    const s = await db.settings(), was = s[name];
    try { await db.patchSettings({ [name]: value }); } catch (e) { return failed(e); }
    toast("Saved"); plan(); stops();
    if (String(was) !== String(value)) db.logChange("Setting changed", `${label || name}: ${was ?? "none"} → ${value}`);
  };
  const labelOf = (el) => el.closest(".field")?.querySelector("span")?.textContent || el.name;
  form.addEventListener("change", (e) => {
    const el = e.target, name = el.name; if (!name || SHOP.includes(name)) return;
    const field = el.closest(".field"); field?.classList.remove("bad");
    if (SET_NUM[name]) {
      const [lo, hi, div] = SET_NUM[name], v = num(el.value);
      if (!(v >= lo && v <= hi)) { field?.classList.add("bad"); toast("That number doesn't look right"); return; }
      save(name, div === 100 ? v / 100 : name === "creditLimit" || name === "tripCost" ? v : Math.round(v), labelOf(el));
    } else save(name, el.value.trim(), labelOf(el));
  });
  form.querySelectorAll("[data-seg] button").forEach((b) => b.addEventListener("click", () => {
    const g = b.closest("[data-seg]"), name = g.dataset.seg;
    g.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", x === b));
    if (name === "theme") applyTheme(b.dataset.v);
    save(name, b.dataset.v);
  }));
  $("#exp")?.addEventListener("click", once(async () => { if (await saveBackup()) { toast("Backup saved"); render(); } }));
  $("#tieSet")?.addEventListener("click", async () => { if (await tieSheet({ change: true })) { toast("Backups now need the password"); render(); } });
  $("#tieOff")?.addEventListener("click", async () => {
    if (!(await ask("Remove the backup password?", "New backup files will open for anyone who gets them. Files you saved before still need the password.", "Remove"))) return;
    await db.patchSettings({ backupLock: null, backupOpen: true }); await db.logChange("Backup password removed", "New backup files open without a password"); toast("Password removed"); render();
  });
  $("#imp")?.addEventListener("change", async (e) => {
    const file = e.target.files[0]; e.target.value = ""; if (file) restoreSheet(file).finally(working($('label[for="imp"]')));
  });
  $("#sample2")?.addEventListener("click", once(async () => { await sampleShop("Sample shop loaded"); location.hash = "#/"; return true; }));
  $("#wipe")?.addEventListener("click", once(async () => {
    if (!(await ask("Delete everything?", `Every customer, sale, payment and stock item on this phone will go${sync.state().on ? ", and from your online copy and other phones too" : ""}. This can't be undone, so save a backup first.`, "Delete everything"))) return;
    await db.batch(["customers", "sales", "payments", "items", "history"].map((st) => [st, "clear"]));
    draft = null; keepDraft();
    await db.logChange("Everything deleted", "All customers, sales, payments and stock on this phone");
    toast("Everything deleted"); location.hash = "#/";
    return true;
  }));
}

// A clearly-labelled sample shop, so people can try Akontaa before typing their own records
async function sampleShop(msg) {
  const before = await db.exportAll();
  await loadSample(); db.logChange("Sample shop loaded", "Made-up customers and stock to try the app");
  toast(msg, "Undo", async () => { await db.importAll(before); toast("Sample shop removed"); render(); });
}
async function loadSample() {
  // loading it again replaces the old sample (and its payments) instead of adding a second copy
  const changes = [], add = (st, v) => changes.push([st, "put", v]), sales = await db.all("sales"), real = sales.filter((x) => !x.sample);
  const old = new Set(sales.filter((x) => x.sample).map((x) => x.id)), kept = { customers: [], items: [] };
  for (const id of old) changes.push(["sales", "del", id]);
  for (const p of await db.all("payments")) if (p.sample || old.has(p.saleId)) changes.push(["payments", "del", p.id]);
  // sample customers and items that real sales have used stay: they belong to the shop now
  for (const r of await db.all("customers")) r.sample && !real.some((s) => s.customerId === r.id) ? changes.push(["customers", "del", r.id]) : kept.customers.push(r);
  for (const r of await db.all("items")) r.sample && !real.some((s) => s.itemId === r.id) ? changes.push(["items", "del", r.id]) : kept.items.push(r);
  const t = todayISO(), d = (n) => addDays(t, n);
  // 021 is not a mobile prefix in Ghana, so a sample reminder can't reach a real person
  const people = [["Kwame Mensah", "0210000001", "Madina"], ["Efua Asante", "0210000002", "Adenta"], ["Yaw Boateng", "0210000003", "Madina"], ["Abena Owusu", "0210000004", "Legon"],
    ["Ama Serwaa", "0210000005", "Dome"], ["Kofi Asare", "0210000006", "Adenta"]];
  const ids = [];
  for (const [name, phone, area] of people) { const have = kept.customers.find((c) => sameName(c.name, name)); if (have) { ids.push(have.id); continue; } const id = db.uid(); ids.push(id); add("customers", { id, name, phone, area, createdAt: Date.now(), sample: true }); }
  const mk = (ci, item, cost, price, deposit, soldOffset, count, paidRows, lateBy = 0) => {
    const soldOn = d(soldOffset), plan = instalmentPlan({ price, deposit, count, firstDue: addDays(soldOn, 30) }).table;
    const sale = { id: db.uid(), customerId: ids[ci], item, cost, price, deposit, soldOn, how: "plan", plan, createdAt: Date.now(), sample: true };
    add("sales", sale);
    if (deposit) add("payments", { id: db.uid(), saleId: sale.id, customerId: ids[ci], amount: deposit, paidOn: soldOn, method: "At sale", kind: "deposit-at-sale", createdAt: Date.now(), sample: true });
    for (let k = 0; k < paidRows; k++) add("payments", { id: db.uid(), saleId: sale.id, customerId: ids[ci], amount: plan[k].amount, paidOn: addDays(plan[k].due, k === paidRows - 1 ? lateBy : 0), method: "MoMo", createdAt: Date.now() + k, sample: true });
  };
  mk(0, "Tecno Spark 20", 1300, 1500, 300, -69, 4, 1, 0);
  mk(1, "Fridge", 2100, 2500, 500, -58, 8, 1, 0);
  mk(2, "Earbuds", 180, 240, 0, -27, 2, 0);
  mk(3, "Samsung A15", 1450, 1700, 400, -12, 4, 0);
  // Ama paid two blender instalments, each smaller and later than the last; Kofi pays on time
  const soldA = d(-95), planA = instalmentPlan({ price: 600, deposit: 100, count: 4, firstDue: addDays(soldA, 15) }).table;
  const blender = { id: db.uid(), customerId: ids[4], item: "Blender", cost: 430, price: 600, deposit: 100, soldOn: soldA, how: "plan", plan: planA, createdAt: Date.now(), sample: true };
  blender.reminders = [[0, 9], [1, 17], [2, 4]].map(([k, late]) => ({ on: addDays(planA[k].due, late), key: "firm" }));
  add("sales", blender);
  add("payments", { id: db.uid(), saleId: blender.id, customerId: ids[4], amount: 100, paidOn: soldA, method: "At sale", kind: "deposit-at-sale", createdAt: Date.now(), sample: true });
  for (const [k, amt, late] of [[0, 125, 12], [1, 90, 20], [2, 60, 8]]) add("payments", { id: db.uid(), saleId: blender.id, customerId: ids[4], amount: amt, paidOn: addDays(planA[k].due, late), method: "MoMo", createdAt: Date.now() + k, sample: true });
  mk(5, "Speaker", 260, 340, 40, -75, 3, 2, 0);
  for (const [name, cost, price, qty, reorderAt] of [["Tecno Spark 20", 1300, 1500, 2, 1], ["Samsung A15", 1450, 1700, 3, 1], ["Fridge", 2100, 2500, 1, 0], ["Earbuds", 180, 240, 6, 2],
    ["Phone case", 15, 35, 25, 8], ["Charger", 45, 70, 4, 5], ["Blender", 430, 600, 2, 1], ["Speaker", 260, 340, 1, 1]])
    if (!findItem(kept.items, name)) add("items", { id: db.uid(), name, cost, price, qty, reorderAt, createdAt: Date.now(), sample: true });
  // everyday cash sales over the last eight weeks
  const cash = [[0, "Phone case", 15, 35, -60], [0, "Charger", 45, 70, -55], [3, "Phone case", 15, 35, -10], [3, "Charger", 45, 70, -9], [1, "Charger", 45, 70, -40],
    [5, "Earbuds", 180, 240, -50], [4, "Phone case", 15, 35, -45], [5, "Charger", 45, 70, -30], [4, "Earbuds", 180, 240, -20], [5, "Phone case", 15, 35, -16],
    [2, "Charger", 45, 70, -5], [1, "Phone case", 15, 35, -2], [4, "Charger", 45, 70, -33], [0, "Earbuds", 180, 240, -24]];
  for (const [ci, item, cost, price, off] of cash) {
    const sale = { id: db.uid(), customerId: ids[ci], item, cost, price, deposit: 0, soldOn: d(off), how: "full", plan: [], createdAt: Date.now(), sample: true };
    add("sales", sale);
    add("payments", { id: db.uid(), saleId: sale.id, customerId: ids[ci], amount: price, paidOn: sale.soldOn, method: "Cash", kind: "full-at-sale", createdAt: Date.now(), sample: true });
  }
  await db.batch(changes);
}

// "Up next": the most urgent customer, always one tap away (like a mini player)
async function upNext(hash) {
  const bar = $("#upnext"); if (!bar) return;
  const hide = () => { bar.hidden = true; document.body.classList.remove("has-upnext"); };
  if (hash !== "#/customers") { hide(); return; } // Home already starts with who to chase
  const data = await load(), c = overview(data, data.today).chase[0];
  if (!c) { hide(); return; }
  const late = c.status === "late";
  bar.innerHTML = `<a class="un-main" href="#/customer/${esc(c.customer.id)}">${custTile(c, "sm")}<span class="t"><small>Up next</small><b>${esc(c.customer.name)}</b><small class="${late ? "late" : "soon"}">${late ? ghs(c.lateAmount) + " · " + daysLate(c.daysLate) : ghs(c.worst.next.amount - c.worst.next.paid) + " · due " + nice(c.worst.next.due)}</small></span></a>
    ${late ? `<a class="un-btn" href="#/remind/${esc(c.worst.sale.id)}" aria-label="Remind ${esc(c.customer.name)}">${ico("wa")}</a>` : `<button class="un-btn" id="unPay" aria-label="Record payment">${ico("cash")}</button>`}`;
  bar.hidden = false; document.body.classList.add("has-upnext");
  $("#unPay")?.addEventListener("click", () => paySheet(c.customer.id));
}

// ---------- router ----------
const sync = makeSync(db, online);
const account = accountScreens({ db, sync, online, esc, ico, $, tidy, toast, ask, once, render: () => render(), startTour });
const routes = [
  ...account.routes,
  [/^#\/?$/, "home", () => home(), mountHome],
  [/^#\/customers$/, "customers", () => customers(), mountCustomers],
  [/^#\/customer\/([\w-]+)$/, "customers", (m) => customer(m[1]), (m) => mountCustomer(m[1])],
  [/^#\/sale\/new(?:\?(.*))?$/, "sale", (m) => newSale(new URLSearchParams(m[1] || "")), async () => mountNewSale(await db.settings())],
  [/^#\/remind\/([\w-]+)$/, "customers", (m) => remind(m[1]), (m) => mountRemind(m[1])],
  [/^#\/reminders$/, "home", () => reminders(), mountReminders],
  [/^#\/insights$/, "insights", () => insights(), mountInsights],
  [/^#\/stock$/, "stock", () => stock(), mountStock],
  [/^#\/settings(?:\/(\w+))?$/, "settings", (m) => settingsView(m[1]), mountSettings],
  [/^#\/history$/, "settings", () => historyView(), null],
  [/^#\/report$/, "insights", () => reportView(), mountReport],
  [/^#\/privacy$/, "open", () => privacyView(), mountReading],
  [/^#\/terms$/, "open", () => termsView(), mountReading],
];
// The screen someone is on, kept so that a phone that closes Akontaa in the background can bring them back to it
const BACK_WITHIN = 30 * 60000;
const keepPlace = () => { try { localStorage.setItem(named("akonta-place"), JSON.stringify({ hash: location.hash, at: Date.now() })); } catch {} };
function backToPlace() {
  if (location.hash) return;
  try {
    const p = JSON.parse(localStorage.getItem(named("akonta-place")));
    if (p?.hash && (Date.now() - p.at < BACK_WITHIN || (p.hash.startsWith("#/sale/new") && typed()))) history.replaceState(null, "", p.hash);
  } catch {}
}
let lastRoute = "", shownDay = "", turn = 0, newVersion = false;
// nothing half typed and no box open: a good moment to redraw or reload
const quiet = () => !sheet.open && !document.querySelector(".askbox,.pinpad,.tour,.toast") && !(location.hash.startsWith("#/sale/new") && typed()) && !shopChanged()
  && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) && !document.activeElement?.isContentEditable;
// how far into the book a page is: a tab is 1, a page opened from it is 2
const deep = (hash) => (/^#\/(customer\/|remind|settings\/|history|report|sale\/)/.test(hash) ? 2 : 1);
async function render() {
  const mine = ++turn; // if another page is asked for while this one loads, this one stops
  const hash = location.hash || "#/";
  let match = null, route = null;
  for (const r of routes) { const m = hash.match(r[0]); if (m) { match = m; route = r; break; } }
  if (!match) { location.hash = "#/"; return; }
  if (route[1] !== "gate" && route[1] !== "open" && await account.locked()) { location.hash = "#/welcome"; return; }
  if (!hash.startsWith("#/remind")) tone = null;
  let html, broken = false;
  // most pages are made from what is on the phone; the few that ask the internet first say so along the top
  const slow = setTimeout(() => { if (mine === turn) document.body.classList.add("fetching"); }, SOON);
  try { html = await route[2](match); }
  catch (e) { // one page failing must not leave a blank app
    console.error(e); broken = true;
    html = `<div class="top"><a class="iconbtn" href="#/" aria-label="Back">${ico("back")}</a><h1>This page didn't open</h1></div><div class="empty">Your records are still on this phone. Close Akontaa and open it again. If it keeps happening, use “Report a problem” in Settings.</div>`;
  }
  finally { clearTimeout(slow); if (mine === turn) document.body.classList.remove("fetching"); }
  if (mine !== turn || !html) return; // an empty page means: go to another one instead
  shownDay = todayISO(); keepPlace();
  const changed = hash !== lastRoute, turned = deep(hash) - deep(lastRoute);
  const before = lastRoute;
  document.documentElement.dataset.turn = !lastRoute || !turned ? "" : turned > 0 ? "on" : "back";
  if (route[1] === "gate") readFrom = hash; lastRoute = hash;
  // the cloth of a customer on this page, if it can be seen
  const clothOf = (to) => [...view.querySelectorAll(`a[href="${to}"] .loom`)].find((el) => { const b = el.getBoundingClientRect(); return b.width && b.bottom > 0 && b.top < innerHeight; });
  const swap = () => { document.body.classList.toggle("gated", route[1] === "gate"); document.body.classList.remove("reading"); view.innerHTML = `<div class="${changed ? "view" : ""}">${html}</div>`; view.dataset.screen = hash.startsWith("#/customer/") ? "album" : route[1]; };
  // smooth page change where the browser supports it (cheap: the browser does the animation)
  if (changed && document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    // a quick second tap skips the first animation; that's fine, so don't let it surface as an error
    // the cloth that was tapped travels to the customer's page, and back again
    const isCust = (h) => h.startsWith("#/customer/"), from = isCust(hash) ? clothOf(hash) : isCust(before) ? view.querySelector(".saleloom .loom, .finished .loom") : null;
    let to = null; if (from) from.style.viewTransitionName = "cloth";
    const vt = document.startViewTransition(() => {
      swap(); scrollTo(0, 0);
      to = !from ? null : isCust(hash) ? view.querySelector(".saleloom .loom, .finished .loom") : clothOf(before);
      if (to) to.style.viewTransitionName = "cloth";
    });
    vt.ready.catch(() => {}); vt.finished.catch(() => {}).then(() => { if (to) to.style.viewTransitionName = ""; });
    await vt.updateCallbackDone.catch(() => {});
    if (mine !== turn) return;
  } else swap();
  await upNext(hash); if (mine !== turn) return;
  weaveAll(document);
  document.querySelectorAll(".tabbar a").forEach((a) => (a.dataset.tab === route[1] ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
  const at = ["home", "customers", "sale", "stock", "insights", "settings"].indexOf(route[1]); if (at >= 0) $(".tabbar").style.setProperty("--at", at);
  if (route[3] && !broken) await route[3](match);
  if (changed) { scrollTo(0, 0); view.focus({ preventScroll: true }); }
}
addEventListener("hashchange", () => {
  // the phone's Back button can change the page under an open box: close the box with it
  if (sheet.open) sheet.close();
  document.querySelectorAll("dialog.askbox").forEach((d) => { d.dispatchEvent(new Event("cancel", { cancelable: true })); d.remove(); });
  // left Your shop without tapping Save: offer it, so nothing typed is lost by accident
  if (shopChanged()) { const v = shopTyped(); toast("Shop details not saved.", "Save", async () => { await saveShop(v); toast("Shop details saved"); render(); }); }
  document.activeElement?.blur?.(); // whatever was being typed belonged to the last page
  if (newVersion && quiet()) { location.reload(); return; }
  render();
});
// anything that failed without its own message (nearly always storage) is still said out loud
addEventListener("unhandledrejection", (e) => { if (e.reason instanceof DOMException && e.reason.name !== "AbortError") failed(e.reason); });
addEventListener("keydown", (e) => { if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && !document.activeElement.isContentEditable) { const q = $("#q"); if (q) { e.preventDefault(); q.focus(); } } });

// ---------- the online copy ----------
function startSyncing() {
  if (!online.ready) return;
  // the line on Home changes by itself; the page is only redrawn when another phone's records arrived
  let drawn = "", first = false;
  sync.onState((st) => {
    const copying = st.busy && !st.last, over = first && !st.busy; first = copying || (first && st.busy);
    if (over && location.hash === "#/settings/online" && quiet()) render(); // the first copy has just finished
    account.progress(st);
    $("#syncline")?.classList.toggle("busy", copying);
    const el = $("#syncline"); if (!el) return;
    const text = account.line(st); if (text === drawn && $("span", el).textContent === text) return;
    drawn = text; $("span", el).textContent = text; el.classList.toggle("wait", !!(st.waiting || st.needsSignIn));
  });
  sync.onNews(() => { if (quiet() && !document.body.classList.contains("gated")) render(); });
  db.onChange(() => sync.soon());
  addEventListener("online", sync.back);
  document.addEventListener("visibilitychange", () => { online.stillHere(); if (!document.hidden) sync.opened(); });
  setInterval(() => { if (!document.hidden) { online.stillHere(); sync.check(); } }, 60000);
  sync.check();
}

(async () => {
  backToPlace();
  applyTheme((await db.settings()).theme);
  // a shop name typed on the website comes along, once, into a book that is still empty (it never leaves this phone)
  try {
    const typed = !named("") && localStorage.getItem("akonta-shop-name");
    if (typed) { localStorage.removeItem("akonta-shop-name"); if (!(await db.settings()).shopName && !(await db.all("customers")).length) await db.patchSettings({ shopName: tidy(typed).slice(0, 60) }); }
  } catch {}
  const kept = await db.settings(); if (kept.pin && !justRefreshed(kept)) lockNow(); else bookOpen = true;
  online.stillHere();
  if (!(await db.persistent())) $("#banner").innerHTML = `<div class="banner">${inPreview ? "Preview mode: this browser can't save data here, so nothing is kept after you close it." : "Akontaa can't save on this phone right now, so nothing you record will be kept. Close it, free some space, then open it again."}</div>`;
  await db.repair().catch(() => {});
  await account.start().catch((e) => console.error(e));
  await render();
  startSyncing();
  if ((await db.all("customers")).length || (await db.all("items")).length) protectStorage();
  if (!(await db.settings()).toured && !/[?&]notour/.test(location.search) && (location.hash === "" || location.hash === "#/")) startTour();
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
    // when a new version takes over, reload once so the phone shows it now, not on the next visit
    const hadOne = !!navigator.serviceWorker.controller; 
    // (never in the middle of typing: then it waits for the next change of page)
    navigator.serviceWorker.addEventListener("controllerchange", () => { if (!hadOne || newVersion) return; newVersion = true; if (quiet()) location.reload(); });
    navigator.serviceWorker.register("sw.js").then((r) => r.update()).catch(() => {});
  }
})();
