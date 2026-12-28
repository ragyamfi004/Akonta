// A shop that used Akontaa before accounts came: its book must move into the new account whole, and never be locked away.
//   node tests/e2e/move.mjs        needs Playwright with Chromium; run it before each release, like shop.mjs
// The online side is tests/preview/online.js, a pretend database kept in the page.
import { createRequire } from "node:module";
import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)("playwright");

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../.."), SHOTS = process.env.SHOTS;
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json" };
async function serve() {
  const net = { accounts: false };
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split("?")[0]); if (p.endsWith("/")) p += "index.html";
    if (p === "/app/js/online.js" && net.accounts) p = "/tests/preview/online.js";
    const file = path.resolve(ROOT, `.${p}`);
    if (!file.startsWith(ROOT + path.sep)) { res.writeHead(403); return res.end("no"); } // only this project's files
    try { const body = fs.readFileSync(file); res.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream", "cache-control": "no-store" }); res.end(body); }
    catch { res.writeHead(404); res.end("no"); }
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  return { net, server, url: `http://127.0.0.1:${server.address().port}/app/` };
}
const EMPTY = JSON.stringify({ shops: [], rows: {}, seq: 0, signedIn: false });
const STORES = ["customers", "items", "sales", "payments", "history"], PHONE_ONLY = ["pin", "backupLock", "backupOpen", "lockAfter", "theme", "toured", "lastBackup", "backupSnooze", "moveSnooze"];
const book = (page) => page.evaluate(async (stores) => { const db = await import("./js/db.js"), out = {}; for (const s of [...stores, "settings"]) out[s] = (await db.all(s)).sort((a, b) => (a.id < b.id ? -1 : 1)); return out; }, STORES);
const online = (page) => page.evaluate(() => { const w = JSON.parse(localStorage.getItem("akonta-pretend-2")); return Object.values(w.rows[w.shops[0].id]).filter((r) => !r.deleted); });
const less = (v, keys) => Object.fromEntries(Object.entries(v).filter(([k, x]) => !keys.includes(k) && x !== undefined));
const go = async (page, hash) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(350); };
const shot = (page, name) => SHOTS && page.waitForTimeout(1500).then(() => page.screenshot({ path: path.join(SHOTS, `${name}.png`) }));

const { net, server, url } = await serve(), browser = await chromium.launch(), errors = [];
// a phone with a real book on today's app: the sample shop, with the "sample" marks taken off
async function oldPhone(view = { width: 390, height: 844 }) {
  const context = await browser.newContext({ viewport: view, serviceWorkers: "block" }), page = await context.newPage();
  page.setDefaultTimeout(8000); page.on("pageerror", (e) => errors.push(e.message));
  net.accounts = false; await page.goto(`${url}?notour`); await page.waitForSelector("#sample"); await page.click("#sample"); await page.waitForSelector("#homeBackup, .actions");
  await page.evaluate(async (empty) => {
    const db = await import("./js/db.js");
    for (const s of ["customers", "items", "sales", "payments"]) for (const v of await db.all(s)) { const { sample, ...real } = v; await db.put(s, real); }
    const [item] = await db.all("items"); await db.put("items", { ...item, photo: "data:image/png;base64,AAAA" });
    await db.patchSettings({ shopName: "Yaa's Electricals", ownerName: "Yaa", momo: "021 000 0000", toured: true, lockAfter: 300 });
    await db.logChange("Setting changed", "Shop name");
    localStorage.setItem("akonta-pretend-2", empty);
  }, EMPTY);
  const before = await book(page);
  net.accounts = true; await page.goto("about:blank"); await page.goto(url); await page.waitForSelector(".actions"); // the release with accounts arrives
  return { page, before, context };
}
async function signUp(page) {
  await go(page, "#/welcome/new"); await page.waitForSelector("[name=fullName]");
  await page.fill("[name=fullName]", "Yaa Boateng"); await page.fill("[name=email]", "yaa@example.com"); await page.fill("[name=password]", "kente-loom-42"); await page.click(".gcheck");
  await page.click("#gForm [type=submit]"); await page.waitForSelector("[name=shopName]");
}
// everything on the phone is online, record by record, and nothing else is
function sameOnline(rows, b) {
  for (const s of STORES) {
    const there = Object.fromEntries(rows.filter((r) => r.store === s).map((r) => [r.id, r]));
    assert.equal(Object.keys(there).length, b[s].length, `${s} online`);
    for (const v of b[s]) { assert.deepEqual(there[v.id].data, less(v, s === "items" ? ["qty", "photo", "photoCredit"] : []), `${s}/${v.id}`); if (s === "items") assert.equal(there[v.id].qty, v.qty, `count of ${v.name}`); }
  }
  const set = rows.find((r) => r.store === "settings").data;
  for (const k of PHONE_ONLY) assert.ok(!(k in set), `${k} was sent`);
}
const checks = {
  "the old book opens without an account, and Home asks to move it": async () => {
    const { page, before } = await oldPhone();
    assert.equal(await page.evaluate(() => location.hash.replace("#/", "")), ""); await page.waitForSelector("#homeMove"); await shot(page, "1-home");
    for (const h of ["#/customers", "#/settings", "#/insights"]) { await go(page, h); assert.equal(await page.evaluate(() => location.hash), h); }
    await go(page, "#/settings/online"); assert.match(await page.textContent(".lead"), /only on this phone/); await shot(page, "2-settings");
    await go(page, "#/"); await page.click("#laterMove"); await page.waitForTimeout(400); assert.equal(await page.locator("#homeMove").count(), 0);
    const { settings: a, ...now } = await book(page), { settings: b, ...was } = before; assert.deepEqual(now, was);
  },
  "the whole book moves into the new account, and the phone keeps every record": async () => {
    const { page, before } = await oldPhone();
    await page.click("#homeMove"); await page.waitForSelector(".gbig"); await shot(page, "3-welcome");
    await signUp(page); assert.equal(await page.inputValue("[name=shopName]"), "Yaa's Electricals"); await page.fill("[name=area]", "Madina"); await shot(page, "4-shop");
    await page.click("#gForm [type=submit]"); await page.waitForFunction(() => /whole book is online/.test(document.querySelector("#gMoved")?.textContent || "")); await shot(page, "5-ready");
    const after = await book(page); for (const s of STORES) assert.deepEqual(after[s], before[s], `${s} on the phone`);
    sameOnline(await online(page), after);
    await page.click("#gOpen"); await page.waitForSelector(".actions"); assert.equal(await page.locator("#homeMove").count(), 0); await page.waitForTimeout(600); await shot(page, "6-home-after");
    // a new phone gets the same book, except the stock pictures
    await page.evaluate(() => pretend.newPhone()); await page.waitForSelector(".gbig"); assert.equal((await book(page)).sales.length, 0);
    await go(page, "#/customers"); assert.equal(await page.evaluate(() => location.hash), "#/welcome", "an empty phone needs an account");
    await go(page, "#/welcome/signin"); await page.fill("[name=email]", "yaa@example.com"); await page.fill("[name=password]", "kente-loom-42"); await page.click("#gForm [type=submit]");
    await page.click("[data-bring]"); await page.waitForSelector(".actions");
    const again = await book(page), bare = (v) => v.map((x) => less(x, ["photo", "photoCredit"]));
    for (const s of STORES) assert.deepEqual(bare(again[s]), bare(after[s]), `${s} on the new phone`);
  },
  "the internet goes in the middle of the move: nothing is lost or counted twice": async () => {
    const { page } = await oldPhone(); await signUp(page); await page.fill("[name=area]", "Madina");
    await page.evaluate(() => { const o = MutationObserver, m = new o(() => { if (document.querySelector("#gMoved")) { pretend.internet(false); m.disconnect(); } }); m.observe(document.body, { childList: true, subtree: true }); });
    await page.click("#gForm [type=submit]"); await page.waitForFunction(() => /still to copy/.test(document.querySelector("#gMoved")?.textContent || "")); await shot(page, "7-no-internet");
    await page.click("#gOpen"); await page.waitForSelector(".actions"); // selling goes on
    await page.reload(); await page.waitForSelector(".actions"); // closed and opened again, now with internet
    await page.waitForFunction(() => /Synced/.test(document.querySelector("#syncline")?.textContent || ""), null, { timeout: 40000 });
    sameOnline(await online(page), await book(page));
  },
  "somebody who signs in to an account that already has a book gets both": async () => {
    const { page, before } = await oldPhone();
    await page.evaluate(() => { const w = { shops: [{ id: "s1", name: "Yaa's Electricals", by: "yaa@example.com" }], rows: { s1: { "customers/far": { store: "customers", id: "far", data: { id: "far", name: "Kwesi" }, deleted: false, seq: 1 } } }, seq: 1, signedIn: false, people: { "yaa@example.com": { name: "Yaa Boateng", password: 13 } } }; localStorage.setItem("akonta-pretend-2", JSON.stringify(w)); });
    await page.reload(); await page.waitForSelector(".actions"); await go(page, "#/welcome/signin");
    await page.fill("[name=email]", "yaa@example.com"); await page.fill("[name=password]", "kente-loom-42"); await page.click("#gForm [type=submit]"); await page.waitForSelector("[data-bring]"); assert.match(await page.textContent(".say"), /will be added to it/);
    await page.click("[data-bring]"); await page.waitForSelector(".actions");
    const after = await book(page); assert.equal(after.customers.length, before.customers.length + 1); assert.deepEqual(after.sales, before.sales); sameOnline(await online(page), after);
  },
};
let bad = 0;
for (const [name, fn] of Object.entries(checks)) { try { await fn(); console.log("ok  ", name); } catch (e) { bad++; console.log("FAIL", name, "\n    ", e.message.slice(0, 700)); } }
if (errors.length) { bad++; console.log("page errors:", errors); }
console.log(`${Object.keys(checks).length - bad} of ${Object.keys(checks).length} passed`);
await browser.close(); server.close(); process.exit(bad ? 1 : 0);
