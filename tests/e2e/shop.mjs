// Uses the real app the way a shop does, on a small phone screen, and tries to break it.
//   node tests/e2e/shop.mjs            every check
//   node tests/e2e/shop.mjs restore    only the checks whose name contains "restore"
// Needs Playwright with Chromium. Not part of `pytest`: run it before each release.
import { createRequire } from "node:module";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)("playwright");

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json" };
// a tiny web server that can be made slow, broken, or serve a changed file; each worker has its own
const live = (s) => s.replace("akonta-dev\";", "akonta-test\";"); // like the deployed site, where the version is filled in
async function serve() {
const net = { delay: 0, status: 0, swap: {} };
const server = http.createServer(async (req, res) => {
  let p = decodeURIComponent(req.url.split("?")[0]); if (p.endsWith("/")) p += "index.html"; p = p.replace(/^\/testers\//, "/app/"); // the testers' version is the same files
  if (net.delay) await new Promise((r) => setTimeout(r, net.delay));
  if (net.status) { res.writeHead(net.status, { "content-type": "text/html" }); return res.end("<h1>Data bundle finished</h1>"); }
  try {
    const file = path.resolve(ROOT, "." + p); if (!file.startsWith(ROOT + path.sep)) throw new Error("outside the project");
    let body = fs.readFileSync(file); if (p === "/app/sw.js") body = live(body.toString()); if (net.swap[p]) body = net.swap[p](body.toString());
    res.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream", "cache-control": "max-age=600" }); res.end(body);
  } catch { res.writeHead(404); res.end("no"); }
});
await new Promise((r) => server.listen(0, "localhost", r));
return { net, server, url: `http://localhost:${server.address().port}/app/` };
}

const checks = [];
const check = (name, fn, opts = {}) => checks.push({ name, fn, opts });
const eq = (a, b, what) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${what}: expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`); };
const ok = (v, what) => { if (!v) throw new Error(what); };

const TODAY = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const DAY = (n) => { const d = new Date(TODAY() + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const all = (page, store) => page.evaluate(async (s) => (await import("./js/db.js")).all(s), store);
const put = (page, store, v) => page.evaluate(async ([s, x]) => { await (await import("./js/db.js")).put(s, x); }, [store, v]);
const go = async (page, hash) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(350); };
const again = async (page) => { await page.reload(); await page.waitForSelector("#view h1"); await page.waitForTimeout(200); };
const toStep3 = async (page, who, item, cost, price) => {
  await go(page, "#/sale/new?fresh"); await page.fill("[name=customerName]", who); await page.fill("[name=item]", item); await page.click("#next");
  if (cost !== null) await page.fill("[name=cost]", cost); if (price !== null) await page.fill("[name=price]", price); await page.click("#next");
};
const twice = async (page, sel) => { await page.waitForSelector(sel); return page.evaluate((s) => { const b = document.querySelector(s); b.click(); b.click(); }, sel); };
const kwame = { id: "c1", name: "Kwame Mensah", phone: "0240000000", area: "", createdAt: 1 };
const fridge = (more = {}) => ({ id: "s1", customerId: "c1", itemId: null, item: "Fridge", cost: 800, price: 1000, deposit: 200, soldOn: DAY(-40), how: "plan", every: "month",
  plan: [{ n: 1, due: DAY(-10), amount: 400 }, { n: 2, due: DAY(20), amount: 400 }], createdAt: 1, ...more });
const dep = { id: "p0", saleId: "s1", customerId: "c1", amount: 200, paidOn: DAY(-40), method: "At sale", kind: "deposit-at-sale", createdAt: 1 };
const seed = async (page, more) => { await put(page, "customers", kwame); await put(page, "sales", fridge(more)); await put(page, "payments", dep); await again(page); };

// ---------- records are not lost or miscounted ----------
check("privacy and terms open, and name who to write to", async (page) => {
  for (const h of ["privacy", "terms"]) { await go(page, `#/${h}`); ok((await page.textContent(".prose")).includes("Robert Adjei Gyamfi") && await page.$('.prose a[href^="mailto:"]'), h); }
});
check("the amount owed reads right after its figures roll over", async (page) => {
  await seed(page); const was = await page.textContent("#owed"); await go(page, "#/customer/c1"); await page.click("#pay"); await page.fill("#sheet [name=amount]", "25"); await page.click("#sheet [type=submit]"); await page.waitForTimeout(500);
  await go(page, "#/"); eq([was, await page.textContent("#owed"), await page.locator("#owed .roll").count() > 0], ["800", "775", true], "owed before, after, rolled");
});
check("a payment weaves the customer's cloth on, and the cloth unrolls only for the last one", async (page) => {
  await seed(page); await page.evaluate(() => { window.flips = 0; new MutationObserver((l) => l.forEach((m) => m.addedNodes.forEach((n) => { if (n.classList?.contains("paidfull")) window.flips++; }))).observe(document.body, { childList: true, subtree: true }); });
  const cloth = () => page.evaluate(() => Number(document.querySelector("#view .loom").style.getPropertyValue("--p")));
  const pay = async (amount) => { await page.click("#pay"); await page.fill("#pf [name=amount]", amount); await page.waitForTimeout(80); const said = await page.textContent("#after"); await page.click("#pf [type=submit]"); await page.waitForTimeout(500); return said; };
  await go(page, "#/customer/c1"); const before = await cloth(); ok(before > 0.3 && before < 0.4, "cloth before " + before);
  ok((await pay("400")).includes("400 left"), "what the payment leaves"); eq([(await cloth()).toFixed(2), await page.evaluate(() => window.flips)], ["0.67", 0], "after the first");
  ok((await pay("400")).includes("Paid in full"), "says it is the last"); eq([await cloth(), await page.evaluate(() => window.flips)], [1, 1], "after the last");
  ok((await page.innerText("#view")).includes("cloth is finished"), "finished"); await go(page, "#/"); ok((await page.innerText("#view")).includes("Everybody has paid"), "home");
});
check("a big shop's loom fits a small phone, and every screen stays inside it", async (page) => {
  await page.setViewportSize({ width: 320, height: 640 }); await seed(page);
  await page.evaluate(async () => { const db = await import("./js/db.js"); const [c] = await db.all("customers"), [s] = await db.all("sales"); for (let i = 0; i < 30; i++) { await db.put("customers", { ...c, id: "x" + i, name: "Nana Akosua Agyemang-Prempeh " + i }); await db.put("sales", { ...s, id: "y" + i, customerId: "x" + i, price: 12000 + i }); } }); await again(page);
  eq([await page.locator(".strip").count(), await page.textContent(".strip:last-child b")], [7, "+25"], "strips");
  for (const h of ["#/", "#/customers", "#/customer/x3", "#/stock", "#/insights"]) { await go(page, h); ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), h + " is wider than the phone"); }
});
check("double tap on Save sale records one sale", async (page) => {
  await toStep3(page, "Ama", "Kettle", "100", "150"); await page.click('[data-how="full"]'); await twice(page, "#save"); await page.waitForTimeout(500);
  eq([(await all(page, "sales")).length, (await all(page, "customers")).length, (await all(page, "payments")).length], [1, 1, 1], "sales, customers, payments");
});
check("double tap on Record payment records one payment", async (page) => {
  await seed(page); await go(page, "#/customer/c1"); await page.click("#pay"); await twice(page, "#pf [type=submit]"); await page.waitForTimeout(400);
  eq((await all(page, "payments")).length, 2, "payments (deposit + one)");
});
check("double tap on Add item adds one item", async (page) => {
  await go(page, "#/stock"); await page.click("#addItem"); await page.fill("#itf [name=name]", "Rice"); await page.fill("#itf [name=cost]", "10"); await page.fill("#itf [name=price]", "20"); await page.fill("#itf [name=qty]", "5");
  await twice(page, "#itf [type=submit]"); await page.waitForTimeout(400); eq((await all(page, "items")).length, 1, "items");
});
check("amounts typed with spaces, commas or a cedi sign", async (page) => {
  for (const [typed, want] of [["1 500", 1500], ["1,500", 1500], ["GH₵1,500", 1500], ["12,50", 12.5], ["1,500.50", 1500.5]]) {
    await toStep3(page, "Ama", "Kettle", "", typed); await page.click('[data-how="full"]'); await page.click("#save"); await page.waitForTimeout(300);
    const s = (await all(page, "sales")).sort((a, b) => b.createdAt - a.createdAt)[0]; eq(s?.price, want, `"${typed}"`);
  }
});
check("an amount that isn't a number is refused, not guessed", async (page) => {
  await seed(page); await go(page, "#/customer/c1"); await page.click("#pay"); await page.fill("#pf [name=amount]", "12abc"); await page.click("#pf [type=submit]"); await page.waitForTimeout(200);
  eq((await all(page, "payments")).length, 1, "payments");
});
check("a deposit that isn't a number is refused, not dropped", async (page) => {
  await toStep3(page, "Ama", "Kettle", "100", "150"); await page.fill("[name=deposit]", "fifty"); await page.click("#save"); await page.waitForTimeout(300); eq((await all(page, "sales")).length, 0, "sales");
});
check("a payment can't be dated in the future", async (page) => {
  await seed(page); await go(page, "#/customer/c1");
  for (const d of [DAY(30), DAY(1)]) { await page.click("#pay"); await page.fill("#pf [name=date]", d); await page.click("#pf [type=submit]"); await page.waitForTimeout(200); eq((await all(page, "payments")).length, 1, "payments after " + d); await page.evaluate(() => document.querySelector("#sheet").close()); }
});
check("changing the item changes the price that was filled in for it", async (page) => {
  await put(page, "items", { id: "i1", name: "Phone", cost: 1000, price: 1300, qty: 5, reorderAt: 1 }); await put(page, "items", { id: "i2", name: "Charger", cost: 45, price: 70, qty: 5, reorderAt: 1 });
  await go(page, "#/sale/new?fresh"); await page.fill("[name=customerName]", "Ama"); await page.fill("[name=item]", "Phone"); await page.locator("[name=item]").blur(); await page.waitForTimeout(150);
  await page.fill("[name=item]", "Charger"); await page.locator("[name=item]").blur(); await page.waitForTimeout(150);
  eq([await page.inputValue("[name=cost]"), await page.inputValue("[name=price]")], ["45", "70"], "cost and price");
});
check("a price typed by hand is kept when the item changes", async (page) => {
  await put(page, "items", { id: "i1", name: "Phone", cost: 1000, price: 1300, qty: 5, reorderAt: 1 });
  await go(page, "#/sale/new?fresh"); await page.fill("[name=customerName]", "Ama"); await page.fill("[name=item]", "Other"); await page.click("#next"); await page.fill("[name=price]", "999"); await page.click("#back");
  await page.fill("[name=item]", "Phone"); await page.locator("[name=item]").blur(); await page.waitForTimeout(150); eq(await page.inputValue("[name=price]"), "999", "price");
});
check("deleting a sale only returns stock the sale took", async (page) => {
  await put(page, "items", { id: "i1", name: "Kettle", cost: 100, price: 150, qty: 0, reorderAt: 0 });
  await toStep3(page, "Ama", "Kettle", null, null); await page.click('[data-how="full"]'); await page.click("#save"); await page.waitForTimeout(400);
  await page.click("[data-sale]"); await page.click("#delSale"); await page.click('.askbox [data-a="1"]'); await page.waitForTimeout(300); eq((await all(page, "items"))[0].qty, 0, "stock");
});
check("correcting the item on a sale moves the stock too", async (page) => {
  await put(page, "items", { id: "i1", name: "Phone", cost: 1000, price: 1300, qty: 5, reorderAt: 1 }); await put(page, "items", { id: "i2", name: "Charger", cost: 45, price: 70, qty: 5, reorderAt: 1 });
  await toStep3(page, "Ama", "Phone", null, null); await page.click('[data-how="full"]'); await page.click("#save"); await page.waitForTimeout(400);
  await page.click("[data-sale]"); await page.fill("#esf [name=item]", "Charger"); await page.click("#esf [type=submit]"); await page.waitForTimeout(300);
  const q = async () => Object.fromEntries((await all(page, "items")).map((i) => [i.name, i.qty])); eq(await q(), { Phone: 5, Charger: 4 }, "stock");
  await page.click(".toast button"); await page.waitForTimeout(300); eq(await q(), { Phone: 4, Charger: 5 }, "stock after undo");
});
check("a new sale from a customer's page goes to that customer, even with a shared name", async (page) => {
  await put(page, "customers", kwame); await put(page, "customers", { ...kwame, id: "c2" });
  await go(page, "#/sale/new?c=c2"); await page.fill("[name=item]", "Kettle"); await page.click("#next"); await page.fill("[name=price]", "50"); await page.click("#next"); await page.click('[data-how="full"]'); await page.click("#save"); await page.waitForTimeout(400);
  eq((await all(page, "sales"))[0].customerId, "c2", "customer");
});
check("an extra space in a name doesn't make a second customer", async (page) => {
  await put(page, "customers", kwame); await toStep3(page, "kwame  mensah ", "Kettle", "", "50"); await page.click('[data-how="full"]'); await page.click("#save"); await page.waitForTimeout(400); eq((await all(page, "customers")).length, 1, "customers");
});
check("a full payment that is deleted shows as money owed and gets chased", async (page) => {
  await put(page, "customers", kwame); await put(page, "sales", fridge({ how: "full", deposit: 0, plan: [], soldOn: DAY(-3) })); await again(page);
  ok(/Kwame/.test(await page.locator(".tracks").first().innerText().catch(() => "")), "not under Chase first"); await go(page, "#/customer/c1"); ok(!/Paid in full/.test(await page.innerText("#view")), "says Paid in full");
});
check("pesewas are shown in the big amounts", async (page) => {
  await seed(page, { price: 1000.5, plan: [{ n: 1, due: DAY(-10), amount: 400 }, { n: 2, due: DAY(20), amount: 400.5 }] });
  ok((await page.innerText(".ledger .big")).includes("800.50"), "home: " + await page.innerText(".ledger .big")); await go(page, "#/customer/c1"); ok((await page.innerText(".albumhead .big")).includes("800.50"), "customer page");
});
check("weekly count is kept close when switching to monthly", async (page) => {
  await put(page, "settings", { id: "shop", toured: true, planEvery: "week" }); await toStep3(page, "Ama", "Kettle", "100", "2600"); await page.selectOption("[name=count]", "26"); await page.click('[data-every="month"]'); eq(await page.inputValue("[name=count]"), "12", "payments");
});
check("editing a phone number doesn't change the reminder language", async (page) => {
  await seed(page); await put(page, "settings", { id: "shop", toured: true, reminderLang: "twi" }); await go(page, "#/customer/c1"); await page.click("#editC"); await page.click("#cf [type=submit]"); await page.waitForTimeout(200);
  eq((await all(page, "customers"))[0].lang, "twi", "language");
});

check("the item box lists the shop's stock when empty and narrows while typing", async (page) => {
  for (const [id, name, cost, price] of [["i1", "Samsung A15", 1450, 1700], ["i2", "Phone case", 15, 35], ["i3", "Earphones", 40, 60], ["i4", "Rice", 50, 60]]) await put(page, "items", { id, name, cost, price, qty: 5, reorderAt: 1 });
  await go(page, "#/sale/new?fresh"); await page.fill("[name=customerName]", "Ama"); await page.click("[name=item]"); await page.waitForSelector("#picks button");
  const names = () => page.locator("#picks b").allInnerTexts(); eq(await names(), ["Earphones", "Phone case", "Rice", "Samsung A15"], "empty box");
  await page.locator("[name=item]").pressSequentially("pho"); eq(await names(), ["Phone case", "Earphones"], "typed pho");
  await page.click("#picks button"); await page.waitForTimeout(150); eq([await page.inputValue("[name=item]"), await page.inputValue("[name=cost]"), await page.inputValue("[name=price]"), await page.isHidden("#picks")], ["Phone case", "15", "35", true], "picked");
  await page.fill("[name=item]", "Kettle"); eq(await names(), ["Add “Kettle” to Stock"], "not in stock"); await page.click("#next"); ok(await page.isVisible("[name=price]"), "a new item can't be sold");
});
check("the item list: best sellers first, spelling slips, and adding to stock from a sale", async (page) => {
  await put(page, "customers", kwame); for (const [id, name, qty] of [["i1", "Blender", 5], ["i2", "Charger", 0], ["i3", "Samsung A15", 5], ["i4", "Tecno Spark", 5]]) await put(page, "items", { id, name, cost: 10, price: 20, qty, reorderAt: 1 });
  for (let i = 0; i < 3; i++) await put(page, "sales", fridge({ id: "t" + i, item: "Tecno Spark", itemId: "i4", soldOn: DAY(-2) }));
  await go(page, "#/sale/new?fresh"); await page.fill("[name=customerName]", "Ama"); await page.click("[name=item]"); await page.waitForSelector("#picks button");
  const names = () => page.locator("#picks b").allInnerTexts(); eq(await names(), ["Tecno Spark", "Blender", "Samsung A15", "Charger"], "best sellers first, sold out last");
  await page.fill("[name=item]", "samsnug"); eq((await names())[0], "Samsung A15", "spelling slip"); await page.fill("[name=item]", "a15 sam"); eq(await names(), ["Samsung A15"], "words in any order");
  await page.fill("[name=item]", "Kettle"); await page.click("#pickAdd"); eq(await page.inputValue("#itf [name=name]"), "Kettle", "name in the box"); await page.fill("#itf [name=cost]", "100"); await page.fill("#itf [name=price]", "150"); await page.fill("#itf [name=qty]", "4"); await page.click("#itf [type=submit]"); await page.waitForTimeout(300);
  await page.click("#next"); eq([await page.inputValue("[name=cost]"), await page.inputValue("[name=price]")], ["100", "150"], "filled in"); await page.click("#next"); await page.click('[data-how="full"]'); await page.click("#save"); await page.waitForTimeout(400);
  eq((await all(page, "items")).find((i) => i.name === "Kettle").qty, 3, "stock after the sale");
});
check("the customer list: last buyer first, what they owe, and on to the item", async (page) => {
  await seed(page); await put(page, "customers", { ...kwame, id: "c2", name: "Ama Serwaa" }); await put(page, "sales", fridge({ id: "s2", customerId: "c2", soldOn: DAY(-1) }));
  await go(page, "#/sale/new?fresh"); await page.click("[name=customerName]"); await page.waitForSelector("#whoPicks button");
  const names = () => page.locator("#whoPicks b").allInnerTexts(); eq(await names(), ["Ama Serwaa", "Kwame Mensah"], "last buyer first"); eq(await page.locator("datalist").count(), 0, "browser lists");
  await page.fill("[name=customerName]", "kwmae"); eq(await names(), ["Kwame Mensah"], "spelling slip"); ok(/800/.test(await page.innerText("#whoPicks")), "what they owe");
  await page.click("#whoPicks button"); await page.waitForTimeout(200); eq([await page.inputValue("[name=customerName]"), await page.isHidden("#whoPicks"), await page.evaluate(() => document.activeElement.name)], ["Kwame Mensah", true, "item"], "picked");
  await page.fill("[name=customerName]", "Zed"); ok(/new customer/.test(await page.innerText("#whoPicks")), "new customer note");
});
const lock = async (page) => { // out of sight for longer than the lock time
  await page.evaluate(async () => { const now = Date.now; const set = (v) => Object.defineProperty(document, "hidden", { configurable: true, get: () => v });
    set(true); document.dispatchEvent(new Event("visibilitychange")); Date.now = () => now() + 120000; set(false); document.dispatchEvent(new Event("visibilitychange")); await new Promise((r) => setTimeout(r, 200)); Date.now = now; delete document.hidden; });
  await page.waitForSelector(".pinpad");
};
const setPin = async (page) => { await go(page, "#/settings/lock"); await page.click("#pinOn"); for (const d of "27182718") { await page.click(`.pinpad >> nth=-1 >> [data-k="${d}"]`); await page.waitForTimeout(70); } await page.waitForTimeout(500); };
const unlock = async (page) => { for (const d of "2718") await page.click(`[data-k="${d}"]`); await page.waitForSelector(".pinpad", { state: "detached" }); };
check("PIN: unlocking brings back the screen and what was half typed", async (page) => {
  await seed(page); await setPin(page); await go(page, "#/customer/c1"); await page.click("#pay"); await page.fill("#pf [name=amount]", "123");
  await lock(page); await page.keyboard.press("Escape"); await page.keyboard.press("Escape"); await page.keyboard.press("Escape"); await page.waitForTimeout(100); ok(await page.locator(".pinpad").isVisible(), "Back got past the lock");
  await unlock(page); eq(await page.inputValue("#pf [name=amount]"), "123", "amount"); await page.click("#pf [type=submit]"); await page.waitForTimeout(300); eq((await all(page, "payments")).length, 2, "payments");
});
const padShows = async (page) => { await page.reload(); await page.waitForSelector("#view h1"); await page.waitForTimeout(400); return page.locator(".pinpad").count().then((n) => n > 0); };
check("PIN: refreshing doesn't ask again, not even when set to lock straight away", async (page) => {
  await seed(page); await setPin(page); await go(page, "#/customer/c1"); eq([await padShows(page), await padShows(page), page.url().split("#")[1]], [false, false, "/customer/c1"], "asked, asked again, page");
  await page.evaluate(async () => (await import("./js/db.js")).patchSettings({ lockAfter: 0 })); eq([await padShows(page), await padShows(page)], [false, false], "straight away");
});
check("PIN: refreshing the PIN screen never opens the book", async (page) => {
  await seed(page); await setPin(page); await lock(page); eq([await padShows(page), await padShows(page)], [true, true], "still locked"); await page.reload({ waitUntil: "commit" }); eq(await padShows(page), true, "two quick refreshes");
  await unlock(page); eq(await padShows(page), false, "after the PIN");
});
check("PIN: still asked for in a new window, and after being away and coming back by a refresh", async (page, ctx) => {
  await seed(page); await setPin(page); await again(page);
  const p2 = await ctx.newPage(); await p2.goto(page.url()); await p2.waitForSelector(".pinpad"); await p2.close();
  // the phone dropped the page while it was out of sight: the note is from when it was last looked at
  await page.evaluate(() => { const now = Date.now; Date.now = () => now() - 61000; Object.defineProperty(document, "hidden", { configurable: true, get: () => true }); document.dispatchEvent(new Event("visibilitychange")); }); eq(await padShows(page), true, "away for over a minute");
});
check("PIN: a phone that closed the app comes back to the same step of the sale", async (page, ctx) => {
  await setPin(page); await toStep3(page, "Ama", "Kettle", "100", "150"); await page.fill("[name=deposit]", "40"); await page.close();
  const p2 = await ctx.newPage(); await p2.goto(page.url().split("#")[0]); await p2.waitForSelector(".pinpad"); await unlock(p2); await p2.waitForSelector("[name=deposit]");
  eq([await p2.inputValue("[name=deposit]"), await p2.isVisible("#save")], ["40", true], "deposit and step"); await p2.click("#save"); await p2.waitForTimeout(400); eq((await all(p2, "sales"))[0].item, "Kettle", "sale"); await p2.close();
});
check("weekly and monthly each remember their own choices", async (page) => {
  await toStep3(page, "Ama", "Kettle", "100", "600"); await page.click('[data-every="week"]'); await page.selectOption("[name=count]", "16"); await page.fill("[name=firstDue]", DAY(3));
  await page.click('[data-every="month"]'); await page.selectOption("[name=count]", "5"); await page.click('[data-every="week"]'); eq([await page.inputValue("[name=count]"), await page.inputValue("[name=firstDue]")], ["16", DAY(3)], "weekly");
  await page.click('[data-every="month"]'); eq(await page.inputValue("[name=count]"), "5", "monthly");
});
check("a tiny amount can't be split into payments of nothing", async (page) => {
  await toStep3(page, "Ama", "Sweet", "", "0.05"); await page.selectOption("[name=count]", "6"); await page.click("#save"); await page.waitForTimeout(300); eq((await all(page, "sales")).length, 0, "sales"); eq((await all(page, "customers")).length, 0, "customers");
  await page.selectOption("[name=count]", "1"); await page.click("#save"); await page.waitForTimeout(400); eq((await all(page, "sales"))[0].plan.map((r) => r.amount), [0.05], "plan");
});
check("tapping again while a page closes does no harm", async (page) => {
  await go(page, "#/sale/new?fresh"); await page.fill("[name=customerName]", "Ama"); await page.evaluate(() => { document.querySelector("#close").click(); document.querySelector("#next").click(); document.querySelector("[name=item]").dispatchEvent(new Event("input", { bubbles: true })); }); await page.waitForTimeout(300);
});
check("Settings is in sections, and every row opens something", async (page) => {
  await go(page, "#/settings"); eq(await page.locator(".setsec h2").allInnerTexts(), ["Your shop", "Selling", "Safety and records", "This app", "Help and rules"], "sections");
  const rows = await page.locator(".setsec a.li").evaluateAll((l) => l.map((a) => [a.getAttribute("href"), a.querySelector("b").textContent])); eq(rows.length, 11, "rows that open a page");
  for (const [href, name] of rows) { await go(page, "#/settings"); await page.click(`.setsec a[href="${href}"]`); await page.waitForTimeout(350); ok((await page.innerText("#view h1")).startsWith(name), `${name} opened ${await page.innerText("#view h1")}`); }
  await go(page, "#/settings"); await page.click(".setsec .switch"); await page.waitForTimeout(200); eq([await page.innerText("#lookSub"), await page.getAttribute("html", "data-theme")], ["Off", "light"], "dark mode");
  await page.click("#reportBtn"); ok(await page.evaluate(() => document.querySelector("#sheet").open), "Report a problem didn't open");
});
check("Your shop saves everything with one button, and offers it if you leave", async (page) => {
  await go(page, "#/settings/shop"); for (const [k, v] of [["ownerName", "Ama"], ["shopName", "Ama's Phones"], ["momo", "024 000 0000"]]) await page.fill(`[name=${k}]`, v);
  const saved = async () => { const s = (await all(page, "settings"))[0] || {}; return [s.ownerName || "", s.shopName || "", s.momo || ""]; };
  await page.locator("[name=momo]").blur(); eq(await saved(), ["", "", ""], "before Save"); await page.click("#shopSave"); await page.waitForTimeout(200); eq(await saved(), ["Ama", "Ama's Phones", "024 000 0000"], "after Save");
  await page.fill("[name=shopName]", "New name"); await go(page, "#/settings"); await page.click(".toast button"); await page.waitForTimeout(200); eq((await saved())[1], "New name", "saved from the message");
});

// ---------- saving fails, storage closes ----------
const failPut = (page, nth) => page.evaluate((n) => { let k = 0; const real = IDBObjectStore.prototype.put; window.__fix = () => { IDBObjectStore.prototype.put = real; }; IDBObjectStore.prototype.put = function (...a) { if (++k >= n) throw new DOMException("full", "QuotaExceededError"); return real.apply(this, a); }; }, nth);
check("restore that fails half way keeps the old records", async (page) => {
  await seed(page); const file = await page.evaluate(async () => JSON.stringify(await (await import("./js/db.js")).exportAll()));
  await go(page, "#/settings/backup"); await page.setInputFiles("#imp", { name: "b.json", mimeType: "application/json", buffer: Buffer.from(file) }); await page.waitForSelector("#doRestore"); await failPut(page, 2); await page.click("#doRestore"); await page.waitForTimeout(500);
  await again(page); eq([(await all(page, "customers")).length, (await all(page, "sales")).length, (await all(page, "payments")).length], [1, 1, 1], "records");
});
check("a sale is saved whole or not at all, and the owner is told", async (page) => {
  await toStep3(page, "Ama", "Kettle", "100", "150"); await page.click('[data-how="full"]'); await failPut(page, 3); await page.click("#save"); await page.waitForTimeout(400);
  ok(/couldn.t save/i.test(await page.innerText("body")), "no message"); await page.evaluate(() => window.__fix()); eq([(await all(page, "customers")).length, (await all(page, "sales")).length], [0, 0], "customers, sales");
  await page.click("#save"); await page.waitForTimeout(400); eq([(await all(page, "sales")).length, (await all(page, "payments")).length], [1, 1], "after trying again");
});
check("a payment that can't be saved says so", async (page) => {
  await seed(page); await go(page, "#/customer/c1"); await page.click("#pay"); await failPut(page, 1); await page.click("#pf [type=submit]"); await page.waitForTimeout(300); ok(/couldn.t save/i.test(await page.innerText("body")), "no message");
}, { errors: true });
check("the app carries on after the phone closes its storage", async (page) => {
  await seed(page); await page.evaluate(async () => { const db = await import("./js/db.js"); if (db._close) await db._close(); else { const real = IDBDatabase.prototype.transaction; let n = 0; IDBDatabase.prototype.transaction = function (...a) { if (!n++) throw new DOMException("closing", "InvalidStateError"); return real.apply(this, a); }; } });
  await go(page, "#/customer/c1"); ok(/Kwame/.test(await page.innerText("#view h1")), "customer page didn't open");
});
check("changing two settings quickly keeps both", async (page) => {
  await go(page, "#/settings/credit"); await page.evaluate(() => { const f = document.querySelector("#setf"); f.creditLimit.value = "500"; f.lateDays.value = "7"; for (const n of ["creditLimit", "lateDays"]) f[n].dispatchEvent(new Event("change", { bubbles: true })); });
  await page.waitForTimeout(300); const s = (await all(page, "settings"))[0]; eq([s.creditLimit, s.lateDays], [500, 7], "settings");
});
check("a damaged record doesn't blank the app", async (page) => {
  await seed(page); await put(page, "sales", { id: "bad", customerId: "gone", item: null, price: 5 }); await put(page, "payments", { id: "badp", saleId: "nope", amount: 5 }); await again(page);
  ok(/Kwame/.test(await page.innerText("#view")), "home is blank"); for (const h of ["#/customers", "#/customer/c1", "#/insights", "#/report", "#/remind/bad", "#/history"]) { await go(page, h); ok((await page.innerText("#view")).trim().length > 20, h + " is blank"); }
});

// ---------- backups, PIN, sample shop ----------
check("restore: a PIN in an old backup can't lock the owner out", async (page) => {
  const pin = { salt: "00", hash: "11" }; const b = { app: "akonta", version: 1, customers: [kwame], sales: [], payments: [], items: [], history: [], settings: [{ id: "shop", toured: true, pin }] };
  await go(page, "#/settings/backup"); await page.setInputFiles("#imp", { name: "b.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(b)) }); await page.click("#doRestore"); await page.waitForTimeout(400); await page.reload(); await page.waitForTimeout(500);
  eq(await page.locator(".pinpad").count(), 0, "PIN pads"); eq((await all(page, "customers")).length, 1, "customers");
});
check("PIN: closing the app doesn't reset the wait after wrong tries", async (page) => {
  const type = async (pin) => { for (const d of pin) await page.click(`.pinpad [data-k="${d}"]`); await page.waitForTimeout(700); };
  await go(page, "#/settings"); await page.evaluate(async () => { const db = await import("./js/db.js"), hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join(""), salt = crypto.getRandomValues(new Uint8Array(16));
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode("7391"), "PBKDF2", false, ["deriveBits"]); await db.patchSettings({ pin: { salt: hex(salt), hash: hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: 150000 }, key, 256)) } }); });
  await lock(page); for (let i = 0; i < 5; i++) await type("0000");
  await page.reload(); await page.waitForSelector(".pinpad"); await type("7391"); ok(/Wait \d+ second/.test(await page.textContent(".pinerr")), "the wait should still be on");
  await page.evaluate(() => { const g = JSON.parse(localStorage.getItem("akonta-guesses")); localStorage.setItem("akonta-guesses", JSON.stringify({ ...g, until: 0 })); });
  await type("7391"); eq(await page.locator(".pinpad").count(), 0, "PIN pads"); eq(await page.evaluate(() => localStorage.getItem("akonta-guesses")), null, "count after the right PIN");
});
check("Find online: pictures show and one can be kept, even when the first service is busy", async (page) => {
  const cors = { "access-control-allow-origin": "*" }, png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
  let busy = false, broken = false, n = 0; const json = (r, status, d) => r.fulfill({ status, headers: cors, contentType: "application/json", body: JSON.stringify(d) }), pic = (r) => (broken ? r.fulfill({ status: 429, headers: cors, body: "" }) : r.fulfill({ status: 200, headers: cors, contentType: "image/png", body: png }));
  await page.route(/^https:\/\/commons\.wikimedia\.org\//, (r) => (busy ? json(r, 200, { error: { code: "cirrussearch-too-busy-error" } }) : json(r, 200, { query: { pages: [2, 1].map((i) => ({ index: i, title: `File:Rice ${i}.jpg`, imageinfo: [{ thumburl: `https://upload.wikimedia.org/${i}.jpg`, extmetadata: { Artist: { value: "<a href='x'>Ama</a>" }, LicenseShortName: { value: "CC BY 4.0" } } }] })) } })));
  await page.route(/^https:\/\/upload\.wikimedia\.org\//, pic);
  await page.route(/^https:\/\/api\.openverse\.org\//, (r) => (r.request().url().includes("/thumb/") ? pic(r) : json(r, 200, { results: [{ title: "Rice", license: "by", license_version: "2.0", creator: "Kofi", thumbnail: `http://api.openverse.org/v1/images/${++n}/thumb/` }] })));
  const find = async (want) => { await page.click("#itFind"); await page.waitForTimeout(500); eq(await page.evaluate(() => [...document.querySelectorAll(".picgrid img")].filter((i) => i.naturalWidth).length), want, "pictures showing"); };
  await go(page, "#/stock"); await page.click("#addItem"); await page.fill("#itf [name=name]", "Rice"); await find(2);
  await page.click('[data-pic="0"]'); await page.waitForSelector("#itPhoto img"); ok((await page.textContent("#itPhoto")).includes("Ama, CC BY 4.0, Wikimedia Commons"), "the credit");
  busy = true; await find(1); broken = true; await find(0); ok((await page.textContent("#itPics")).includes("couldn't load"), "a message instead of empty squares");
});
check("a backup file can't run code in the app", async (page) => {
  await page.evaluate(() => { window.bad = 0; }); const x = '<img src=x onerror="window.bad=1">';
  await seed(page, { plan: [{ n: x, due: DAY(-10), amount: 400 }, { n: 2, due: DAY(20), amount: 400 }] }); await page.evaluate(() => { window.bad = 0; });
  await go(page, "#/customer/c1"); eq(await page.locator('#view img[src="x"]').count(), 0, "planted pictures");
  await page.evaluate((h) => { const d = document.createElement("div"); d.innerHTML = h; document.body.append(d); }, x); await page.waitForTimeout(200); eq(await page.evaluate(() => window.bad), 0, "outside code that ran");
});
// Every piece of writing in a book, planted with code. "figures" plants the numbers the app doesn't check before opening a record, too.
for (const figures of [false, true]) check(`code planted in every ${figures ? "figure" : "word"} of a book is shown as words, never run`, async (page) => {
  await page.evaluate(async ([figures, day, late, soon]) => {
    const db = await import("./js/db.js"), x = `"'><img src=x class=planted>`, n = (v) => (figures ? x : v), now = new Date().toISOString();
    const set = Object.fromEntries(Object.entries(db.DEFAULT_SETTINGS).map(([k, v]) => [k, typeof v === "string" && !["id", "theme", "planEvery", "reminderLang"].includes(k) ? x : typeof v === "number" ? n(v) : v]));
    await db.batch([["settings", "put", { ...set, phone: x, area: x, pin: null, toured: true }],
      ["customers", "put", { id: "c1", name: x, phone: x, area: x, note: x, lang: x, createdAt: n(1) }], ["customers", "put", { id: x, name: "Yaw" + x, phone: x, area: x }],
      ["items", "put", { id: "i1", name: x, cost: 5, price: 9, qty: 1, reorderAt: n(3), unit: x, photo: x, photoCredit: x, createdAt: n(1) }], ["items", "put", { id: x, name: "Rice" + x, cost: 5, price: 9, qty: 0, reorderAt: n(3) }],
      ["sales", "put", { id: "s1", customerId: "c1", itemId: "i1", item: x, cost: n(5), price: 100, deposit: n(20), count: n(2), took: n(2), soldOn: late, how: "plan", every: "month", plan: [{ n: x, due: late, amount: 40 }, { n: 2, due: soon, amount: 40 }], createdAt: n(1) }],
      ["sales", "put", { id: x, customerId: x, itemId: x, item: x, cost: 5, price: 100, deposit: 0, soldOn: day, how: x, every: x, plan: [{ n: x, due: late, amount: 100 }], createdAt: 1 }],
      ["payments", "put", { id: "p1", saleId: "s1", customerId: "c1", amount: 20, paidOn: late, method: x, kind: x, note: x, createdAt: n(1) }], ["payments", "put", { id: x, saleId: "s1", customerId: "c1", amount: 1, paidOn: day, method: x }],
      ["history", "put", { id: x, at: now, action: x, what: x, was: x, by: x }]]);
  }, [figures, TODAY(), DAY(-40), DAY(20)]);
  const clean = async (where) => eq(await page.locator(".planted").count(), 0, "planted pictures on " + where);
  await page.reload(); await page.waitForTimeout(500); await clean("opening");
  let opened = 0;
  for (const h of ["#/", "#/customers", "#/customer/c1", "#/remind/c1", "#/reminders", "#/sale/new?fresh", "#/stock", "#/insights", "#/report", "#/history", "#/settings", ...["shop", "prices", "sales", "credit", "stock", "look", "backup", "data", "lock"].map((g) => "#/settings/" + g)]) {
    await go(page, h); await clean(h);
    // then every button on the screen that opens a box, one at a time
    for (let i = 0, all = await page.locator("#view button:visible").count(); i < Math.min(all, 25); i++) {
      await page.evaluate((i) => [...document.querySelectorAll("#view button")].filter((b) => b.offsetParent)[i]?.click(), i); await page.waitForTimeout(60); await clean(`${h}, button ${i + 1}`);
      if (await page.locator("dialog[open]").count()) { opened++; await page.evaluate(() => document.querySelectorAll("dialog[open]").forEach((d) => (d.querySelector('[data-a="0"], [data-k="x"]') ? d.querySelector('[data-a="0"], [data-k="x"]').click() : d.close()))); await page.waitForTimeout(60); }
      if ((await page.evaluate(() => location.hash)) !== h) await go(page, h);
    }
  }
  ok(opened > (figures ? 0 : 3), `only ${opened} boxes opened, so this proved little`);
});
// ---------- how many ----------
const rice = { id: "i1", name: "Rice", cost: 300, price: 450, qty: 5, reorderAt: 1, createdAt: 1 };
const stockOf = async (page, id) => (await all(page, "items")).find((i) => i.id === id).qty;
const sell = async (page, n) => { await go(page, "#/sale/new?fresh"); await page.fill("[name=customerName]", "Ama"); await page.fill("[name=item]", "Rice"); await page.click("#next"); await page.waitForTimeout(150); await page.fill("[name=units]", n); };
check("quantity: 3 bags make one sale with the right total, plan, cost and stock", async (page) => {
  await put(page, "items", rice); await sell(page, "2"); await page.click('[data-units="1"]'); eq(await page.inputValue("[name=units]"), "3", "how many"); eq(await page.inputValue("[name=price]"), "450", "price of one");
  ok(/1,350/.test(await page.innerText("#sum")) && /2 left/.test(await page.innerText("#sum")), "total and stock shown"); ok(/You.d make GH₵416.25 .46%. on all 3/.test(await page.innerText("#check")), "profit on all: " + await page.innerText("#check"));
  await page.click("#next"); await page.fill("[name=deposit]", "150"); await page.selectOption("[name=count]", "4"); await page.click("#save"); await page.waitForTimeout(500);
  const s = (await all(page, "sales"))[0]; eq([s.count, s.took, s.price, s.cost, s.deposit, s.plan.reduce((t, r) => t + r.amount, 0)], [3, 3, 1350, 900, 150, 1200], "count, took, price, cost, deposit, plan"); eq(await stockOf(page, "i1"), 2, "stock");
  await page.evaluate(() => document.querySelector("#sheet").close()); ok(/3 × Rice/.test(await page.innerText("#view")), "the customer page says how many");
  await page.click(".tracks.plain [data-sale]"); await page.click("#delSale"); await page.click('.askbox [data-a="1"]'); await page.waitForTimeout(400); eq(await stockOf(page, "i1"), 5, "stock after deleting"); await page.click(".toast button"); await page.waitForTimeout(400); eq(await stockOf(page, "i1"), 2, "stock after undo");
});
check("quantity: more than the shop has takes only what is there, and gives only that back", async (page) => {
  await put(page, "items", rice); await put(page, "items", { ...rice, id: "i2", name: "Beans", qty: 2 }); await sell(page, "8"); ok(/Only 5 in Stock/.test(await page.innerText("#sum")), "warning"); await page.click("#next"); await page.click('[data-how="full"]'); await page.click("#save"); await page.waitForTimeout(500);
  const s = (await all(page, "sales"))[0]; eq([s.count, s.took, s.price], [8, 5, 3600], "count, took, price"); eq(await stockOf(page, "i1"), 0, "stock");
  await page.click(".tracks.plain [data-sale]"); await page.fill("#esf [name=item]", "Beans"); await page.click("#esf [type=submit]"); await page.waitForTimeout(400); eq([await stockOf(page, "i1"), await stockOf(page, "i2")], [5, 0], "stock after correcting the item"); eq((await all(page, "sales"))[0].took, 2, "took");
  await page.click(".toast button"); await page.waitForTimeout(400); eq([await stockOf(page, "i1"), await stockOf(page, "i2")], [0, 2], "stock after undo");
});
check("quantity: 0, halves and words are refused, and pesewas add up", async (page) => {
  await sell(page, "1"); await page.fill("[name=price]", "10"); for (const n of ["0", "", "2.5", "two", "-3"]) { await page.fill("[name=units]", n); await page.click("#next"); ok(/whole number/.test(await page.innerText("#serr")), `${n} was accepted`); }
  await page.fill("[name=units]", "3"); await page.fill("[name=price]", "0.35"); await page.click("#next"); await page.selectOption("[name=count]", "2"); await page.click("#save"); await page.waitForTimeout(500); const s = (await all(page, "sales"))[0]; eq([s.price, s.cost, s.plan.map((r) => r.amount).reduce((a, b) => Math.round((a + b) * 100) / 100)], [1.05, null, 1.05], "price, cost, plan");
});
check("quantity: a sale from before still counts as one", async (page) => {
  await put(page, "items", { ...rice, name: "Fridge" }); await seed(page, { itemId: "i1" }); await go(page, "#/customer/c1"); ok(!/×/.test(await page.innerText("#view")), "no quantity shown"); await page.click(".tracks.plain [data-sale]"); await page.click("#delSale"); await page.click('.askbox [data-a="1"]'); await page.waitForTimeout(400); eq(await stockOf(page, "i1"), 6, "stock");
});
// ---------- backup password ----------
const saved = async (page, sel) => { const [d] = await Promise.all([page.waitForEvent("download"), page.click(sel)]); return fs.readFileSync(await d.path(), "utf8"); };
const load = async (page, text) => { await go(page, "#/settings/backup"); await page.setInputFiles("#imp", { name: "b.json", mimeType: "application/json", buffer: Buffer.from(text) }); };
const PASS = "blue kiosk 42";
check("backup password: the file can't be read without it, and opens on a new phone with it", async (page) => {
  await seed(page); const before = await all(page, "sales"); await go(page, "#/settings/backup"); await page.click("#exp");
  await page.fill("[name=pass]", PASS); await page.fill("[name=again]", PASS + " "); const text = await saved(page, "#tief [type=submit]");
  ok(!/Kwame|0240000000|Fridge|backupLock/.test(text), "the file shows records"); eq(JSON.parse(text).locked, 1, "locked");
  await page.waitForTimeout(300); const second = await saved(page, "#exp"); ok(JSON.parse(second).locked === 1 && JSON.parse(second).iv !== JSON.parse(text).iv, "the next backup is locked too, without asking");
  await load(page, second); await page.waitForSelector("#doRestore"); await page.click("#noRestore"); // this phone opens its own files
  await page.evaluate(async () => { const db = await import("./js/db.js"); for (const s of ["customers", "sales", "payments"]) await db.clear(s); await db.patchSettings({ backupLock: null, backupOpen: false }); }); await again(page);
  await load(page, text); await page.waitForSelector("#tief"); await page.fill("[name=pass]", "wrong words"); await page.click("#tief [type=submit]"); await page.waitForFunction(() => /doesn't open/.test(document.querySelector("#tieNote").textContent)); eq((await all(page, "customers")).length, 0, "customers after a wrong password");
  await page.fill("[name=pass]", PASS); await page.click("#tief [type=submit]"); await page.waitForSelector("#doRestore"); await page.click("#doRestore"); await page.waitForTimeout(400); eq(await all(page, "sales"), before, "sales");
  ok(await page.evaluate(async () => !!(await (await import("./js/db.js")).settings()).backupLock), "the new phone keeps the password"); await again(page); eq(JSON.parse(await (async () => { await go(page, "#/settings/backup"); return saved(page, "#exp"); })()).locked, 1, "still locked after a restart");
});
check("backup password: weak or mismatched ones are refused, and going without still works", async (page) => {
  await seed(page); await go(page, "#/settings/backup"); await page.click("#exp"); const has = () => page.evaluate(async () => !!(await (await import("./js/db.js")).settings()).backupLock);
  for (const [a, b] of [["short", "short"], ["12345678", "12345678"], ["aaaaaaaa", "aaaaaaaa"], [PASS, "blue kiosk 43"], ["", ""]]) { await page.fill("[name=pass]", a); await page.fill("[name=again]", b); await page.click("#tief [type=submit]"); await page.waitForTimeout(150); eq(await has(), false, `password set with ${a}/${b}`); }
  const text = await saved(page, "#tieSkip"); eq(JSON.parse(text).customers.length, 1, "customers in the open file"); await page.waitForTimeout(300); await saved(page, "#exp"); // not asked again
  await page.click("#tieSet"); await page.evaluate(() => document.querySelector("#sheet").close()); await page.waitForTimeout(200); eq(await has(), false, "set by closing the box");
});
check("backup password: a changed or made-up locked file is refused", async (page) => {
  await seed(page); await go(page, "#/settings/backup"); await page.click("#exp"); await page.fill("[name=pass]", PASS); await page.fill("[name=again]", PASS); const file = JSON.parse(await saved(page, "#tief [type=submit]"));
  for (const bad of [{ ...file, exportedAt: "2020-01-01T00:00:00Z" }, { ...file, rounds: 1e12 }, { ...file, data: file.data.slice(8) }, { app: "akonta", locked: 1 }]) { await load(page, JSON.stringify(bad)); await page.waitForTimeout(400); eq(await page.locator("#sheet[open]").count(), 0, "a box opened"); ok(/damaged/.test(await page.textContent(".toast, #toast")), "told it is damaged"); }
});
check("a backup file never holds the PIN", async (page) => {
  await put(page, "settings", { id: "shop", toured: true, pin: { salt: "00", hash: "11" } }); eq(await page.evaluate(async () => (await (await import("./js/db.js")).exportAll()).settings[0].pin ?? null), null, "pin");
});
check("restore says when a record is damaged, and leaves it out", async (page) => {
  const b = { app: "akonta", version: 1, customers: [kwame], sales: [{ id: "s", customerId: "c1", price: "lots" }], payments: [], items: [], history: [], settings: [] };
  await go(page, "#/settings/backup"); await page.setInputFiles("#imp", { name: "b.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(b)) }); await page.waitForTimeout(300); ok(/1 damaged record/.test(await page.innerText("#sheet")), "no warning"); await page.click("#doRestore"); await page.waitForTimeout(300); eq([(await all(page, "customers")).length, (await all(page, "sales")).length], [1, 0], "customers, sales");
});
check("backup and restore bring back every record", async (page) => {
  await seed(page); const before = await page.evaluate(async () => { const d = await (await import("./js/db.js")).exportAll(); delete d.exportedAt; return d; });
  const text = JSON.stringify({ ...before, exportedAt: new Date().toISOString() }); await page.evaluate(async () => { const db = await import("./js/db.js"); for (const s of ["customers", "sales", "payments"]) await db.clear(s); });
  await go(page, "#/settings/backup"); await page.setInputFiles("#imp", { name: "b.json", mimeType: "", buffer: Buffer.from(text) }); await page.click("#doRestore"); await page.waitForTimeout(400);
  for (const s of ["customers", "sales", "payments"]) eq(await all(page, s), before[s], s);
});
check("loading the sample shop again keeps real sales, and can be undone", async (page) => {
  await page.click("#sample"); await page.waitForTimeout(900); const who = (await all(page, "customers")).find((c) => c.name === "Kwame Mensah").id;
  await put(page, "sales", fridge({ id: "real", customerId: who })); await go(page, "#/settings/data"); const n = (await all(page, "sales")).length;
  await page.click("#sample2"); await page.waitForTimeout(900); const s = (await all(page, "sales")).find((x) => x.id === "real"); ok(s && (await all(page, "customers")).some((c) => c.id === s.customerId), "the real sale lost its customer");
  await page.click(".toast button"); await page.waitForTimeout(500); eq((await all(page, "sales")).length, n, "sales after undo"); ok((await all(page, "customers")).some((c) => c.id === who), "customer after undo");
});

// ---------- moving around ----------
check("Back closes an open box instead of leaving it over another page", async (page) => {
  await seed(page); await go(page, "#/customers"); await go(page, "#/customer/c1"); await page.click("#pay"); await page.waitForTimeout(100); await page.evaluate(() => history.back()); await page.waitForTimeout(400); eq(await page.evaluate(() => document.querySelector("#sheet").open), false, "sheet open");
});
check("fast taps between tabs end on the last one", async (page) => {
  await seed(page); for (let i = 0; i < 6; i++) { await page.evaluate(() => { location.hash = "#/insights"; }); await page.waitForTimeout(3); await page.evaluate(() => { location.hash = "#/settings"; }); await page.waitForTimeout(3); }
  await page.waitForTimeout(700); eq(await page.innerText("#view h1"), "Settings", "screen"); await page.click('a[href="#/settings/shop"]'); await page.waitForTimeout(300); ok(await page.locator("#setf").count(), "settings didn't open");
});
check("the app moves to the new day when it's opened again next morning", async (page) => {
  await seed(page); await page.evaluate(() => { const Real = Date, ahead = 864e5; window.Date = class extends Real { constructor(...a) { a.length ? super(...a) : super(Real.now() + ahead); } static now() { return Real.now() + ahead; } }; document.dispatchEvent(new Event("visibilitychange")); });
  await page.waitForTimeout(500); ok(/11 days late/.test(await page.innerText("#view")), "still shows yesterday");
});

// ---------- no data, bad network, new versions ----------
const ready = async (page) => { await page.evaluate(() => navigator.serviceWorker.ready); await page.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 5000 }).catch(() => {}); await page.waitForTimeout(400); await again(page); };
check("offline: opens and records a payment that is still there afterwards", async (page, ctx) => {
  await seed(page); await ready(page); await ctx.setOffline(true); await again(page); await go(page, "#/customer/c1"); await page.click("#pay"); await page.click("#pf [type=submit]"); await page.waitForTimeout(300);
  await again(page); eq((await all(page, "payments")).length, 2, "payments");
}, { sw: true });
check("slow network: opens within 3 seconds", async (page, ctx, net) => {
  await ready(page); net.delay = 20000; const t = Date.now(); await page.reload({ waitUntil: "commit" }); await page.waitForSelector("#view h1", { timeout: 30000 }); const s = (Date.now() - t) / 1000; ok(s < 3, `took ${s.toFixed(1)} s`);
}, { sw: true });
check("a network error page doesn't replace the app", async (page, ctx, net) => {
  await ready(page); for (const st of [503, 511]) { net.status = st; await page.reload({ waitUntil: "commit" }); await page.waitForSelector("#view h1", { timeout: 9000 }); }
}, { sw: true });
const newVersion = (net) => { net.swap["/app/sw.js"] = (s) => s.replace(/const VERSION = "[^"]*"/, 'const VERSION = "akonta-next"'); net.swap["/app/js/main.js"] = (s) => s + "\nwindow.__next = true;"; };
check("a new version shows without being asked for", async (page, ctx, net) => {
  await ready(page); newVersion(net); await page.reload(); await page.waitForFunction(() => window.__next, null, { timeout: 8000 });
}, { sw: true });
check("a new version doesn't wipe a sale being typed", async (page, ctx, net) => {
  await ready(page); await go(page, "#/sale/new?fresh"); await page.fill("[name=customerName]", "Ama"); newVersion(net); await page.evaluate(async () => { (await navigator.serviceWorker.getRegistration()).update(); }); await page.waitForTimeout(2500);
  eq(await page.inputValue("[name=customerName]"), "Ama", "customer"); await go(page, "#/"); await page.waitForFunction(() => window.__next, null, { timeout: 5000 });
}, { sw: true });

// ---------- the website ----------
const site = async (page) => { await page.route("**/hero.js", (r) => r.abort()); /* the 3D is drawn by the processor here, too slowly to test beside */ await page.goto(new URL("/", page.url()).href); await page.waitForFunction(() => document.documentElement.dataset.shop); };
const hem = (page) => page.evaluate(() => document.documentElement.style.getPropertyValue("--cloth"));
check("website: a shop's name weaves its own cloth and is waiting in the app", async (page) => {
  await site(page); const ours = await hem(page); await page.fill("#shop", "  Adwoa   <b>Provisions "); await page.waitForTimeout(400);
  ok((await hem(page)) !== ours, "the cloth didn't change"); ok((await page.innerText("#cap")).includes("Adwoa <b>Provisions"), "caption"); ok(!page.url().includes("Adwoa"), "the name is in the address");
  await page.click("#shopform .btn"); await page.waitForSelector("#view h1"); await page.waitForTimeout(400);
  eq((await all(page, "settings"))[0].shopName, "Adwoa <b>Provisions", "shop name"); eq(await page.evaluate(() => localStorage.getItem("akonta-shop-name")), null, "left behind");
});
check("website: a name typed there never replaces the shop's own", async (page) => {
  await page.evaluate(async () => { await (await import("./js/db.js")).patchSettings({ shopName: "Ama's Phones" }); localStorage.setItem("akonta-shop-name", "Someone else"); });
  await again(page); eq((await all(page, "settings"))[0].shopName, "Ama's Phones", "shop name");
});
check("website: the price check gives the app's own answers", async (page) => {
  await site(page); eq(await page.innerText("#sSafe"), "GH₵1,750", "safe price"); const says = () => page.innerText("#verdict");
  await page.fill("#try [name=price]", "1750"); eq(await says(), "GH₵1,750 works. You keep GH₵256.25.", "a safe price"); await page.fill("#try [name=price]", "1450"); eq(await says(), "At GH₵1,450 you lose GH₵36.25.", "a loss");
  await page.fill("#try [name=months]", "0"); await page.fill("#try [name=price]", "1667.50"); eq(await says(), "GH₵1,667.50 works. You keep GH₵217.50.", "paid now"); await page.fill("#try [name=cost]", "abc"); eq(await says(), "Type what you paid.", "not a number");
});

check("website: the cedi shows as a picture until the 3D is ready, and nothing comes from other sites", async (page) => {
  const away = []; page.on("request", (r) => { if (/^http/.test(r.url()) && !r.url().startsWith(new URL("/", page.url()).origin)) away.push(r.url()); });
  await site(page); await page.waitForFunction(() => document.querySelector(".poster img").naturalWidth > 0);
  const gap = () => page.evaluate(() => { const c = document.querySelector("#cap").getBoundingClientRect().bottom, m = getComputedStyle(document.querySelector(".poster")).clipPath.match(/[\d.]+/); return Math.round(Number(m[0]) - c); });
  eq(await gap(), 14, "space between the words and the cloth"); eq(away, [], "other sites");
});
check("website: the film plays when reached, can be paused, and waits when less motion is asked for", async (page) => {
  await site(page); eq(await page.evaluate(() => performance.getEntriesByName(new URL("assets/site/film.js", location.href).href).length), 0, "film fetched before it is near");
  const look = () => page.evaluate(() => { const c = document.querySelector("#film canvas"); return c.toDataURL("image/jpeg", 0.2); }), label = () => page.textContent("#film button");
  await page.evaluate(() => document.querySelector("#film").scrollIntoView({ behavior: "instant" })); await page.waitForSelector("#film.ready"); await page.waitForTimeout(300);
  const a = await look(); await page.waitForTimeout(500); ok(a !== await look(), "it plays"); eq(await label(), "Pause", "button");
  await page.click("#film button"); const b = await look(); await page.waitForTimeout(300); eq([b === await look(), await label()], [true, "Play"], "paused");
  await page.emulateMedia({ reducedMotion: "reduce" }); await page.reload(); await page.evaluate(() => document.querySelector("#film").scrollIntoView({ behavior: "instant" })); await page.waitForSelector("#film.ready"); const c = await look(); await page.waitForTimeout(300);
  eq([c === await look(), await label()], [true, "Play the story"], "still");
});
check("website: the people act when reached and then rest, and the shop carries the visitor's name", async (page) => {
  await site(page); await page.fill("#shop", "Adom Phones"); await page.waitForTimeout(400); eq(await page.textContent("#openbook"), "Open the book for Adom Phones", "last button");
  const look = (q) => page.evaluate((s) => document.querySelector(s).toDataURL(), q), to = async (q) => { await page.evaluate((s) => document.querySelector(s).scrollIntoView({ block: "center", behavior: "instant" }), q); await page.waitForSelector(q + ".ready"); };
  await to(".who[data-who=call]"); await page.waitForTimeout(400); const a = await look(".who[data-who=call]"); await page.waitForTimeout(500); ok(a !== await look(".who[data-who=call]"), "she moves");
  await to(".front"); await page.waitForTimeout(6500); const b = await look(".front"); await page.waitForTimeout(500); ok(b === await look(".front"), "rests"); await page.evaluate(() => { document.querySelector("#shop").value = "Yaa Asantewaa Fridges"; document.querySelector("#shop").dispatchEvent(new Event("input")); }); await page.waitForTimeout(500); ok(b !== await look(".front"), "new sign");
});
check("website: every picture on the page is there", async (page) => {
  await site(page); eq(await page.evaluate(async () => { const bad = []; for (const i of document.images) { i.loading = "eager"; await i.decode().catch(() => bad.push(i.src)); } return bad; }), [], "missing");
});
const scrollDown = async (page) => { const end = await page.evaluate(() => document.body.scrollHeight); for (let y = 0; y < end; y += 300) { await page.evaluate((t) => scrollTo({ top: t, behavior: "instant" }), y); await page.waitForTimeout(40); } };
check("website: every part has moved into place by the end, and the sum is right", async (page) => {
  await site(page); ok(await page.evaluate(() => document.querySelectorAll(".wait").length > 5), "nothing is waiting to move"); await scrollDown(page); await page.waitForTimeout(4200);
  eq(await page.evaluate(() => [document.querySelectorAll(".wait").length, document.querySelectorAll(".act").length]), [0, 0], "left unfinished");
  eq(await page.evaluate(() => ["sCost", "sProfit", "sWait", "sAll", "sSafe"].map((i) => document.getElementById(i).textContent)), ["GH₵1,450.00", "+ 217.50", "+ 41.69", "1,709.19", "GH₵1,750"], "the sum");
});
check("website: the sum still answers after it has added itself up", async (page) => {
  await site(page); await scrollDown(page); await page.locator("#sSafe").scrollIntoViewIfNeeded(); await page.waitForTimeout(3600);
  const read = () => page.evaluate(() => [document.body.innerText.match(/(At GH₵[\d,.]+ you keep only GH₵[\d,.]*\d|GH₵[\d,.]+ works)/)?.[0], document.getElementById("sSafe").textContent]);
  await page.fill("[name=cost]", "100"); await page.fill("[name=price]", "105"); await page.waitForTimeout(600); eq(await read(), ["At GH₵105 you keep only GH₵2.38", "GH₵120"], "at 105");
  await page.fill("[name=price]", "130"); await page.waitForTimeout(400); eq((await read())[0], "GH₵130 works", "at 130");
});
// The processor draws the 3D here, slowly, which the page would refuse; `anyway` lets it. So it also shows what a phone too slow for 3D gets
const anyway = (page) => page.addInitScript(() => { const real = HTMLCanvasElement.prototype.getContext; globalThis.solids = []; HTMLCanvasElement.prototype.getContext = function (kind, o) { if (o) delete o.failIfMajorPerformanceCaveat; const c = real.call(this, kind, o); if (kind === "webgl2" && c && !globalThis.solids.includes(c)) globalThis.solids.push(c); return c; }; });
const painted = (page) => page.evaluate(() => [...document.querySelectorAll("canvas[data-who]")].map((c) => { const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 400) n += d[i] > 0; return n > 40; }));
check("website: the people have 3D bodies, and lose them without a fuss if the phone drops them", async (page) => {
  await anyway(page); await site(page); await scrollDown(page); await page.waitForFunction(() => document.querySelectorAll("canvas[data-who].ready").length === document.querySelectorAll("canvas[data-who]").length); await page.waitForTimeout(1500);
  eq(await page.evaluate(() => [solids.length, solids[0].getError()]), [1, 0], "3D pictures and errors"); ok((await painted(page)).every(Boolean), "somebody is missing");
  await page.evaluate(() => solids[0].getExtension("WEBGL_lose_context").loseContext()); await page.waitForTimeout(200); await page.evaluate(() => document.querySelectorAll("canvas[data-who]").forEach((c) => c.click())); await scrollDown(page); await page.waitForTimeout(800); ok((await painted(page)).every(Boolean), "somebody vanished with the 3D");
});
check("website: the 3D cedi takes over from its picture, weaves a typed name, and gives the picture back if the phone drops it", async (page) => {
  await anyway(page); await page.goto(new URL("/", page.url()).href); await page.waitForFunction(() => document.documentElement.classList.contains("live"), null, { timeout: 15000 });
  await page.fill("#shop", "Adom Phones"); await page.waitForTimeout(1500); await page.evaluate(() => scrollTo({ top: innerHeight, behavior: "instant" })); await page.waitForTimeout(500);
  eq(await page.evaluate(() => solids[0].getError()), 0, "3D errors"); await page.evaluate(() => solids[0].getExtension("WEBGL_lose_context").loseContext()); await page.waitForFunction(() => !document.documentElement.classList.contains("live"));
});
check("website: with less motion asked for, everything is there and still", async (page) => {
  await page.emulateMedia({ reducedMotion: "reduce" }); await site(page); eq(await page.evaluate(() => [document.documentElement.classList.contains("moves"), document.querySelectorAll(".wait").length]), [false, 0], "moving");
});
check("the app's lettering is its own", async (page) => { ok(await page.evaluate(async () => { await document.fonts.ready; return [...document.fonts].some((f) => f.family === "Archivo" && f.status === "loaded"); }), "Archivo didn't load"); });

// ---------- accounts, with a pretend online copy (tests/preview/online.js) ----------
const accounts = async (page, net) => { net.swap["/app/js/online.js"] = () => fs.readFileSync(path.join(ROOT, "tests/preview/online.js"), "utf8"); await page.goto(page.url().split("?")[0].replace("/app/", "/testers/")); await page.waitForSelector('a[href="#/welcome/new"]'); };
const PW = "market day kettle", submit = (page) => page.click("#gForm [type=submit]");
const signUp = async (page) => {
  await page.click('a[href="#/welcome/new"]'); await page.fill("[name=fullName]", "Ama Serwaa"); await page.fill("[name=email]", "ama@example.com"); await page.fill("[name=password]", PW); await page.click(".gcheck .switch"); await submit(page);
  await page.waitForSelector("[name=shopName]"); await page.fill("[name=shopName]", "Adom Phones"); await page.fill("[name=phone]", "024 000 0000"); await page.fill("[name=area]", "Madina"); await submit(page); await page.waitForSelector("#gOpen");
};
const signOut = async (page) => { await page.click("#gOpen"); await page.waitForTimeout(700); if (await page.locator("#tourSkip").count()) await page.click("#tourSkip"); await go(page, "#/settings/online"); await page.click("#oOut"); await page.click('.askbox [data-a="1"]'); await page.waitForSelector('a[href="#/welcome/signin"]'); };
const drawn = (page) => page.waitForFunction(() => document.querySelector(".gscene canvas")?.width > 0);
check("accounts: sign up, sign out, a wrong password, then sign in again", async (page, _, net) => {
  await accounts(page, net); await signUp(page); await drawn(page); await signOut(page); ok((await page.innerText("h1")).includes("Adom Phones"), "the closed shop isn't named");
  await page.click('a[href="#/welcome/signin"]'); await page.fill("[name=email]", "ama@example.com"); await page.fill("[name=password]", "wrong one"); await submit(page); await page.waitForFunction(() => /match/.test(document.querySelector(".err").textContent));
  await page.fill("[name=password]", PW); await submit(page); await page.waitForFunction(() => location.hash === "#/");
});
check("accounts: an easy password and a missing yes to the terms are refused", async (page, _, net) => {
  await accounts(page, net); await page.click('a[href="#/welcome/new"]'); await page.fill("[name=fullName]", "Ama Serwaa"); await page.fill("[name=email]", "ama@example.com"); await page.fill("[name=password]", "12345678"); await submit(page);
  ok(/easy to guess/.test(await page.innerText(".err")), "an easy password was taken"); await page.fill("[name=password]", PW); await submit(page); await page.waitForTimeout(300); ok(await page.locator("[name=fullName]").count(), "went on without a yes to the terms");
});
check("accounts: everything works when the shop front can't be loaded", async (page, _, net) => { net.swap["/app/js/front.js"] = () => "throw 1"; await accounts(page, net); await signUp(page); await signOut(page); });
check("accounts: the shop front rests when nothing is happening", async (page, _, net) => {
  await accounts(page, net); await page.click('a[href="#/welcome/new"]'); await drawn(page); await page.waitForTimeout(900);
  const frames = () => page.evaluate(() => new Promise((r) => { const real = CanvasRenderingContext2D.prototype.fillRect; let n = 0; CanvasRenderingContext2D.prototype.fillRect = function (...a) { n++; return real.apply(this, a); }; setTimeout(() => { CanvasRenderingContext2D.prototype.fillRect = real; r(n); }, 500); }));
  eq(await frames(), 0, "still drawing"); await page.locator("[name=fullName]").fill("Ama Serwaa"); ok(await frames() > 0, "the shutter doesn't answer the form");
});

// ---------- signing up with a phone number: the screens with the pretend online copy, then the real online.js ----------
const withPhones = async (page, net) => { net.swap["/app/js/online.js"] = () => fs.readFileSync(path.join(ROOT, "tests/preview/online.js"), "utf8").replace("phones = false", "phones = true"); await page.goto(page.url().split("?")[0].replace("/app/", "/testers/")); await page.waitForSelector('a[href="#/welcome/new"]'); };
const fillPhone = async (page, number = "024 123 4567") => { await page.click('a[href="#/welcome/new"]'); await page.fill("[name=fullName]", "Ama Serwaa"); await page.fill("[name=phone]", number); await page.fill("[name=password]", PW); await page.click(".gcheck .switch"); };
const openShop = async (page) => { await page.waitForSelector("[name=shopName]"); eq(await page.inputValue("[name=phone]"), "024 123 4567", "the number is asked for twice"); await page.fill("[name=shopName]", "Adom Phones"); await page.fill("[name=area]", "Madina"); await submit(page); await page.waitForSelector("#gOpen"); };
const errorSays = (page, what) => page.waitForFunction((w) => new RegExp(w).test(document.querySelector(".err")?.textContent), what);
check("phone: sign up with a code, sign out, sign in, forget the password and choose another", async (page, _, net) => {
  await withPhones(page, net); await fillPhone(page, "030 212 3456"); await submit(page); await errorSays(page, "Ghana mobile"); await page.fill("[name=phone]", "+233 24 123 4567"); await submit(page);
  await page.waitForSelector("[name=code]"); ok((await page.innerText(".say")).includes("024 123 4567"), "the number isn't shown"); ok(await page.isDisabled("#gAgainCode"), "a new code can be asked for at once");
  await page.fill("[name=code]", "111111"); await errorSays(page, "wrong or too old"); await page.fill("[name=code]", "123 456"); await openShop(page); await signOut(page);
  await page.click('a[href="#/welcome/signin"]'); eq(await page.inputValue("[name=login]"), "024 123 4567", "remembered"); await page.fill("[name=password]", "wrong one"); await submit(page); await errorSays(page, "number and password don't match");
  await page.click('a[href="#/welcome/forgot"]'); await page.waitForFunction(() => /Forgot/.test(document.querySelector("h1").textContent)); await page.fill("[name=login]", "0241234567"); await submit(page); await page.waitForSelector("[name=code]"); await page.fill("[name=code]", "123456");
  await page.waitForSelector("[name=password]"); await page.fill("[name=password]", "yam festival drum"); await submit(page); await page.waitForFunction(() => location.hash === "#/");
});
check("phone: the page reloading while the text is read loses nothing but the password", async (page, _, net) => {
  await withPhones(page, net); await fillPhone(page); await submit(page); await page.waitForSelector("[name=code]"); ok(!(await page.evaluate(() => JSON.stringify([sessionStorage, localStorage]))).includes(PW), "the password was written down");
  await page.reload(); await page.waitForSelector("[name=code]"); await page.fill("[name=code]", "123456"); await page.waitForSelector("[name=password]"); await page.fill("[name=password]", PW); await submit(page); await openShop(page);
});
check("phone: changing to email and back keeps what was typed", async (page, _, net) => {
  await withPhones(page, net); await fillPhone(page); await page.click("#gSwap"); await page.fill("[name=email]", "ama@example.com"); eq(await page.inputValue("[name=password]"), PW, "password"); await page.click("#gSwap"); eq(await page.inputValue("[name=phone]"), "024 123 4567", "number");
  await page.click("#gSwap"); await submit(page); await page.waitForSelector("[name=shopName]"); // email still works
});
check("phone: with it switched off, only email is offered", async (page, _, net) => { await accounts(page, net); await page.click('a[href="#/welcome/new"]'); await page.waitForSelector("[name=email]"); eq(await page.locator("#gSwap, [name=phone]").count(), 0, "phone things"); await go(page, "#/welcome/code"); ok(!(await page.locator("[name=code]").count()), "the code screen opens"); });
check("phone: the real sign-in file proves the number first, then sets the password again, and keeps no half-finished sign-in", async (page, _, net) => {
  net.swap["/app/js/place.js"] = (s) => s.replace("PHONES = false", "PHONES = true"); const asked = []; let down = true;
  await page.route(/supabase\.co/, (r) => { const q = r.request(), u = new URL(q.url()), json = (status, d) => r.fulfill({ status, contentType: "application/json", body: JSON.stringify(d) }); asked.push([q.method(), u.pathname.replace("/auth/v1/", ""), q.postDataJSON(), q.headers().authorization]);
    if (u.pathname.endsWith("/signup")) return json(200, { id: "u", phone: "233241234567" });
    if (u.pathname.endsWith("/verify")) return json(200, { access_token: "a", refresh_token: "r", expires_in: 3600, user: { phone: "233241234567" } });
    if (u.pathname.endsWith("/user")) return down ? r.abort() : json(200, {}); return json(200, []); });
  await page.goto(page.url().split("?")[0].replace("/app/", "/testers/")); await fillPhone(page); await submit(page); await page.waitForSelector("[name=code]"); eq([asked[0][1], asked[0][2].phone, asked[0][2].password], ["signup", "233241234567", PW], "sign-up");
  await page.fill("[name=code]", "123456"); await errorSays(page, "needs internet"); eq(await page.evaluate(() => localStorage.getItem("akonta-session-testers")), null, "signed in before the password was set");
  down = false; await submit(page); await page.waitForSelector("[name=shopName]"); eq(asked.filter((x) => x[1] === "verify").length, 1, "times the code was used"); const put = asked.filter((x) => x[0] === "PUT").at(-1); eq([put[2].password, put[2].data.full_name, put[3]], [PW, "Ama Serwaa", "Bearer a"], "password set again");
});

// ---------- a big shop ----------
check("a big shop: 300 customers, 1,200 sales and 300 items open without a wait, and the sums are right", async (page) => {
  await page.evaluate(async ({ c, s, day }) => {
    const db = await import("./js/db.js"), ops = [];
    for (let i = 0; i < 300; i++) {
      ops.push(["customers", "put", { ...c, id: `c${i}`, name: `Customer ${i}` }], ["items", "put", { id: `i${i}`, name: `Item ${i}`, cost: 10, price: 15, qty: i % 8, reorderAt: 2, createdAt: 1 }]);
      for (let k = 0; k < 4; k++) ops.push(["sales", "put", { ...s, id: `s${i}-${k}`, customerId: `c${i}` }], ["payments", "put", { id: `p${i}-${k}`, saleId: `s${i}-${k}`, customerId: `c${i}`, amount: 200 + k, paidOn: day, method: "Cash", kind: "deposit-at-sale", createdAt: 1 }]);
    }
    await db.batch(ops);
  }, { c: kwame, s: fridge(), day: DAY(-40) });
  await again(page); ok((await page.textContent("#owed")).includes("958,200"), "owed: " + await page.textContent("#owed"));
  for (const [h, sel, n] of [["#/customers", ".looms .album", 300], ["#/stock", "[data-item]", 300], ["#/reminders", ".tracks .track", 300], ["#/insights", "h1", 1]]) {
    const ms = await page.evaluate(([h, sel, n]) => new Promise((r) => { const t = performance.now(), look = () => (location.hash === h && document.querySelectorAll(`#view ${sel}`).length === n && (n > 1 || !document.querySelector("#view .tracks")) ? r(performance.now() - t) : setTimeout(look, 10)); location.hash = h; look(); }), [h, sel, n]);
    ok(ms < 1500, `${h} took ${Math.round(ms)} ms`); await page.waitForTimeout(300);
  }
});

// ---------- waiting ----------
const seenBusy = (page) => page.evaluate(() => { window.busySeen = []; new MutationObserver((ms) => ms.forEach((m) => { if (/busyline|fetching/.test(m.target.className)) window.busySeen.push(m.target.id || m.target.className); })).observe(document.documentElement, { subtree: true, attributeFilter: ["class"] }); });
check("waiting: a slow first opening shows the small loom, then the app takes its place", async (page) => {
  await page.route("**/js/main.js", async (r) => { await new Promise((x) => setTimeout(x, 2000)); await r.continue(); }); await page.reload({ waitUntil: "commit" }); await page.waitForTimeout(1000);
  eq(await page.innerText(".opening"), "Opening Akontaa…", "words"); ok(await page.evaluate(() => getComputedStyle(document.querySelector(".opening")).opacity === "1"), "the loom doesn't show");
  await page.waitForSelector("#view h1"); eq(await page.locator(".opening").count(), 0, "looms left");
});
check("waiting: on a very weak connection the app shows its loom, and the website its words, before any other file arrives", async (page) => {
  await page.route(/\.(css|js|woff2|webp)$/, async (r) => { await new Promise((x) => setTimeout(x, 2500)); await r.continue().catch(() => {}); });
  const looks = async (url, sel) => { await page.goto(url, { waitUntil: "commit" }); await page.waitForTimeout(1200); return page.evaluate((s) => { const e = document.querySelector(s), b = e.getBoundingClientRect(); return [performance.getEntriesByType("paint").length > 0, getComputedStyle(e).opacity, b.width > 0 && b.top >= 0 && b.bottom < innerHeight]; }, sel); };
  const app = page.url(); eq(await looks(app, ".opening .wv"), [true, "1", true], "the app's loom: painted, opacity, on the screen");
  eq(await looks(new URL("/", app).href, "h1"), [true, "1", true], "the website's words: painted, opacity, on the screen");
});
check("older phones: every height that needs a newer browser has a plain one before it", async () => {
  for (const f of ["index.html", "app/app.css"]) { const bad = fs.readFileSync(path.join(ROOT, f), "utf8").match(/[;{][a-z-]+:[^;{}]*\dsvh[^;{}]*/g).length, fine = fs.readFileSync(path.join(ROOT, f), "utf8").match(/[a-z-]+:[^;{}]*\dvh[^;{}]*;[a-z-]+:[^;{}]*\dsvh/g).length; eq(fine, bad, f); }
});
check("waiting: pages and saves that are instant never show it", async (page) => {
  await seed(page); await seenBusy(page); for (const h of ["#/customers", "#/stock", "#/insights", "#/settings", "#/customer/c1"]) await go(page, h);
  await page.click("#pay"); await page.click("#pf [type=submit]"); await page.waitForTimeout(500); eq(await page.evaluate(() => window.busySeen), [], "shown");
});
check("waiting: a slow save shows on its own button and stops when a question covers it", async (page) => {
  await go(page, "#/settings/backup"); const r = await page.evaluate(async () => {
    const { working } = await import("./js/wait.js"), b = document.querySelector("#exp"), nap = (t) => new Promise((x) => setTimeout(x, t)), on = () => b.classList.contains("busyline") && b.ariaBusy === "true", out = [];
    let rest = working(b); await nap(100); out.push(on()); await nap(300); out.push(on()); rest(); out.push(on());
    const d = document.createElement("dialog"); document.body.append(d); d.showModal(); rest = working(b); await nap(700); out.push(on()); d.close(); await nap(400); out.push(on()); rest(); d.remove(); return out;
  }); eq(r, [false, true, false, false, true], "at 100 ms, 400 ms, done, under a question, after it");
});
const slowNet = async (page, net) => { net.swap["/app/js/online.js"] = () => fs.readFileSync(path.join(ROOT, "tests/preview/online.js"), "utf8").replace("wait(180)", "wait(900)"); await page.goto(page.url().split("?")[0].replace("/app/", "/testers/")); await page.waitForSelector('a[href="#/welcome/new"]'); };
check("waiting: signing up on a slow connection, and coming back to the book, say so", async (page, _, net) => {
  page.setDefaultTimeout(15000); await slowNet(page, net); await page.click('a[href="#/welcome/new"]'); await page.fill("[name=fullName]", "Ama Serwaa"); await page.fill("[name=email]", "ama@example.com"); await page.fill("[name=password]", PW); await page.click(".gcheck .switch"); await submit(page);
  await page.waitForSelector("#gForm .btn.busyline[aria-busy=true]"); await page.waitForSelector("[name=shopName]"); await page.fill("[name=shopName]", "Adom Phones"); await page.fill("[name=phone]", "024 000 0000"); await page.fill("[name=area]", "Madina"); await submit(page); await page.waitForSelector("#gOpen");
  await go(page, "#/settings/online"); await page.waitForFunction(() => !document.querySelector(".weaves, .busyline") && !document.body.classList.contains("fetching")); // nothing is left weaving once the first copy is done
  await page.click("#oNow"); await page.waitForSelector("#oNow.busyline"); await page.waitForFunction(() => !document.querySelector(".busyline"));
});
check("waiting: the website shows a loom where the film will be, and on the link that opens the app", async (page) => {
  let go = () => {}; const held = new Promise((r) => { go = r; }); await page.route("**/film.js", async (r) => { await held; await r.continue(); }); await site(page);
  await page.evaluate(() => document.querySelector("#film").scrollIntoView({ behavior: "instant" })); await page.waitForSelector("#film.coming .wv", { state: "visible" }); go(); await page.waitForSelector("#film.ready:not(.coming)"); ok(!(await page.locator("#film .wv").isVisible()), "the loom stays");
  // stop the tap from leaving the page, so the link can be looked at
  await page.evaluate(() => { addEventListener("click", (e) => e.preventDefault()); document.querySelector("#openbook").click(); }); await page.waitForSelector("#openbook.busyline"); await page.evaluate(() => dispatchEvent(new Event("pagehide"))); eq(await page.locator(".busyline").count(), 0, "links still busy after coming back");
});
check("waiting: with less motion asked for, the loom stands still", async (page) => {
  await page.emulateMedia({ reducedMotion: "reduce" }); await page.evaluate(async () => { const { working, LOOM } = await import("./js/wait.js"); document.querySelector("#view").innerHTML = LOOM + "<button class='btn'>Save</button>"; working(document.querySelector(".btn"), 0); }); await page.waitForTimeout(200);
  eq(await page.evaluate(() => document.getAnimations().filter((a) => /carry|beat|throw/.test(a.animationName)).length), 0, "moving parts");
});

// ---------- staying signed in: the real online.js, with the sign-in service played by the test ----------
const signedIn = async (page, answer) => { // a shop that signed in some time ago, whose hourly pass has run out
  const asked = []; await page.route(/supabase\.co/, (r) => { const u = r.request().url(); asked.push(u); return u.includes("refresh_token") ? r.fulfill(answer()) : r.fulfill({ status: 200, contentType: "application/json", body: u.includes("claim_copy") ? '{"copy":null}' : "[]" }); });
  await page.goto(page.url().split("?")[0].replace("/app/", "/testers/") + "?notour"); await page.waitForSelector("#view h1");
  await page.evaluate(async () => { await (await import("./js/db.js")).put("online", { id: "account", shop: "s", shopName: "Adom", email: "ama@example.com", signedIn: true }); localStorage.setItem("akonta-session-testers", JSON.stringify({ access: "a", refresh: "r", until: 0, user: { email: "ama@example.com", name: "Ama" } })); }); return asked;
};
const pass = () => ({ status: 200, contentType: "application/json", body: JSON.stringify({ access_token: "a2", refresh_token: "r2", expires_in: 3600, user: { email: "ama@example.com" } }) });
const stays = (page) => page.evaluate(async () => { const a = await (await import("./js/db.js")).get("online", "account"); return [!!localStorage.getItem("akonta-session-testers"), a.signedIn, !!a.expired]; });
const awayFor = async (page, days) => { const url = page.url(), t = await page.evaluate(() => Date.now()); await page.goto("about:blank"); await page.clock.setFixedTime(t + days * 864e5); await page.goto(url); await page.waitForSelector("#view h1"); await page.waitForTimeout(600); };
check("signed in: 89 days away is fine, again and again, and after 90 it asks but the book still opens", async (page) => {
  await signedIn(page, pass); await awayFor(page, 40); // starts the count on a date the app trusts
  for (const d of [89, 89]) { await awayFor(page, d); eq(await stays(page), [true, true, false], `${d} days: session, signed in, ran out`); }
  await awayFor(page, 91); eq(await stays(page), [false, false, true], "91 days: session, signed in, ran out"); await go(page, "#/customers"); ok(page.url().endsWith("#/customers"), "shut out of the book");
});
check("signed in: a blocked or odd answer doesn't sign the shop out, a real one does", async (page) => {
  let how = { status: 403, contentType: "application/json", body: '{"message":"blocked"}' }; await signedIn(page, () => how); await again(page); await page.waitForTimeout(600); eq(await stays(page), [true, true, false], "blocked");
  how = { status: 400, contentType: "application/json", body: '{"error_code":"refresh_token_not_found"}' }; await again(page); await page.waitForTimeout(600); eq(await stays(page), [false, false, true], "ended");
});

// ---------- run ----------
const only = process.argv[2], browser = await chromium.launch(), todo = checks.filter((x) => !only || x.name.includes(only)), total = todo.length;
let bad = 0;
async function worker() {
  const { net, server, url } = await serve();
  for (let c; (c = todo.shift());) {
    Object.assign(net, { delay: 0, status: 0, swap: {} });
    const ctx = await browser.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, serviceWorkers: c.opts.sw ? "allow" : "block" });
    const page = await ctx.newPage(), errors = []; page.on("pageerror", (e) => errors.push(e.message)); page.setDefaultTimeout(4000);
    try {
      await page.goto(url + "?notour"); await page.waitForSelector("#view h1"); await page.waitForTimeout(150);
      await c.fn(page, ctx, net); if (errors.length) throw new Error("page error: " + errors[0]); console.log("ok   " + c.name);
    } catch (e) { bad++; console.log("FAIL " + c.name + "\n       " + String(e.message).split("\n")[0]); }
    net.delay = 0; await ctx.close();
  }
  server.closeAllConnections(); server.close();
}
await Promise.all([worker(), worker(), worker()]); // three phones at a time
await browser.close();
console.log(`\n${total - bad} of ${total} passed`); process.exit(bad ? 1 : 0);
