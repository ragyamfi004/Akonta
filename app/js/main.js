// Akonta app: a tiny hash router and one function per screen. Plain JS, no framework (decision 4).
import * as db from "./db.js";
import { instalmentPlan, lowestSafePrice, profitCheck, roundMoney } from "./maths.js";
import { overview, customerState, saleState, todayISO, addDays, daysBetween, waNumber } from "./ledger.js";
import { suggestTone } from "./rules.js";

const $ = (s, el = document) => el.querySelector(s);
const view = $("#view");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const money = (x, dp = 0) => Number(x).toLocaleString("en-GB", { minimumFractionDigits: dp, maximumFractionDigits: dp === 0 ? 0 : 2 });
const ghs = (x) => "GH₵" + money(x, Number.isInteger(roundMoney(x)) ? 0 : 2);
const ico = (n) => `<svg class="ico"><use href="#i-${n}"/></svg>`;
const initials = (n) => String(n || "?").trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
const nice = (iso) => new Date(iso + "T12:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const PALETTE = [["#ef6a5f", "#8a1d16"], ["#f2c94c", "#a8780c"], ["#3aa7c9", "#1f4f6b"], ["#7bd389", "#0b6b45"], ["#c49cf0", "#5b3a8a"], ["#f29e4c", "#9a4a0c"]];
const grad = (name) => { let h = 0; for (const ch of String(name)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; const [a, b] = PALETTE[h % PALETTE.length]; return `linear-gradient(140deg,${a},${b})`; };
const statusWord = (c) => c.status === "late" ? `<span class="late">${c.daysLate}d late</span>` : c.status === "due" ? `<span class="dueC">Due ${nice(c.worst.next.due)}</span>` : c.status === "paid" ? `<span class="okC">Paid up</span>` : `<span class="okC">On track</span>`;

function toast(msg) {
  document.querySelector(".toast")?.remove();
  const t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); t.textContent = msg;
  document.body.append(t); setTimeout(() => t.remove(), 2600);
}

async function load() {
  const [customers, sales, payments, settings] = await Promise.all([db.all("customers"), db.all("sales"), db.all("payments"), db.settings()]);
  return { customers, sales, payments, settings, today: todayISO() };
}

function applyTheme(theme) {
  if (theme === "auto") document.documentElement.removeAttribute("data-theme");
  else document.documentElement.setAttribute("data-theme", theme);
}

// ---------- sheet (bottom drawer) ----------
const sheet = $("#sheet");
function openSheet(html, onMount) {
  sheet.innerHTML = `<div class="sheet" role="document"><div class="grab"></div>${html}</div>`;
  sheet.showModal();
  sheet.onclick = (e) => { if (e.target === sheet) sheet.close(); };
  onMount && onMount($(".sheet", sheet));
}

// ---------- screens ----------
const greet = () => { const h = new Date().getHours(); return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"; };


function spark(points) {
  const max = Math.max(...points), min = Math.min(...points), span = max - min || 1;
  const d = points.map((v, i) => `${i ? "L" : "M"}${(i / (points.length - 1)) * 280} ${30 - ((v - min) / span) * 24}`).join(" ");
  return `<svg class="spark" viewBox="0 0 280 34" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-opacity=".9" stroke-width="2"/></svg>`;
}

async function home() {
  const data = await load(), s = data.settings, o = overview(data, data.today);
  const hello = greet() + (s.ownerName ? ", " + esc(s.ownerName) : "");
  if (!data.customers.length) {
    return `<div class="hi"><h1>Akwaaba${s.ownerName ? ", " + esc(s.ownerName) : ""}</h1><a class="me" href="#/settings" aria-label="Settings">${esc(initials(s.ownerName || "A"))}</a></div>
      <div class="hero"><small>People owe you</small><div class="big num"><span>GH₵</span>0</div><small>Record your first credit sale to start.</small></div>
      <div class="empty" style="margin-top:16px">${ico("cash")}<b>Your debt book is empty</b>Add a sale and Akonta keeps track of every payment, and reminds you who to chase.
        <div><a class="btn pri" href="#/sale/new">${ico("plus")} Record a sale</a></div>
        <div><button class="btn ghost" id="sample" style="width:auto;margin-top:6px">Or try it with a sample shop</button></div></div>`;
  }
  const chase = o.chase.slice(0, 8).map((c) => `<a class="cov" href="#/customer/${esc(c.customer.id)}">
      <div class="art" style="background:${grad(c.customer.name)}">${esc(initials(c.customer.name))}<em>${c.status === "late" ? c.daysLate + "d late" : nice(c.worst.next.due)}</em></div>
      <b>${esc(c.customer.name)}</b><span class="num">${ghs(c.status === "late" ? c.lateAmount : c.worst.next.amount - c.worst.next.paid)}</span></a>`).join("");
  return `<div class="hi"><h1>${hello}</h1><a class="me" href="#/settings" aria-label="Settings">${esc(initials(s.ownerName || s.shopName || "A"))}</a></div>
    <label class="cmd">${ico("search")}<span class="sr">Search customers</span><input id="q" placeholder="Search or add a sale" autocomplete="off"><kbd>/</kbd></label>
    <div class="results" id="results"></div>
    <section class="hero" aria-label="Summary">
      <small>People owe you</small>
      <div class="big num"><span>GH₵</span>${money(o.owed)}</div>
      <small>${o.inWeek > 0 ? "↓ " + ghs(o.inWeek) + " came in this week" : "Nothing collected this week yet"}</small>
      ${spark(o.trend)}
      <div class="glass"><div>Late<b class="num">${money(o.late)}</b></div><div>This week<b class="num">${money(o.dueWeek)}</b></div><div>Owing<b>${o.owing}</b></div></div>
    </section>
    <div class="h"><h2>Chase today</h2><a href="#/customers">See all</a></div>
    ${chase ? `<div class="rail">${chase}</div>` : `<div class="empty" style="padding:20px">Nobody is late or due in the next 3 days. 🎉</div>`}
    <div class="h"><h2>For you</h2><a href="#/insights">More</a></div>
    <div class="tiles">
      <div class="tile">${ico("cash")}<b class="num">${ghs(o.monthIn)}</b>collected this month</div>
      <div class="tile y">${ico("tag")}<b class="num">${o.avgMargin == null ? "–" : Math.round(o.avgMargin * 100) + "%"}</b>average mark-up on your sales</div>
    </div>`;
}
function mountHome() {
  $("#sample")?.addEventListener("click", async () => { await loadSample(); toast("Sample shop loaded. Clear it in Settings."); render(); });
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
  return `<div class="top"><h1>Customers</h1><button class="iconbtn" id="addC" aria-label="Add customer">${ico("plus")}</button></div>
    ${cs.length ? `<div class="list">${cs.map((c) => `<a class="li" href="#/customer/${esc(c.customer.id)}"><span class="av" style="background:${grad(c.customer.name)}">${esc(initials(c.customer.name))}</span>
      <span class="t"><b>${esc(c.customer.name)}</b><small>${esc([c.customer.area, c.open.length ? c.open.length + " open sale" + (c.open.length > 1 ? "s" : "") : "No open sales"].filter(Boolean).join(" · "))}</small></span>
      <span class="a num">${ghs(c.balance)}<small>${statusWord(c)}</small></span></a>`).join("")}</div>`
      : `<div class="empty">${ico("users")}<b>No customers yet</b>They're added when you record a sale, or here.</div>`}`;
}
function mountCustomers() { $("#addC")?.addEventListener("click", () => customerSheet()); }

function customerSheet(existing, after) {
  const c = existing || {};
  openSheet(`<h2 id="sheetTitle">${existing ? "Edit customer" : "New customer"}</h2>
    <form id="cf" class="stack" novalidate>
      <label class="field"><span>Name</span><input name="name" required value="${esc(c.name)}" autocomplete="off"></label>
      <label class="field"><span>Phone (for WhatsApp)</span><input name="phone" inputmode="tel" value="${esc(c.phone)}" placeholder="024 123 4567"></label>
      <label class="field"><span>Area (optional)</span><input name="area" value="${esc(c.area)}" placeholder="Madina"></label>
      <p class="err" id="cerr"></p>
      <button class="btn pri" type="submit">Save</button>
    </form>`, (el) => {
    $("#cf", el).addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = new FormData(e.target), name = f.get("name").trim();
      if (!name) { $("#cerr", el).textContent = "Add the customer's name."; return; }
      const rec = { ...c, id: c.id || db.uid(), name, phone: f.get("phone").trim(), area: f.get("area").trim(), createdAt: c.createdAt || Date.now() };
      await db.put("customers", rec); sheet.close(); toast("Saved"); after ? after(rec) : render();
    });
  });
}

async function customer(id) {
  const data = await load(), c = data.customers.find((x) => x.id === id);
  if (!c) return `<div class="top"><a class="iconbtn" href="#/customers" aria-label="Back">${ico("back")}</a><h1>Not found</h1></div><div class="empty">This customer doesn't exist any more.</div>`;
  const cs = customerState(c, data.sales, data.payments, data.today), w = cs.worst;
  const sales = cs.states.sort((a, b) => b.sale.soldOn.localeCompare(a.sale.soldOn));
  const heroCls = cs.status === "late" ? "is-late" : cs.status === "paid" ? "is-paid" : "";
  const pct = w ? Math.round((w.paid / w.sale.price) * 100) : 100;
  const record = w ? (w.timesLate === 0 && w.timesOnTime > 0 ? "usually pays on time" : w.timesLate > 0 ? `${w.timesLate} payment${w.timesLate > 1 ? "s" : ""} came late before` : "") : "";
  return `<div class="top"><a class="iconbtn" href="#/customers" aria-label="Back">${ico("back")}</a><h1>${esc(c.name)}</h1><button class="iconbtn" id="editC" aria-label="Edit customer">${ico("gear")}</button></div>
    <section class="hero ${heroCls}">
      ${w ? `<small>${esc(w.sale.item)} · sold ${nice(w.sale.soldOn)}</small>
      <div class="big num"><span>GH₵</span>${money(cs.balance)}<em>left${cs.open.length === 1 ? " of " + money(w.sale.price) : ""}</em></div>
      <div class="prog"><i style="width:${pct}%"></i></div>
      <small>${pct}% paid · ${cs.status === "late" ? cs.daysLate + " days late" : w.next ? "next " + ghs(w.next.amount - w.next.paid) + " on " + nice(w.next.due) : ""}${record ? " · " + record : ""}</small>`
      : `<small>All paid up</small><div class="big num"><span>GH₵</span>0</div><small>${sales.length} sale${sales.length === 1 ? "" : "s"}, nothing owed</small>`}
    </section>
    ${w ? `<div class="two" style="margin-top:12px"><a class="btn wa" href="#/remind/${esc(w.sale.id)}">${ico("wa")} Remind</a><button class="btn" id="pay">Record payment</button></div>` : ""}
    <a class="btn ghost" style="margin-top:9px" href="#/sale/new?c=${esc(c.id)}">${ico("plus")} New sale for ${esc(c.name.split(" ")[0])}</a>
    ${sales.map((st) => `<div class="h"><h2>${esc(st.sale.item)}</h2><span class="num" style="font-size:12.5px;color:var(--mut)">${ghs(st.sale.price)} · ${nice(st.sale.soldOn)}</span></div>
      <div class="list tl">${st.rows.map((r) => {
        const done = r.paid >= r.amount - 0.004, late = !done && r.due < data.today;
        const sub = done ? (r.paidOn > r.due ? `${nice(r.paidOn)} · ${daysBetween(r.due, r.paidOn)} days late` : `paid ${nice(r.paidOn)}`) : late ? `due ${nice(r.due)} · ${daysBetween(r.due, data.today)} days late` : r.paid > 0 ? `due ${nice(r.due)} · ${ghs(r.paid)} paid so far` : `due ${nice(r.due)}`;
        return `<div class="li"><span class="d" style="background:${done ? "var(--green)" : late ? "var(--red)" : "var(--line)"}"></span><span class="t"><b>${r.kind === "deposit" ? "Deposit" : "Payment " + r.n}</b><small class="${late ? "late" : ""}">${sub}</small></span><span class="a num">${money(r.amount, 2)}</span></div>`;
      }).join("") || `<div class="li"><span class="t"><b>Paid in full</b></span></div>`}</div>`).join("")}`;
}
function mountCustomer(id) {
  $("#editC")?.addEventListener("click", async () => customerSheet(await db.get("customers", id)));
  $("#pay")?.addEventListener("click", () => paySheet(id));
}

async function paySheet(customerId) {
  const data = await load(), c = data.customers.find((x) => x.id === customerId);
  const cs = customerState(c, data.sales, data.payments, data.today), open = cs.open;
  if (!open.length) return;
  const st = cs.worst, suggested = st.lateAmount || (st.next ? roundMoney(st.next.amount - st.next.paid) : st.balance);
  openSheet(`<h2 id="sheetTitle">Payment from ${esc(c.name)}</h2>
    <form id="pf" class="stack" novalidate>
      ${open.length > 1 ? `<label class="field"><span>For</span><select name="sale">${open.map((x) => `<option value="${esc(x.sale.id)}" ${x === st ? "selected" : ""}>${esc(x.sale.item)} · ${ghs(x.balance)} left</option>`).join("")}</select></label>` : `<input type="hidden" name="sale" value="${esc(st.sale.id)}">`}
      <label class="field"><span>Amount (GH₵)</span><input name="amount" inputmode="decimal" value="${suggested}" required></label>
      <div class="two"><label class="field"><span>Date</span><input name="date" type="date" value="${data.today}" max="${data.today}"></label>
      <label class="field"><span>How</span><select name="method"><option>MoMo</option><option>Cash</option><option>Bank</option></select></label></div>
      <p class="err" id="perr"></p>
      <button class="btn gr" type="submit">Save payment</button>
    </form>`, (el) => {
    $("#pf", el).addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = new FormData(e.target), amount = roundMoney(parseFloat(String(f.get("amount")).replace(/,/g, "")));
      const target = open.find((x) => x.sale.id === f.get("sale"));
      if (!(amount > 0)) { $("#perr", el).textContent = "Enter an amount more than 0."; return; }
      if (amount > target.balance + 0.004) { $("#perr", el).textContent = `That's more than the ${ghs(target.balance)} left.`; return; }
      await db.put("payments", { id: db.uid(), saleId: target.sale.id, customerId, amount, paidOn: f.get("date") || data.today, method: f.get("method"), createdAt: Date.now() });
      sheet.close(); toast(`${ghs(amount)} recorded`); render();
    });
  });
}

// ---------- new sale ----------
let draft = null;
async function newSale(params) {
  const data = await load(), s = data.settings;
  if (!draft || params.get("fresh") !== null || params.get("c") || params.get("name")) {
    const pre = data.customers.find((c) => c.id === params.get("c"));
    draft = { customerId: pre?.id || "", customerName: pre?.name || params.get("name") || "", item: "", cost: "", price: "", how: "plan", deposit: "", count: 4, laterDue: addDays(data.today, 14), firstDue: addDays(data.today, 30) };
  }
  const opts = data.customers.slice().sort((a, b) => a.name.localeCompare(b.name)).map((c) => `<option value="${esc(c.name)}"></option>`).join("");
  return `<div class="top"><a class="iconbtn" href="#/" aria-label="Close" id="close">${ico("x")}</a><h1>New sale</h1></div>
    <form id="sf" novalidate>
      <div class="two"><label class="field"><span>Customer</span><input name="customerName" list="clist" value="${esc(draft.customerName)}" autocomplete="off" required></label>
      <label class="field"><span>Item</span><input name="item" value="${esc(draft.item)}" placeholder="Samsung A15" required></label></div>
      <datalist id="clist">${opts}</datalist>
      <div class="two" style="margin-top:9px"><label class="field"><span>You paid (cost)</span><input name="cost" inputmode="decimal" value="${esc(draft.cost)}" placeholder="0"></label>
      <label class="field"><span>Selling for</span><input name="price" inputmode="decimal" value="${esc(draft.price)}" placeholder="0" required></label></div>
      <div id="check" aria-live="polite"></div>
      <span class="label">How will they pay?</span>
      <div class="seg" role="group" aria-label="How will they pay">${[["full", "Full now"], ["plan", "Instalments"], ["later", "Later"]].map(([k, v]) => `<button type="button" data-how="${k}" aria-pressed="${draft.how === k}">${v}</button>`).join("")}</div>
      <div id="howBox" style="margin-top:9px"></div>
      <div id="plan" aria-live="polite"></div>
      <p class="err" id="serr"></p>
      <button class="btn pri" type="submit" style="margin-top:6px">Save sale</button>
    </form>`;
}
const num = (v) => { const n = parseFloat(String(v ?? "").replace(/,/g, "")); return Number.isFinite(n) ? n : NaN; };
function mountNewSale(settings) {
  const form = $("#sf");
  const howBox = () => {
    $("#howBox").innerHTML = draft.how === "plan" ? `<div class="two"><label class="field"><span>Deposit</span><input name="deposit" inputmode="decimal" value="${esc(draft.deposit)}" placeholder="0"></label>
      <label class="field"><span>Monthly payments</span><select name="count">${[1, 2, 3, 4, 5, 6, 8, 10, 12].map((n) => `<option ${n == draft.count ? "selected" : ""}>${n}</option>`).join("")}</select></label></div>
      <label class="field" style="margin-top:9px"><span>First payment due</span><input name="firstDue" type="date" value="${esc(draft.firstDue)}"></label>`
      : draft.how === "later" ? `<div class="two"><label class="field"><span>Paid now</span><input name="deposit" inputmode="decimal" value="${esc(draft.deposit)}" placeholder="0"></label>
      <label class="field"><span>Rest due on</span><input name="laterDue" type="date" value="${esc(draft.laterDue)}"></label></div>` : "";
  };
  const sync = () => { const f = new FormData(form); for (const [k, v] of f) draft[k] = v; draft.count = Number(draft.count) || 4; };
  const update = () => {
    sync();
    const cost = num(draft.cost), price = num(draft.price), deposit = draft.how === "full" ? price : num(draft.deposit) || 0;
    const count = draft.how === "plan" ? draft.count : draft.how === "later" ? 1 : 0;
    const box = $("#check");
    let html = "", hook = null;
    if (cost > 0 && price > 0 && deposit >= 0) {
      try {
        const pc = profitCheck({ cost, price, deposit: Math.min(deposit, price), count, yearlyRate: settings.yearlyRate });
        const safe = lowestSafePrice({ cost, targetMargin: settings.targetMargin, deposit: Math.min(deposit, price), count, yearlyRate: settings.yearlyRate });
        const m = pc.stats["Margin (%)"], target = settings.targetMargin * 100;
        const cls = pc.answer < 0 ? "" : m < target ? "thin" : "good";
        html = `<div class="check ${cls}"><b>${pc.answer < 0 ? "You'd lose " + ghs(-pc.answer) : "You'd make " + ghs(pc.answer) + " (" + m.toFixed(0) + "%)"}</b>
          ${m < target ? `Below your ${target.toFixed(0)}% target${count ? " once the wait is counted" : ""}. Try <u>${ghs(safe.answer)}</u> to stay safe.` : `That clears your ${target.toFixed(0)}% target${count ? ", even after waiting " + count + " month" + (count > 1 ? "s" : "") : ""}.`}
          <div><button type="button" id="why">Why?</button>${m < target ? ` <button type="button" id="useSafe">Use ${ghs(safe.answer)}</button>` : ""}</div></div>`;
        hook = () => { $("#why").onclick = () => whySheet(pc, safe); $("#useSafe") && ($("#useSafe").onclick = () => { form.price.value = safe.answer; update(); }); };
      } catch { /* incomplete numbers: no check yet */ }
    }
    // only redraw when the message changes, so a tap on "Why?" isn't lost when an input loses focus
    if (box.dataset.html !== html) { box.innerHTML = html; box.dataset.html = html; }
    hook && hook();
    const pb = $("#plan"); let ph = "";
    if (draft.how === "plan" && price > 0) {
      try {
        const p = instalmentPlan({ price, deposit: Math.min(num(draft.deposit) || 0, price), count: draft.count, firstDue: draft.firstDue || addDays(todayISO(), 30) });
        ph = `<div class="plan"><b>${ghs(p.answer)} a month${p.stats["Last payment"] !== p.answer ? " (last " + ghs(p.stats["Last payment"]) + ")" : ""}</b>${nice(p.table[0].due)} to ${nice(p.table.at(-1).due)} · ${ghs(p.stats["Left to pay"])} on credit</div>`;
      } catch (e) { ph = `<p class="err">${esc(e.message)}</p>`; }
    }
    if (pb.dataset.html !== ph) { pb.innerHTML = ph; pb.dataset.html = ph; }
  };
  howBox(); update();
  form.addEventListener("input", update);
  form.addEventListener("change", update);
  form.querySelectorAll("[data-how]").forEach((b) => b.addEventListener("click", () => {
    sync(); draft.how = b.dataset.how;
    form.querySelectorAll("[data-how]").forEach((x) => x.setAttribute("aria-pressed", x === b));
    howBox(); update();
  }));
  $("#close").addEventListener("click", () => { draft = null; });
  form.addEventListener("submit", async (e) => {
    e.preventDefault(); sync();
    const err = $("#serr"), name = draft.customerName.trim(), item = draft.item.trim();
    const price = roundMoney(num(draft.price)), cost = num(draft.cost);
    form.querySelectorAll(".field").forEach((f) => f.classList.remove("bad"));
    const bad = (n, msg) => { form[n]?.closest(".field")?.classList.add("bad"); err.textContent = msg; form[n]?.focus(); };
    if (!name) return bad("customerName", "Who is buying?");
    if (!item) return bad("item", "What are they buying?");
    if (!(price > 0)) return bad("price", "Enter the selling price.");
    const deposit = draft.how === "full" ? price : roundMoney(num(draft.deposit) || 0);
    if (deposit < 0 || deposit > price) return bad("deposit", "The amount paid now can't be more than the price.");
    if (draft.how === "later" && deposit >= price) return bad("deposit", "If it's all paid now, choose “Full now”.");
    let cust = (await db.all("customers")).find((c) => c.name.toLowerCase() === name.toLowerCase());
    if (!cust) { cust = { id: db.uid(), name, phone: "", area: "", createdAt: Date.now() }; await db.put("customers", cust); }
    const today = todayISO();
    let plan = [];
    if (draft.how === "plan") plan = instalmentPlan({ price, deposit, count: draft.count, firstDue: draft.firstDue || addDays(today, 30) }).table;
    if (draft.how === "later") plan = [{ n: 1, due: draft.laterDue || addDays(today, 14), amount: roundMoney(price - deposit) }];
    const sale = { id: db.uid(), customerId: cust.id, item, cost: cost > 0 ? cost : null, price, deposit: draft.how === "full" ? 0 : deposit, soldOn: today, how: draft.how, plan, createdAt: Date.now() };
    if (draft.how === "full") sale.plan = [];
    await db.put("sales", sale);
    const paidNow = draft.how === "full" ? price : deposit;
    if (paidNow > 0) await db.put("payments", { id: db.uid(), saleId: sale.id, customerId: cust.id, amount: paidNow, paidOn: today, method: "At sale", kind: draft.how === "full" ? "full-at-sale" : "deposit-at-sale", createdAt: Date.now() });
    const askPhone = !cust.phone && draft.how !== "full";
    draft = null;
    toast("Sale saved");
    location.hash = `#/customer/${cust.id}`;
    if (askPhone) setTimeout(() => customerSheet(cust, () => render()), 350);
  });
}

function whySheet(pc, safe) {
  const target = safe.answer, pos = Math.max(2, Math.min(98, 45 + (pc.stats["Margin (%)"] - 15) * 2.2));
  openSheet(`<h2 id="sheetTitle">Why ${ghs(target)}?</h2>
    <section class="hero" style="margin-top:0"><small>Lowest safe price</small><div class="big num"><span>GH₵</span>${money(target)}</div>
      <div class="gauge" aria-hidden="true"><i style="left:${pos}%"></i></div><div class="scale"><span>Loss</span><span>Thin</span><span>Healthy</span></div>
      <small style="margin-top:6px">The marker shows your price now: ${pc.stats["Margin (%)"].toFixed(1)}% real profit</small></section>
    <div class="h"><h2>How we got it</h2></div>
    <ol class="steps">${safe.steps.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>
    <div class="h"><h2>Your price now</h2></div>
    <ol class="steps">${pc.steps.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>
    <p class="hint">“Waiting” is what the money tied up in the plan would earn elsewhere, at your yearly rate in Settings. These are estimates, not financial advice.</p>
    <button class="btn pri" onclick="this.closest('dialog').close()">Got it</button>`);
}

// ---------- reminder ----------
const TONES = {
  friendly: (v) => `Hi ${v.first} 👋 hope you're well. Just a reminder that ${v.amount} for the ${v.item} was due on ${v.due}. ${v.left} is left. ${v.pay}Thank you! – ${v.shop}`,
  firm: (v) => `Hello ${v.first}, your payment of ${v.amount} for the ${v.item} was due on ${v.due} and is now ${v.days} days late. Please pay by ${v.by}. ${v.pay}Thank you. – ${v.shop}`,
  final: (v) => `Dear ${v.first}, this is a final reminder: ${v.amount} for the ${v.item} has been overdue since ${v.due}. ${v.left} is still unpaid. Please pay by ${v.by} or call me today. ${v.pay}– ${v.shop}`,
  twi: (v) => `${v.first}, maakye 👋 Mepa wo kyɛw, ɛyɛ nkaebɔ: ${v.amount} a ɛfa ${v.item} no ho no, ɛsɛ sɛ wotua no ${v.due}. ${v.left} na aka. ${v.pay}Medaase! – ${v.shop}`,
};
let tone = null;
async function remind(saleId) {
  const data = await load(), sale = data.sales.find((s) => s.id === saleId);
  if (!sale) return `<div class="empty">That sale doesn't exist any more.</div>`;
  const c = data.customers.find((x) => x.id === sale.customerId), st = saleState(sale, data.payments, data.today), s = data.settings;
  const suggested = suggestTone(st.daysLate, st.timesLate, st.timesOnTime);
  tone = tone && TONES[tone] ? tone : suggested;
  const row = st.rows.find((r) => r.paid < r.amount - 0.004) || st.rows.at(-1);
  const vars = { first: esc(c.name.split(" ")[0]), item: esc(sale.item), amount: ghs(st.lateAmount || (row ? row.amount - row.paid : st.balance)), due: row ? nice(row.due) : "", left: ghs(st.balance), days: st.daysLate,
    by: nice(addDays(data.today, 3)), shop: esc(s.shopName || s.ownerName || "your shop"), pay: s.momo ? `You can pay by MoMo to ${esc(s.momo)}. ` : "" };
  const why = suggested === "friendly" ? (st.timesOnTime ? `${esc(c.name.split(" ")[0])} usually pays on time` : "it's early, so start gently") : suggested === "firm" ? `it's ${st.daysLate} days late` : st.daysLate >= 30 ? "it's a month or more late" : "payments have been late before";
  return `<div class="top"><a class="iconbtn" href="#/customer/${esc(c.id)}" aria-label="Back">${ico("back")}</a><h1>Remind ${esc(c.name.split(" ")[0])}</h1></div>
    <span class="label" style="margin-top:0">How should it sound?</span>
    <div class="tones" role="group" aria-label="Tone">${[["friendly", "Friendly"], ["firm", "Firm"], ["final", "Final"], ["twi", "Twi"]].map(([k, v]) => `<button type="button" data-tone="${k}" aria-pressed="${tone === k}">${v}</button>`).join("")}</div>
    <div class="chat"><div class="bub" id="msg" contenteditable="true" aria-label="Message, you can edit it">${TONES[tone](vars)}</div></div>
    <p class="hint">Suggested: ${suggested}, because ${why}. You can edit the message before sending.${tone === "twi" ? " Please check the Twi wording before sending." : ""}</p>
    ${c.phone ? `<button class="btn wa" id="send">${ico("wa")} Open in WhatsApp</button>` : `<button class="btn" id="addPhone">Add ${esc(c.name.split(" ")[0])}'s phone number first</button><button class="btn wa" id="send" style="margin-top:9px">${ico("wa")} Choose a chat in WhatsApp</button>`}`;
}
function mountRemind(saleId) {
  document.querySelectorAll("[data-tone]").forEach((b) => b.addEventListener("click", () => { tone = b.dataset.tone; render(); }));
  $("#send")?.addEventListener("click", async () => {
    const sale = await db.get("sales", saleId), c = await db.get("customers", sale.customerId);
    const text = $("#msg").innerText.trim(), n = waNumber(c.phone);
    window.open(`https://wa.me/${n}?text=${encodeURIComponent(text)}`, "_blank", "noopener");
  });
  $("#addPhone")?.addEventListener("click", async () => { const sale = await db.get("sales", saleId); customerSheet(await db.get("customers", sale.customerId), () => render()); });
}

// ---------- insights & settings ----------
async function insights() {
  const data = await load(), o = overview(data, data.today);
  return `<div class="top"><h1>Insights</h1></div>
    <div class="tiles">
      <div class="tile">${ico("cash")}<b class="num">${ghs(o.monthIn)}</b>collected this month</div>
      <div class="tile y">${ico("tag")}<b class="num">${o.avgMargin == null ? "–" : Math.round(o.avgMargin * 100) + "%"}</b>average mark-up</div>
      <div class="tile m">${ico("trend")}<b>Likely sales next month</b>Arrives 29 Dec</div>
      <div class="tile m">${ico("users")}<b>Reliable and risky payers</b>Arrives 30 Dec</div>
      <div class="tile m">${ico("route")}<b>Collection route</b>Arrives 31 Dec</div>
      <div class="tile m">${ico("box")}<b>Reorder alerts</b>Arrives 2 Jan</div>
    </div>`;
}

async function settingsView() {
  const s = await db.settings(), keep = await db.persistent();
  const lb = s.lastBackup ? `Last backup ${nice(s.lastBackup.slice(0, 10))}` : "No backup yet";
  return `<div class="top"><h1>Settings</h1></div>
    <form id="setf" class="stack" novalidate>
      <div class="two"><label class="field"><span>Your name</span><input name="ownerName" value="${esc(s.ownerName)}" placeholder="Ama"></label>
      <label class="field"><span>Shop name</span><input name="shopName" value="${esc(s.shopName)}" placeholder="Ama's Phones"></label></div>
      <label class="field"><span>Your MoMo number (shown in reminders)</span><input name="momo" inputmode="tel" value="${esc(s.momo)}" placeholder="024 123 4567"></label>
      <div class="two"><label class="field"><span>Profit target (%)</span><input name="targetMargin" inputmode="decimal" value="${Math.round(s.targetMargin * 1000) / 10}"></label>
      <label class="field"><span>Value of money (% a year)</span><input name="yearlyRate" inputmode="decimal" value="${Math.round(s.yearlyRate * 1000) / 10}"></label></div>
      <span class="label">Look</span>
      <div class="seg" role="group" aria-label="Look">${[["auto", "Phone"], ["light", "Day"], ["dark", "Night"]].map(([k, v]) => `<button type="button" data-theme="${k}" aria-pressed="${s.theme === k}">${v}</button>`).join("")}</div>
      <button class="btn pri" type="submit">Save settings</button>
    </form>
    <div class="h"><h2>Backup</h2><span style="font-size:12px;color:var(--mut)">${lb}</span></div>
    <p class="hint" style="margin-top:0">Your records live only on this phone. Save a backup file every week and keep it somewhere safe, such as your own WhatsApp chat.</p>
    <div class="two"><button class="btn" id="exp">Save backup</button><label class="btn" for="imp">Restore</label></div>
    <input type="file" id="imp" accept="application/json,.json" hidden>
    <div class="h"><h2>Data</h2></div>
    <div class="stack"><button class="btn ghost" id="sample2">Load a sample shop</button><button class="btn ghost danger" id="wipe">Delete everything</button></div>
    <p class="hint">${keep ? "Saved on this phone." : "This browser can't save data here, so nothing will be kept after you close it."} Akonta never sends your records anywhere.</p>`;
}
function mountSettings() {
  const form = $("#setf");
  form.querySelectorAll("[data-theme]").forEach((b) => b.addEventListener("click", () => {
    form.querySelectorAll("[data-theme]").forEach((x) => x.setAttribute("aria-pressed", x === b)); applyTheme(b.dataset.theme);
  }));
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = new FormData(form), s = await db.settings();
    const tm = num(f.get("targetMargin")), yr = num(f.get("yearlyRate"));
    if (!(tm >= 0 && tm <= 500) || !(yr >= 0 && yr <= 200)) { toast("Check the two percentages"); return; }
    await db.saveSettings({ ...s, ownerName: f.get("ownerName").trim(), shopName: f.get("shopName").trim(), momo: f.get("momo").trim(), targetMargin: tm / 100, yearlyRate: yr / 100,
      theme: form.querySelector("[data-theme][aria-pressed=true]").dataset.theme });
    toast("Settings saved");
  });
  $("#exp").addEventListener("click", async () => {
    const data = await db.exportAll(), blob = new Blob([JSON.stringify(data, null, 1)], { type: "application/json" });
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: `akonta-backup-${todayISO()}.json` });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    const s = await db.settings(); await db.saveSettings({ ...s, lastBackup: new Date().toISOString() }); toast("Backup saved"); render();
  });
  $("#imp").addEventListener("change", async (e) => {
    const file = e.target.files[0]; if (!file) return;
    if (!confirm("Restoring replaces everything on this phone with the backup. Continue?")) return;
    try { await db.importAll(JSON.parse(await file.text())); toast("Backup restored"); render(); } catch (err) { toast(err.message || "Couldn't read that file"); }
  });
  $("#sample2").addEventListener("click", async () => { await loadSample(); toast("Sample shop loaded"); location.hash = "#/"; });
  $("#wipe").addEventListener("click", async () => {
    if (!confirm("Delete every customer, sale and payment on this phone? This can't be undone.")) return;
    for (const st of ["customers", "sales", "payments"]) await db.clear(st);
    toast("Everything deleted"); location.hash = "#/";
  });
}

// A clearly-labelled sample shop, so people can try Akonta before typing their own records
async function loadSample() {
  const t = todayISO(), d = (n) => addDays(t, n);
  const people = [["Kwame Mensah", "0241234567", "Madina"], ["Efua Asante", "0209876543", "Adenta"], ["Yaw Boateng", "0551112222", "Madina"], ["Abena Owusu", "0273334444", "Legon"]];
  const ids = [];
  for (const [name, phone, area] of people) { const id = db.uid(); ids.push(id); await db.put("customers", { id, name, phone, area, createdAt: Date.now(), sample: true }); }
  const mk = async (ci, item, cost, price, deposit, soldOffset, count, paidRows, lateBy = 0) => {
    const soldOn = d(soldOffset), plan = instalmentPlan({ price, deposit, count, firstDue: addDays(soldOn, 30) }).table;
    const sale = { id: db.uid(), customerId: ids[ci], item, cost, price, deposit, soldOn, how: "plan", plan, createdAt: Date.now(), sample: true };
    await db.put("sales", sale);
    if (deposit) await db.put("payments", { id: db.uid(), saleId: sale.id, customerId: ids[ci], amount: deposit, paidOn: soldOn, method: "At sale", kind: "deposit-at-sale", createdAt: Date.now() });
    for (let k = 0; k < paidRows; k++) await db.put("payments", { id: db.uid(), saleId: sale.id, customerId: ids[ci], amount: plan[k].amount, paidOn: addDays(plan[k].due, k === paidRows - 1 ? lateBy : 0), method: "MoMo", createdAt: Date.now() + k });
  };
  await mk(0, "Tecno Spark 20", 1300, 1500, 300, -69, 4, 1, 0);
  await mk(1, "Fridge", 2100, 2500, 500, -58, 8, 1, 0);
  await mk(2, "Earbuds", 180, 240, 0, -27, 2, 0);
  await mk(3, "Samsung A15", 1450, 1700, 400, -12, 4, 0);
}

// ---------- router ----------
const routes = [
  [/^#\/?$/, "home", () => home(), mountHome],
  [/^#\/customers$/, "customers", () => customers(), mountCustomers],
  [/^#\/customer\/([\w-]+)$/, "customers", (m) => customer(m[1]), (m) => mountCustomer(m[1])],
  [/^#\/sale\/new(?:\?(.*))?$/, "sale", (m) => newSale(new URLSearchParams(m[1] || "")), async () => mountNewSale(await db.settings())],
  [/^#\/remind\/([\w-]+)$/, "customers", (m) => remind(m[1]), (m) => mountRemind(m[1])],
  [/^#\/insights$/, "insights", () => insights(), null],
  [/^#\/settings$/, "settings", () => settingsView(), mountSettings],
];
let lastRoute = "";
async function render() {
  const hash = location.hash || "#/";
  let match = null, route = routes[0];
  for (const r of routes) { const m = hash.match(r[0]); if (m) { match = m; route = r; break; } }
  if (!match) { location.hash = "#/"; return; }
  if (!hash.startsWith("#/remind")) tone = null;
  const html = await route[2](match);
  const changed = hash !== lastRoute; lastRoute = hash;
  view.innerHTML = `<div class="${changed ? "view" : ""}">${html}</div>`;
  document.querySelectorAll(".tabbar a").forEach((a) => (a.dataset.tab === route[1] ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
  if (route[3]) await route[3](match);
  if (changed) { scrollTo(0, 0); view.focus({ preventScroll: true }); }
}
addEventListener("hashchange", render);
addEventListener("keydown", (e) => { if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && !document.activeElement.isContentEditable) { const q = $("#q"); if (q) { e.preventDefault(); q.focus(); } } });

(async () => {
  applyTheme((await db.settings()).theme);
  if (!(await db.persistent())) $("#banner").innerHTML = `<div class="banner">Preview mode: this browser can't save data here, so nothing is kept after you close it.</div>`;
  await render();
  if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
})();
