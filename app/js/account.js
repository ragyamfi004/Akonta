// Signing up, signing in and the online copy: the gold coin and the screens around it.
// main.js hands over the few helpers these screens share with the rest of the app.
import { coin, coinSide, spin } from "./coin.js";

const GOOGLE = `<svg class="glogo" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>`;
const TICK = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 13l4.5 4.5L19 7"/></svg>`;
const ROWS = [["customers", "Customers"], ["sales", "Sales"], ["payments", "Payments"], ["items", "Stock items"]];
const DAY = 86400000;

export function accountScreens({ db, sync, online, esc, ico, $, tidy, toast, ask, once, render, startTour }) {
  const plural = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;
  const clock = (t) => new Date(t).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  const when = (t) => { const d = new Date(t), today = new Date(), y = new Date(Date.now() - DAY); return d.toDateString() === today.toDateString() ? `today at ${clock(t)}` : d.toDateString() === y.toDateString() ? `yesterday at ${clock(t)}` : `${d.toLocaleDateString("en-GB", { day: "numeric", month: "long" })} at ${clock(t)}`; };
  const askedSample = async () => (await db.all("customers")).length;
  let shops = null, coming = null; // the shops this person already has online, once signed in

  // ---------- the coin ----------
  const gate = (coinHtml, body, cls = "") => `<section class="gate ${cls}"><div class="gcoin">${coinHtml}</div><div class="gbody">${body}</div></section>`;
  const noNet = "This needs internet. Your book still works without it.";
  const fails = (e) => (e?.offline ? noNet : `${e?.message || "That didn't work"}. Try again.`);

  // ---------- 1. signing up or in ----------
  async function welcome() {
    if (!online.ready) { location.hash = "#/"; return ""; }
    return gate(coin({ name: "Akonta", words: "Akonta · Ghana", cls: "enter" }),
      `<h1>Every cedi, accounted for.</h1><p class="say">Know who owes you, how much, and when. Even if this phone is lost.</p>
       <button class="btn gbtn" type="button" id="gGoogle">${GOOGLE}Continue with Google</button>
       <p class="err" role="alert"></p>
       <button class="txtbtn" type="button" id="gSkip">Use it without an account</button>
       <p class="fine">Signing in copies your records online. <a href="#/privacy">See what we keep</a></p>`, "gbig");
  }
  function mountWelcome() {
    if (!$(".gate")) return; spin($(".coin3"));
    $("#gGoogle").addEventListener("click", once(async () => {
      const err = $(".gate .err"); err.textContent = "";
      try { await online.signIn(); await afterSignIn(); } catch (e) { err.textContent = fails(e); }
    }));
    $("#gSkip").addEventListener("click", async () => {
      const first = !(await db.settings()).toured && !(await askedSample());
      await db.patchSettings({ skippedOnline: true }); location.hash = "#/"; if (first) startTour();
    });
  }
  // signed in: does this person already have a book online?
  async function afterSignIn() {
    shops = await online.myShops();
    location.hash = shops.length ? "#/welcome/found" : "#/welcome/name";
  }

  // ---------- 2. a new shop puts its name on the coin ----------
  async function nameShop() {
    if (!online.who()) { location.hash = "#/welcome"; return ""; }
    const s = await db.settings(), me = online.who();
    return gate(coin({ name: s.shopName, words: s.shopName || "Akonta · Ghana" }),
      `<form id="gName" novalidate>
         <h1><label for="gShop">What's your shop called?</label></h1>
         <input class="ginput" id="gShop" name="shop" maxlength="60" autocomplete="organization" autocapitalize="words" enterkeyhint="go" value="${esc(s.shopName)}" placeholder="Akosua Ventures">
         <p class="err" role="alert"></p>
         <button class="btn pri" type="submit" ${s.shopName ? "" : "disabled"}>Open my shop</button>
         <p class="fine">Signed in as ${esc(me.email)}. <button type="button" id="gOther">Not you?</button></p>
       </form>`, "gname");
  }
  function mountName() {
    const f = $("#gName"); if (!f) return; const c = $(".coin3"), btn = $("button[type=submit]", f); spin(c);
    // the name goes round the rim, and its cloth round the cedi, while it is being typed
    const draw = () => { const name = tidy(f.shop.value); c.querySelectorAll(".cside").forEach((el) => { el.innerHTML = coinSide({ name, words: name || "Akonta · Ghana" }); }); };
    let t; f.shop.addEventListener("input", () => { btn.disabled = !tidy(f.shop.value); $(".err", f).textContent = ""; clearTimeout(t); t = setTimeout(draw, 60); });
    $("#gOther").addEventListener("click", once(async () => { await online.signOut(); location.hash = "#/welcome"; }));
    f.shop.focus({ preventScroll: true });
    f.addEventListener("submit", once(async () => {
      const shopName = tidy(f.shop.value), ownerName = (await db.settings()).ownerName || tidy(online.who().name).split(" ")[0], err = $(".err", f); err.textContent = "";
      if (!shopName) { err.textContent = "Type your shop's name first."; f.shop.focus(); return; }
      btn.textContent = "Opening your shop…";
      try {
        // if the last try got through but its answer was lost, the shop is already there
        const mine = await online.myShops(), id = mine.find((x) => x.name === shopName)?.id || await online.rpc("create_shop", { name: shopName });
        if (!(await swapBooks({ id, name: shopName }))) { btn.textContent = "Open my shop"; return; }
        await db.patchSettings({ shopName, ownerName });
        await sync.join(id, shopName, { email: online.who().email });
        const first = !(await db.settings()).toured && !(await askedSample());
        f.shop.blur(); $(".coinbody", c).removeAttribute("style"); c.classList.add("struck");
        sync.now(); await new Promise((r) => setTimeout(r, 1100));
        location.hash = "#/"; if (first) startTour(); else toast("Your shop is open online");
        return true;
      } catch (e) { err.textContent = fails(e); btn.textContent = "Open my shop"; }
    }));
  }
  // a phone holds one shop's book: say so before it changes to another
  async function swapBooks(shop) {
    const other = await sync.otherShop(shop.id);
    if (!other) return true;
    const n = (await sync.count()).waiting;
    return ask(`Change to ${shop.name}?`, `This phone has the book of ${other}. It will be taken off this phone${n ? `, and ${plural(n, "record")} that never went online will be lost` : " and stays online"}.`, "Change book", !!n);
  }

  // ---------- 3. coming back on a new phone ----------
  async function foundBook() {
    if (!online.who()) { location.hash = "#/welcome"; return ""; }
    if (!shops) { try { shops = await online.myShops(); } catch (e) { return gate(coin({ name: "Akonta" }), `<h1>We couldn't look for your book.</h1><p class="say">${esc(fails(e))}</p><button class="btn pri" type="button" id="gAgain">Try again</button>`); } }
    if (!shops.length) { location.hash = "#/welcome/name"; return ""; }
    const here = (await db.all("customers")).length, one = shops[0], keepHere = here && !(await sync.otherShop(one.id));
    const hello = tidy(online.who().name).split(" ")[0];
    return gate(coin({ name: one.name, cls: "enter" }),
      `<h1>Welcome back${hello ? `, ${esc(hello)}` : ""}.</h1><p class="say">${shops.length > 1 ? "Which book belongs on this phone?" : `Your book is safe online, with every record that was synced.`}${keepHere ? ` The ${plural(here, "customer")} already on this phone will be added to it.` : ""}</p>
       ${shops.map((s, i) => `<button class="btn ${i ? "" : "pri"}" type="button" data-bring="${esc(s.id)}">Open ${esc(s.name)}</button>`).join("")}
       <p class="err" role="alert"></p><p class="gprog" role="status"></p>
       <label class="gcheck"><span>My old phone was lost or stolen<small>Sign it out so it stops getting new records</small></span><span class="switch"><input type="checkbox" id="gLost" role="switch"><i aria-hidden="true"></i></span></label>`);
  }
  function mountFound() {
    $("#gAgain")?.addEventListener("click", () => render()); if (!$("[data-bring]")) return;
    spin($(".coin3"));
    document.querySelectorAll("[data-bring]").forEach((b) => b.addEventListener("click", once(async () => {
      const shop = shops.find((s) => s.id === b.dataset.bring), err = $(".gate .err"), prog = $(".gprog"); err.textContent = "";
      if (!(await swapBooks(shop))) return;
      const c = $(".coin3"); $(".coinbody", c).removeAttribute("style"); c.classList.remove("enter"); c.classList.add("working");
      try {
        if ($("#gLost").checked) await online.signOut({ others: true });
        prog.textContent = "Bringing your book…";
        await sync.join(shop.id, shop.name, { email: online.who().email });
        const r = await sync.now({ onRows: (n) => { prog.textContent = `Bringing your book… ${plural(n, "record")}`; } });
        if (!r.ok) throw r.error || new Error("That didn't work");
        await db.patchSettings({ toured: true }); // they know Akonta already
        location.hash = "#/"; toast("Your book is on this phone");
        return true;
      } catch (e) { c.classList.remove("working"); prog.textContent = ""; err.textContent = fails(e); }
    })));
  }

  // ---------- Settings → Online copy: this phone's page beside the online page ----------
  const book = (rows, signedIn) => `<div class="book"><div class="pg"><h3>This phone</h3>${ROWS.map(([k, t]) => `<div class="row"><span>${t}</span><b>${rows[k]?.here ?? 0}</b></div>`).join("")}</div>
    <div class="pg"><h3>Online</h3>${ROWS.map(([k]) => { const r = rows[k] || { here: 0, waiting: 0 }; return `<div class="row">${!signedIn ? "" : r.waiting ? `<em>${r.waiting} to send</em>` : `<b>${r.here}</b>${TICK}`}</div>`; }).join("")}</div></div>`;
  const line = (st) => st.needsSignIn ? "Sign in again" : st.busy && !st.last ? "Syncing" : st.waiting ? `${st.waiting} to send` : st.last ? `Synced ${new Date(st.last).toDateString() === new Date().toDateString() ? clock(st.last) : new Date(st.last).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}` : "Syncing";
  // the small line on Home: two pages, filled when both copies match
  const homeLine = async () => { const st = sync.state(); return st.on || st.needsSignIn ? `<a class="syncline ${st.waiting || st.needsSignIn ? "wait" : ""}" href="#/settings/online" id="syncline"><i aria-hidden="true"></i><span>${line(st)}</span></a>` : ""; };
  const summary = () => { const st = sync.state(); return st.on || st.needsSignIn ? line(st) : "Off. Records are on this phone only"; };
  async function onlineView() {
    const st = await sync.count(), top = `<div class="top"><a class="iconbtn" href="#/settings" aria-label="Back to settings">${ico("back")}</a><h1>Online copy</h1></div>`;
    if (!st.on) return `${top}<h2 class="lead">${st.needsSignIn ? "Sign in again to keep your copy going." : "If this phone is lost, your book is not."}</h2>
      <p class="say">${st.needsSignIn ? "This phone was signed out. Your records are safe here, and new ones wait until you sign in." : "Keep a second copy online. It fills itself in whenever there is internet, and selling never waits for it."}</p>${book(st.rows, false)}
      <div class="stack"><button class="btn gbtn" type="button" id="gGoogle">${GOOGLE}Continue with Google</button><p class="err" role="alert"></p></div>
      <p class="hint">Akonta sees your name and email address, nothing else in your Google account.</p>`;
    const lead = st.busy && !st.last ? "Copying your book…" : st.waiting ? `${plural(st.waiting, "record is", "records are")} waiting${st.error === "trouble" ? "." : " for internet."}` : "Both copies match.";
    const say = st.waiting ? "They are safe on this phone. They go online by themselves when you have data again." : st.last ? `Your data has been synced, ${when(st.last)}.` : "This is the first copy, so it takes a little longer.";
    return `${top}<h2 class="lead">${lead}</h2><p class="say">${say}</p>${book(st.rows, true)}
      ${st.stuck ? `<p class="hint">${plural(st.stuck, "record")} couldn't be copied, because something in ${st.stuck === 1 ? "it is" : "them is"} missing or too big. ${st.stuck === 1 ? "It is" : "They are"} still on this phone.</p>` : ""}
      <div class="stack"><button class="btn pri" type="button" id="oNow">${st.waiting ? "Try now" : "Sync now"}</button></div>
      <p class="hint">Photos of your stock stay on this phone. Your PIN never leaves it.</p>
      <div class="list setlist"><div class="li"><span class="minicoin">${coinSide({ name: st.shopName, words: st.shopName })}</span><span class="t"><b>${esc(st.shopName || "Your shop")}</b><small>${esc(st.email || "")}</small></span></div>
        <button class="li" type="button" id="oOthers"><span class="t"><b>Sign out other phones</b><small>If a phone was lost, stolen or sold</small></span></button>
        <button class="li" type="button" id="oOut"><span class="t"><b>Sign out here</b><small>Your book stays on this phone and online</small></span></button>
        <button class="li danger" type="button" id="oDel"><span class="t"><b>Delete the online copy</b><small>Your book stays on this phone only</small></span></button></div>`;
  }
  function mountOnline() {
    $("#gGoogle")?.addEventListener("click", once(async () => { try { await online.signIn(); await afterSignIn(); } catch (e) { $(".err").textContent = fails(e); } }));
    $("#oNow")?.addEventListener("click", once(async () => { const b = $("#oNow"); b.textContent = "Syncing…"; const r = await sync.now({ retry: true }); toast(r.ok ? "Your data has been synced" : r.error?.offline ? "No internet yet. Your records are safe here." : "The online copy isn't answering. Your records are safe here."); render(); }));
    $("#oOthers")?.addEventListener("click", once(async () => {
      if (!(await ask("Sign out your other phones?", "They stop getting new records within the hour. What is already on them stays there.", "Sign them out", false))) return;
      try { await online.signOut({ others: true }); toast("Your other phones are signed out"); } catch (e) { toast(fails(e), null, null, 5000); }
    }));
    $("#oOut")?.addEventListener("click", once(async () => {
      const n = (await sync.count()).waiting;
      if (!(await ask("Sign out on this phone?", n ? `${plural(n, "record hasn't", "records haven't")} gone online yet. ${n === 1 ? "It stays" : "They stay"} on this phone and ${n === 1 ? "goes" : "go"} up when you sign in again.` : "Your book stays on this phone. New records won't go online until you sign in again.", "Sign out", false))) return;
      await sync.leave(); await online.signOut(); shops = null; toast("Signed out"); render();
    }));
    $("#oDel")?.addEventListener("click", once(async () => {
      if (!(await ask("Delete the online copy?", "Everything Akonta keeps online for this shop goes, for good. Your other phones keep what they have but stop syncing.", "Delete it"))) return;
      if (!(await ask("Are you sure?", "If this phone is lost after this, the book is lost with it, unless you have a backup file.", "Yes, delete it"))) return;
      try { await online.rpc("delete_shop", { shop: (await db.get("online", "account")).shop }); await sync.leave({ forget: true }); await online.signOut(); shops = null; toast("The online copy is deleted"); render(); }
      catch (e) { toast(fails(e), null, null, 5000); }
    }));
  }

  // coming back from Google's page
  async function start() {
    if (!online.ready) return;
    await sync.count();
    try { if (await online.finishSignIn()) await afterSignIn(); }
    catch (e) { location.hash = "#/welcome"; coming = fails(e); }
  }
  const lateError = () => { if (coming) { const e = $(".gate .err"); if (e) e.textContent = coming; coming = null; } };
  // the very first time Akonta opens on a phone, before anything is recorded
  const isNew = async () => { if (!online.ready) return false; const s = await db.settings(); return !s.toured && !s.skippedOnline && !(await db.get("online", "account")) && !(await db.all("customers")).length && !(await db.all("items")).length; };
  return { welcome, mountWelcome: () => { mountWelcome(); lateError(); }, nameShop, mountName, foundBook, mountFound, onlineView, mountOnline, homeLine, line, summary, start, isNew };
}
