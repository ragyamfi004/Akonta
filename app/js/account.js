// Signing up, signing in and the online copy. Signing up is opening your shop: the gold coin is the lock on its shutter (front.js).
// main.js hands over the few helpers these screens share with the rest of the app.
import { coin, coinSide, spin } from "./coin.js";
import { yarnClass } from "./cloth.js";
import { LOOM } from "./wait.js";
import { TERMS_DATE } from "./legal.js";
import { weakness } from "./lock.js";
import { waNumber } from "./ledger.js";

const TICK = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 13l4.5 4.5L19 7"/></svg>`;
const ROWS = [["customers", "Customers"], ["sales", "Sales"], ["payments", "Payments"], ["items", "Stock items"]];
const DAY = 86400000;

export function accountScreens({ db, sync, online, esc, ico, $, tidy, toast, ask, once, render, startTour }) {
  const plural = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;
  const clock = (t) => new Date(t).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  const when = (t) => { const d = new Date(t), today = new Date(), y = new Date(Date.now() - DAY); return d.toDateString() === today.toDateString() ? `today at ${clock(t)}` : d.toDateString() === y.toDateString() ? `yesterday at ${clock(t)}` : `${d.toLocaleDateString("en-GB", { day: "numeric", month: "long" })} at ${clock(t)}`; };
  // the records kept on this phone from before it had an account
  const kept = async () => Object.fromEntries(await Promise.all(["customers", "sales", "payments", "items"].map(async (s) => [s, (await db.all(s)).filter((v) => !v.sample).length])));
  const hasBook = async () => Object.values(await kept()).some(Boolean);
  const listed = (k) => { const p = [[k.customers, "customer"], [k.sales, "sale"], [k.payments, "payment"], [k.items, "stock item"]].filter((x) => x[0]).map(([n, w]) => plural(n, w)); return p.length > 1 ? `${p.slice(0, -1).join(", ")} and ${p[p.length - 1]}` : p[0] || ""; };
  let shops = null, coming = null; // the shops this person already has online, once signed in

  // ---------- the coin and the shop front ----------
  let shopfront = null; // the drawing on this screen, once its code is here. Every screen works without it
  const scene = (step = "") => `<div class="gscene"><canvas width="0" height="0" aria-hidden="true"></canvas>${step}</div>`;
  const raise = async (o) => { shopfront = null; const el = $(".gscene canvas"); if (!el) return; try { const m = await import("./front.js"); if (el.isConnected) shopfront = m.front(el, o); } catch {} };
  const shopName = async () => (await db.get("online", "account"))?.shopName || "";
  const gate = (coinHtml, body, cls = "") => `<section class="gate ${cls}"><div class="gcoin">${coinHtml}</div><div class="gbody">${body}</div></section>`;
  const noNet = "This needs internet. Turn on your data and try again.";
  const fails = (e) => (e?.busy ? "Akontaa is very busy right now. Try again in a few minutes." : e?.offline ? noNet : `${e?.message || "That didn't work"}.`);

  const back = (to) => `<a class="iconbtn gback" href="${to}" aria-label="Back">${ico("back")}</a>`;
  const steps = (n) => `<div class="gsteps" role="img" aria-label="Step ${n} of 2"><i class="on"></i><i class="${n > 1 ? "on" : ""}"></i></div>`;
  const box = (name, label, more = "") => `<label class="field"><span>${label}</span><input name="${name}" ${more}></label>`;
  const secretBox = (label, auto) => `<label class="field gpass"><span>${label}</span><input name="password" type="password" autocomplete="${auto}" minlength="8" maxlength="72" autocapitalize="off" spellcheck="false"><button type="button" class="gshow" aria-label="Show password">Show</button></label>`;
  const form = (top, title, say, body, cls = "", step = "") => `<section class="gate gform ${cls}">${scene(step)}<div class="gtop">${top}</div><div class="gbody"><h1>${title}</h1>${say ? `<p class="say">${say}</p>` : ""}<form id="gForm" novalidate>${body}</form></div></section>`;

  // Shared by every form here: showing the password, and errors beside the button
  function wire(job, working) {
    const f = $("#gForm"); if (!f) return; const err = $(".err", f), btn = $("button[type=submit]", f), label = btn?.textContent;
    const show = $(".gshow", f); show?.addEventListener("click", () => { const i = f.password, on = i.type === "password"; i.type = on ? "text" : "password"; show.textContent = on ? "Hide" : "Show"; show.setAttribute("aria-label", on ? "Hide password" : "Show password"); });
    f.addEventListener("input", (e) => { const x = e.target.closest(".field.bad"); if (x) { x.classList.remove("bad"); err.textContent = ""; } });
    f.addEventListener("submit", once(async () => {
      err.textContent = ""; f.querySelectorAll(".bad").forEach((x) => x.classList.remove("bad"));
      const stop = (name, msg) => { f[name].closest(".field").classList.add("bad"); f[name].focus(); throw { message: msg, own: true }; };
      btn.textContent = working; btn.disabled = true; shopfront?.set({ work: true });
      try { return await job(f, stop); }
      catch (e) { if (!e.own && !e.offline && !e.message) throw e; err.textContent = fails(e); btn.textContent = label; shopfront?.rattle(); }
      finally { btn.disabled = false; shopfront?.set({ work: false }); }
    }));
    lateError();
  }
  const emailOf = (f, stop) => { const v = f.email.value.trim(); if (!/^\S+@\S+\.\S+$/.test(v)) stop("email", "Type your email address"); return v; };

  // Signing in with a phone number, where text messages work; otherwise email only
  const phoneBox = (value = "") => box("phone", "Phone number", `type="tel" inputmode="tel" autocomplete="tel" maxlength="20" placeholder="024 123 4567" value="${esc(value)}"`);
  const phoneOf = (f, stop, name = "phone") => { const n = online.mobile(f[name].value); if (!n) stop(name, "Type a Ghana mobile number, such as 024 123 4567"); return n; };
  const loginOf = (f, stop) => { if (!f.login) return { email: emailOf(f, stop) }; const v = f.login.value.trim();
    if (!v) stop("login", "Type your phone number or email"); if (!v.includes("@")) return { phone: phoneOf(f, stop, "login") };
    if (!/^\S+@\S+\.\S+$/.test(v)) stop("login", "Type your email address"); return { email: v }; };

  // ---------- 1. the first screen ----------
  async function welcome() {
    if (!online.ready) { location.hash = "#/"; return ""; }
    if (online.who() && !(await locked())) { location.hash = "#/"; return ""; }
    const a = await db.get("online", "account");
    if (online.who() && !a) { location.hash = "#/welcome/found"; return ""; } // stopped half way: carry on with the shop
    const old = !a && (await hasBook()) ? await kept() : null;
    if (old) return gate(`<div class="gcloth ${yarnClass("Akontaa")}" aria-hidden="true"></div>${coin({ name: "Akontaa", words: "Akontaa · Ghana", cls: "enter" })}`,
      `<h1>Keep your book online too.</h1><p class="say">Your ${listed(old)} stay on this phone, and a copy goes under your account. If the phone is lost, sign in on another one and your book is there.</p>
        <a class="btn pri" href="#/welcome/new">Create account</a><a class="btn" href="#/welcome/signin">Sign in</a>
        <p class="fine"><a href="#/">Not now</a> · <a href="#/privacy">See what we keep</a></p>`, "gbig");
    return gate(a ? scene() : `<div class="gcloth ${yarnClass("Akontaa")}" aria-hidden="true"></div>${coin({ name: "Akontaa", words: "Akontaa · Ghana", cls: "enter" })}`,
      a ? `<h1>${esc(a.shopName)} is closed.</h1><p class="say">You signed out on this phone. Sign in to open the book again.</p>
        <a class="btn pri" href="#/welcome/signin">Sign in</a><a class="btn" href="#/welcome/new">Create a new account</a>`
      : `<h1>Every cedi, accounted for.</h1><p class="say">Know who owes you, how much, and when. Even if this phone is lost.</p>
        <a class="btn pri" href="#/welcome/new">Create account</a><a class="btn" href="#/welcome/signin">Sign in</a>
        <p class="fine">Your records are kept online under your account. <a href="#/privacy">See what we keep</a></p>`, "gbig");
  }
  const mountWelcome = async () => {
    const c = $(".coin3"); if (c) { spin(c); setTimeout(() => import("./front.js").catch(() => {}), 1200); return; } // ready before it is needed
    await raise({ name: await shopName(), closed: true });
  };

  // ---------- 2. create an account ----------
  const emailBox = (value = "") => box("email", "Email", `type="email" inputmode="email" autocomplete="email" autocapitalize="off" maxlength="120" value="${esc(value)}"`);
  const byPhone = () => online.phones && typed.by !== "email";
  const loginBox = () => (byPhone() ? phoneBox(typed.phone) : emailBox(typed.email)), other = () => `Use ${byPhone() ? "your email" : "your phone number"} instead`;
  let typed = {}; // the name and email, kept while the terms are being read (never the password)
  async function create() {
    return form(back("#/welcome"), "Create your account", "",
      `${box("fullName", "Your full name", `autocomplete="name" autocapitalize="words" maxlength="60" value="${esc(typed.fullName || "")}"`)}
       ${loginBox()}${online.phones ? `<button type="button" class="gswap" id="gSwap">${other()}</button>` : ""}
       ${secretBox("Password, 8 letters or more", "new-password")}
       <label class="gcheck"><span>I agree to the <a href="#/terms">terms</a> and <a href="#/privacy">privacy page</a><small>Your details are used only to run your account, and are kept online in London</small></span><span class="switch"><input type="checkbox" name="agree" role="switch"><i aria-hidden="true"></i></span></label>
       <p class="err" role="alert"></p>
       ${online.testing ? `<p class="gnote"><b>This is the testers' version.</b> Use a made-up shop and made-up customers, not real people's details.</p>` : ""}
       <button class="btn pri" type="submit">Continue</button>
       <p class="fine">Already have an account? <a href="#/welcome/signin">Sign in</a></p>`, "", steps(1));
  }
  const mountCreate = () => { const g = $("#gForm"), done = () => [g.fullName.value.trim().length > 1, g.phone ? !!online.mobile(g.phone.value) : /^\S+@\S+\.\S+$/.test(g.email.value.trim()), g.password.value.length > 7, g.agree.checked].filter(Boolean).length * 0.07;
    if (g) raise({ up: done() }).then(() => shopfront?.set({ up: done() }));
    const note = () => { typed = { ...typed, fullName: g.fullName.value, ...(g.phone ? { phone: g.phone.value } : { email: g.email.value }) }; shopfront?.set({ up: done() }); };
    g?.addEventListener("input", note);
    $("#gSwap")?.addEventListener("click", () => { const now = byPhone() ? "phone" : "email"; note(); typed.by = now === "phone" ? "email" : "phone"; g[now].closest(".field").outerHTML = loginBox(); $("#gSwap").textContent = other(); $(".err", g).textContent = ""; g[typed.by].focus(); shopfront?.set({ up: done() }); });
    wire(async (f, stop) => {
    const name = tidy(f.fullName.value); if (!name) stop("fullName", "Type your name");
    const phone = f.phone ? phoneOf(f, stop) : "", email = phone ? "" : emailOf(f, stop), password = f.password.value;
    if (password.length < 8) stop("password", "Use at least 8 letters or numbers in your password");
    if (weakness(password, phone ? [name, phone, `+${phone}`, `0${phone.slice(3)}`] : [name, email, email.split("@")[0]])) stop("password", "That password is too easy to guess. Don't use your name, your email, your number or a run like 12345678");
    if (!f.agree.checked) { f.agree.focus(); throw { message: "Read the terms and privacy page, then switch on “I agree”", own: true }; }
    if (phone) {
      if (!(await online.signUpPhone({ name, phone, password, terms: TERMS_DATE }))) { expect({ phone, why: "new", name, terms: TERMS_DATE }, password); location.hash = "#/welcome/code"; return true; }
    } else if (!(await online.signUp({ name, email, password, terms: TERMS_DATE }))) { sentTo = email; sentWhy = "open"; location.hash = "#/welcome/email"; return true; }
    typed = {}; await afterSignIn(); return true;
  }, "Creating your account…"); };

  // ---------- 3. sign in ----------
  async function signin() {
    const a = await db.get("online", "account");
    return form(back("#/welcome"), "Sign in", "",
      `${online.phones ? box("login", "Phone number or email", `type="text" autocomplete="username" autocapitalize="off" spellcheck="false" maxlength="120" value="${esc(a?.email || "")}"`) : box("email", "Email", `type="email" inputmode="email" autocomplete="username" autocapitalize="off" maxlength="120" value="${esc(a?.email || "")}"`)}
       ${secretBox("Password", "current-password")}
       <p class="err" role="alert"></p>
       <button class="btn pri" type="submit">Sign in</button>
       <p class="fine">${online.testing && !online.phones ? "Forgot your password? Ask the person who invited you." : `<a href="#/welcome/forgot">Forgot your password?</a>`}</p><p class="fine">New to Akontaa? <a href="#/welcome/new">Create account</a></p>`, "few");
  }
  const mountSignin = async () => { wire(async (f, stop) => {
    const login = loginOf(f, stop), password = f.password.value; if (!password) stop("password", "Type your password");
    await online.signIn({ ...login, password }); shopfront?.set({ up: 1, work: false }); await afterSignIn(); return true;
  }, "Signing in…"); await raise({ name: await shopName() }); };

  // ---------- forgotten password ----------
  let sentTo = "", sentWhy = "";
  const phoneOnly = online.phones && online.testing; // the testers' version can text, but not send emails yet
  const forgotView = async () => online.phones ? form(back("#/welcome/signin"), "Forgot your password?", phoneOnly ? "Type your phone number and we'll text you a code." : "Type your phone number or email and we'll send you a way to choose a new one.",
    `${phoneOnly ? phoneBox() : box("login", "Phone number or email", 'type="text" autocomplete="username" autocapitalize="off" spellcheck="false" maxlength="120"')}<p class="err" role="alert"></p><button class="btn pri" type="submit">Send it</button>${phoneOnly ? `<p class="fine">Signed up with your email? Ask the person who invited you.</p>` : ""}`, "few") : form(back("#/welcome/signin"), "Forgot your password?", "Type your email and we'll send you a link to choose a new one.",
    `${box("email", "Email", 'type="email" inputmode="email" autocomplete="email" autocapitalize="off" maxlength="120"')}<p class="err" role="alert"></p><button class="btn pri" type="submit">Send the link</button>`, "few");
  const mountForgot = () => { raise(); wire(async (f, stop) => { const { phone, email } = f.phone ? { phone: phoneOf(f, stop) } : loginOf(f, stop);
    if (phone) { await online.forgotPhone(phone); expect({ phone, why: "reset" }); location.hash = "#/welcome/code"; return true; }
    await online.forgot(email); sentTo = email; sentWhy = "reset"; location.hash = "#/welcome/email"; return true; }, "Sending…"); };
  const emailView = async () => !sentTo ? (location.hash = "#/welcome", "") : form(back("#/welcome/signin"), "Check your email",
    sentWhy === "reset" ? `If ${esc(sentTo)} has an account, a link to choose a new password is on its way.` : `We sent a link to ${esc(sentTo)}. Open it on this phone to finish creating your account.`,
    `<p class="err" role="alert"></p><p class="fine">Nothing after a few minutes? Look in your spam folder.</p>`, "few");
  const passwordView = async () => !online.who() ? (location.hash = "#/welcome", "") : form("", "Choose a new password", "", `${secretBox("New password, 8 letters or more", "new-password")}<p class="err" role="alert"></p><button class="btn pri" type="submit">Save password</button>`, "few");
  const mountPassword = () => { raise(); wire(async (f, stop) => { if (f.password.value.length < 8) stop("password", "Use at least 8 letters or numbers in your password");if (weakness(f.password.value, [online.who()?.name, online.who()?.login, waNumber(online.who()?.phone)])) stop("password", "That password is too easy to guess"); await online.newPassword(f.password.value); toast("Your password is changed"); await afterSignIn(); return true; }, "Saving…"); };

  // ---------- the code texted to a phone number ----------
  // Which number is waiting for its code, kept for this visit because reading a text can make a small phone reload the page.
  // The password is only ever in memory: if it is gone, a new one is chosen after the code.
  const AWAIT = "akonta-code", GAP = 60;
  let secret = "", ticking = null;
  const awaited = () => { try { return JSON.parse(sessionStorage.getItem(AWAIT)); } catch { return null; } };
  const expect = (x, password = "") => { secret = password; sessionStorage.setItem(AWAIT, JSON.stringify({ ...x, at: Date.now() })); };
  const codeView = async () => { const w = online.phones && awaited(); if (!w) { location.hash = "#/welcome"; return ""; } const n = esc(online.localNumber(w.phone));
    return form(back(w.why === "new" ? "#/welcome/new" : "#/welcome/forgot"), "Type the code", w.why === "new" ? `We sent a text message with 6 numbers to <b>${n}</b>.` : `If <b>${n}</b> has an account, a text message with 6 numbers is on its way.`,
      `${box("code", "Code", 'type="text" class="gcode" inputmode="numeric" autocomplete="one-time-code" maxlength="7"')}<p class="err" role="alert"></p><button class="btn pri" type="submit">Continue</button>
       <p class="fine"><button type="button" id="gAgainCode" disabled>Send a new code</button><span id="gGap"></span></p>
       ${w.why === "new" ? `<p class="fine">Nothing came? This number may already have an account. <a href="#/welcome/signin">Sign in</a></p>` : ""}`, "few"); };
  function mountCode() {
    raise(); const f = $("#gForm"), again = $("#gAgainCode"); if (!f) return;
    const tick = () => { const left = Math.ceil(GAP - (Date.now() - (awaited()?.at || 0)) / 1000), wait = left > 0 && left <= GAP; if (!again.isConnected) return clearInterval(ticking); again.disabled = wait; $("#gGap").textContent = wait ? ` in ${left} s` : ""; };
    clearInterval(ticking); ticking = setInterval(tick, 1000); tick();
    again.addEventListener("click", once(async () => { const w = awaited(), err = $(".err", f); err.textContent = ""; if (!w) return;
      try { await (w.why === "new" ? online.resendCode(w.phone) : online.forgotPhone(w.phone)); expect(w, secret); tick(); toast("A new code is on its way"); } catch (e) { err.textContent = fails(e); } }));
    f.addEventListener("input", () => { if (f.code.value.replace(/\D/g, "").length === 6 && !$("button[type=submit]", f).disabled) f.requestSubmit(); }); // the last number typed, or filled in by the phone, is enough
    wire(async (f, stop) => {
      const w = awaited(), code = f.code.value.replace(/\D/g, ""); if (code.length !== 6) stop("code", "Type the 6 numbers from the text message");
      if (w.why === "new") await online.confirmPhone({ ...w, code, password: secret }); else await online.resetWithCode({ phone: w.phone, code });
      const choose = w.why !== "new" || !secret; sessionStorage.removeItem(AWAIT); secret = ""; typed = {};
      if (choose) location.hash = "#/welcome/password"; else await afterSignIn();
      return true;
    }, "Checking…");
  }

  // signed in: does this person already have a shop?
  async function afterSignIn() {
    shops = await online.myShops();
    const a = await db.get("online", "account"), mine = a && shops.find((x) => x.id === a.shop);
    // this phone's shop is no longer online and nothing took its place (an older copy was put back): its book moves into a new one
    if (a && !shops.length && a.email && a.email === online.who().login) await sync.leave({ forget: true });
    if (mine) { await sync.join(mine.id, mine.name, { email: online.who().login }); sync.now(); location.hash = "#/"; toast(`Welcome back${first() ? ", " + first() : ""}`); return; } // the same shop's book is still on this phone
    location.hash = shops.length ? "#/welcome/found" : "#/welcome/shop";
  }
  const first = () => tidy(online.who()?.name).split(" ")[0];

  // ---------- 4. the shop: its name is painted on the sign while it is typed ----------
  async function shopView() {
    if (!online.who()) { location.hash = "#/welcome"; return ""; }
    const s = await db.settings(), old = (await sync.otherShop("")) ? "" : listed(await kept());
    return form("", "Tell us about your shop", "",
      `${box("shopName", "Shop name", `autocomplete="organization" autocapitalize="words" maxlength="60" value="${esc(s.shopName)}"`)}
       ${box("phone", "Phone number", `type="tel" inputmode="tel" autocomplete="tel" maxlength="20" value="${esc(s.phone || s.momo || online.localNumber(online.who().phone))}"`)}
       ${box("area", "Town or area", `autocomplete="address-level2" autocapitalize="words" maxlength="60" value="${esc(s.area || "")}"`)}
       <p class="err" role="alert"></p>
       ${old ? `<p class="gnote"><b>Your book comes with you.</b> The ${old} on this phone will be copied into your account. Nothing is taken off the phone.</p>` : ""}
       <p class="fine">Your number is saved with your account and shown as your MoMo number in reminders. You can change it in Settings.</p>
       <button class="btn pri" type="submit">Finish</button>
       <p class="fine">Signed in as ${esc(online.who().login)}. <button type="button" id="gOther">Not you?</button></p>`, "", steps(2));
  }
  function mountShop() {
    const f = $("#gForm"); if (!f) return;
    const now = () => ({ name: tidy(f.shopName.value), up: 0.28 + 0.1 * [f.shopName.value.trim(), f.phone.value.replace(/\D/g, "").length > 8, f.area.value.trim()].filter(Boolean).length });
    let t; f.addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => shopfront?.set(now()), 90); });
    raise(now()).then(() => shopfront?.set(now()));
    $("#gOther").addEventListener("click", once(async () => { await online.signOut(); location.hash = "#/welcome"; }));
    wire(async (f, stop) => {
      const shopName = tidy(f.shopName.value), phone = tidy(f.phone.value), area = tidy(f.area.value);
      if (!shopName) stop("shopName", "Type your shop's name");
      if (phone.replace(/\D/g, "").length < 9) stop("phone", "Type your phone number, such as 024 123 4567");
      // if the last try got through but its answer was lost, the shop is already there
      const mine = await online.myShops(), id = mine.find((x) => x.name === shopName)?.id || await online.rpc("create_shop", { name: shopName });
      if (!(await swapBooks({ id, name: shopName }))) throw { message: "Your shop wasn't opened", own: true };
      const s = await db.settings();
      await sync.join(id, shopName, { email: online.who().login });
      await db.patchSettings({ shopName, phone, area, ownerName: s.ownerName || first(), momo: s.momo || phone });
      sync.now(); location.hash = "#/welcome/ready"; return true;
    }, "Opening your shop…");
  }

  // ---------- 5. the account is ready ----------
  const card = async () => { const s = await db.settings(), st = sync.state(), name = online.who()?.name || s.ownerName, rows = [["Name", name], [/@/.test(st.email) ? "Email" : "Sign in with", waNumber(st.email) && waNumber(st.email) === waNumber(s.phone) ? "" : st.email], ["Phone", s.phone], ["Area", s.area]].filter((r) => r[1]);
    return `<div class="acard"><span class="minicoin">${coinSide({ name: st.shopName, words: st.shopName })}</span><h2>${esc(st.shopName)}</h2><dl>${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl></div>`; };
  const moved = (st) => st.waiting ? (st.busy ? `Copying your book online… ${plural(st.waiting, "record")} to go` : `${plural(st.waiting, "record")} still to copy. ${st.waiting === 1 ? "It is" : "They are"} safe on this phone and ${st.waiting === 1 ? "goes" : "go"} online by ${st.waiting === 1 ? "itself" : "themselves"}.`) : st.stuck && st.last ? `${plural(st.stuck, "record")} couldn't be copied and ${st.stuck === 1 ? "is" : "are"} still on this phone. The rest of your book is online.` : st.last ? `Your whole book is online: ${listed(st.rows ? Object.fromEntries(Object.entries(st.rows).map(([k, r]) => [k, r.here])) : {})}.` : "Copying your book online…";
  const moving = async () => (await hasBook()) ? `<p class="gprog" role="status" id="gMoved">${moved(sync.state())}</p>` : "";
  const progress = (st) => { const el = $("#gMoved"); if (el && el.textContent !== moved(st)) el.textContent = moved(st); }; // main.js calls this as the copy goes up
  const readyView = async () => !sync.state().on ? (location.hash = "#/welcome", "") : `<section class="gate gform gready">${scene()}<div class="gbody"><h1>Your account is ready${first() ? `, ${esc(first())}` : ""}.</h1><p class="say">Sign in with it on any phone and your book will be there.</p>${await card()}${await moving()}<button class="btn pri" type="button" id="gOpen">Open my book</button></div></section>`;
  const mountReady = () => { raise({ name: sync.state().shopName, up: 1, greet: true }); $("#gOpen")?.addEventListener("click", async () => { const tour = !(await db.settings()).toured; location.hash = "#/"; if (tour) startTour(); }); };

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
    if (!shops) { try { shops = await online.myShops(); } catch (e) { return gate(scene(), `<h1>We couldn't look for your book.</h1><p class="say">${esc(fails(e))}</p><button class="btn pri" type="button" id="gAgain">Try again</button>`); } }
    if (!shops.length) { location.hash = "#/welcome/shop"; return ""; }
    const here = (await db.all("customers")).length, one = shops[0], keepHere = here && !(await sync.otherShop(one.id));
    const hello = first();
    return gate(scene(),
      `<h1>Welcome back${hello ? `, ${esc(hello)}` : ""}.</h1><p class="say">${shops.length > 1 ? "Which book belongs on this phone?" : `Your book is safe online, with every record that was synced.`}${keepHere ? ` The ${plural(here, "customer")} already on this phone will be added to it.` : ""}</p>
       ${shops.map((s, i) => `<button class="btn ${i ? "" : "pri"}" type="button" data-bring="${esc(s.id)}">Open ${esc(s.name)}</button>`).join("")}
       <p class="err" role="alert"></p><p class="gprog" role="status"></p>
       <label class="gcheck"><span>My old phone was lost or stolen<small>Sign it out so it stops getting new records</small></span><span class="switch"><input type="checkbox" id="gLost" role="switch"><i aria-hidden="true"></i></span></label>`);
  }
  function mountFound() {
    raise({ name: shops?.[0]?.name || "", up: shops ? 0.12 : 0 }); $("#gAgain")?.addEventListener("click", () => render()); if (!$("[data-bring]")) return;
    document.querySelectorAll("[data-bring]").forEach((b) => b.addEventListener("click", once(async () => {
      const shop = shops.find((s) => s.id === b.dataset.bring), err = $(".gate .err"), prog = $(".gprog"); err.textContent = "";
      if (!(await swapBooks(shop))) return;
      shopfront?.set({ name: shop.name, work: true });
      try {
        if ($("#gLost").checked) await online.signOut({ others: true });
        prog.textContent = "Bringing your book…";
        await sync.join(shop.id, shop.name, { email: online.who().login });
        const r = await sync.now({ onRows: (n) => { prog.textContent = `Bringing your book… ${plural(n, "record")}`; shopfront?.set({ up: 1 - 0.88 / (1 + n / 150) }); } });
        if (!r.ok) throw r.error || new Error("That didn't work");
        await db.patchSettings({ toured: true }); // they know Akontaa already
        location.hash = "#/"; toast("Your book is on this phone");
        return true;
      } catch (e) { shopfront?.set({ work: false, up: 0.12 }); shopfront?.rattle(); prog.textContent = ""; err.textContent = fails(e); }
    })));
  }

  // ---------- Settings → Online copy: this phone's page beside the online page ----------
  const book = (rows, signedIn) => `<div class="book"><div class="pg"><h3>This phone</h3>${ROWS.map(([k, t]) => `<div class="row"><span>${t}</span><b>${rows[k]?.here ?? 0}</b></div>`).join("")}</div>
    <div class="pg"><h3>Online</h3>${ROWS.map(([k]) => { const r = rows[k] || { here: 0, waiting: 0 }; return `<div class="row">${!signedIn ? "" : r.waiting ? `<em>${r.waiting} to send</em>` : `<b>${r.here}</b>${TICK}`}</div>`; }).join("")}</div></div>`;
  const line = (st) => st.needsSignIn ? "Sign in again" : st.busy && !st.last ? "Syncing" : st.waiting ? `${st.waiting} to send` : st.last ? `Synced ${new Date(st.last).toDateString() === new Date().toDateString() ? clock(st.last) : new Date(st.last).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}` : "Syncing";
  // the small line on Home: two pages, filled when both copies match
  // shown on Home until the book has an account
  const NOT_NOW = 7;
  async function moveCard(s) {
    if (!online.ready || (await db.get("online", "account")) || !(await hasBook()) || (s.moveSnooze && Date.now() < s.moveSnooze)) return "";
    return `<div class="check thin backupnote" role="note"><b>Your book is only on this phone</b>Create an account and a copy is kept online, so a lost or broken phone doesn't take your records with it. <div><button type="button" id="homeMove">Create account</button> <button type="button" id="laterMove">Not now</button></div></div>`;
  }
  const mountMove = () => {
    $("#homeMove")?.addEventListener("click", () => { location.hash = "#/welcome"; });
    $("#laterMove")?.addEventListener("click", once(async () => { await db.patchSettings({ moveSnooze: Date.now() + NOT_NOW * DAY }); render(); }));
  };
  const homeLine = async () => { const st = sync.state(); return st.on || st.needsSignIn ? `<a class="syncline ${st.busy && !st.last ? "busy" : ""} ${st.waiting || st.needsSignIn ? "wait" : ""}" href="#/settings/online" id="syncline"><i aria-hidden="true"></i><span>${line(st)}</span></a>` : ""; };
  const summary = () => { const st = sync.state(); if (!st.email && !st.on) return "Keep a copy of your book online"; return st.email ? `${st.email} · ${line(st)}` : line(st); };
  async function onlineView() {
    const st = await sync.count(), top = `<div class="top"><a class="iconbtn" href="#/settings" aria-label="Back to settings">${ico("back")}</a><h1>Account</h1></div>`;
    if (!(await db.get("online", "account"))) return `${top}<h2 class="lead">Your book is only on this phone.</h2><p class="say">With an account, a copy is kept online. If this phone is lost or broken, sign in on another one and your book is there.</p>
      <div class="stack"><a class="btn pri" href="#/welcome/new">Create account</a><a class="btn" href="#/welcome/signin">Sign in</a></div>`;
    const lead = !st.on ? "Sign in again to keep syncing." : st.busy && !st.last ? "Copying your book…" : st.waiting ? `${plural(st.waiting, "record is", "records are")} waiting${["trouble", "busy", "full"].includes(st.error) ? "." : " for internet."}` : "Your book is synced.";
    const say = !st.on ? "Your records are safe on this phone, and new ones wait until you sign in." : st.waiting && st.error === "full" ? "They are safe on this phone, but your online copy is full. Save a backup, then tell us with Report a problem in Settings." : st.waiting && st.error === "busy" ? "They are safe on this phone. Akontaa is very busy right now, so they go online by themselves in a few minutes." : st.waiting && (st.last || !st.busy) ? "They are safe on this phone. They go online by themselves when you have data again." : st.last ? `Last synced ${when(st.last)}.` : "This is the first copy, so it takes a little longer.";
    return `${top}${await card()}${st.on && st.busy && !st.last ? `<div class="weaves">${LOOM}</div>` : ""}<h2 class="lead">${lead}</h2><p class="say">${say}</p>${book(st.rows, st.on)}
      ${st.stuck ? `<p class="hint">${plural(st.stuck, "record")} couldn't be copied, because something in ${st.stuck === 1 ? "it is" : "them is"} missing or too big. ${st.stuck === 1 ? "It is" : "They are"} still on this phone.</p>` : ""}
      <div class="stack">${st.on ? `<button class="btn pri" type="button" id="oNow">${st.waiting ? "Try now" : "Sync now"}</button>` : `<a class="btn pri" href="#/welcome/signin">Sign in</a>`}</div>
      <p class="hint">Photos of your stock stay on this phone. Your PIN never leaves it.</p>
      <div class="list setlist"><a class="li" href="#/settings/shop"><span class="t"><b>Change shop details</b><small>Name, phone and area</small></span><span class="a chev" aria-hidden="true">›</span></a>
        ${st.on ? `<button class="li" type="button" id="oOthers"><span class="t"><b>Sign out other phones</b><small>If a phone was lost, stolen or sold</small></span></button>
        <button class="li" type="button" id="oOut"><span class="t"><b>Sign out</b><small>The book closes on this phone until you sign in</small></span></button>
        <button class="li danger" type="button" id="oDel"><span class="t"><b>Delete account</b><small>Removes everything online and on this phone</small></span></button>` : ""}</div>`;
  }
  function mountOnline() {
    $("#oNow")?.addEventListener("click", once(async () => { const b = $("#oNow"); b.textContent = "Syncing…"; const r = await sync.now({ retry: true }); toast(r.ok ? "Your data has been synced" : r.error?.full ? "Your online copy is full. Your records are safe here." : r.error?.busy ? "Akontaa is very busy. Your records are safe here and go up by themselves." : r.error?.offline ? "No internet yet. Your records are safe here." : "The online copy isn't answering. Your records are safe here."); render(); }));
    $("#oOthers")?.addEventListener("click", once(async () => {
      if (!(await ask("Sign out your other phones?", "They stop getting new records within the hour. What is already on them stays there.", "Sign them out", false))) return;
      try { await online.signOut({ others: true }); toast("Your other phones are signed out"); } catch (e) { toast(fails(e), null, null, 5000); }
    }));
    $("#oOut")?.addEventListener("click", once(async () => {
      const n = (await sync.count()).waiting;
      if (!(await ask("Sign out on this phone?", n ? `${plural(n, "record hasn't", "records haven't")} gone online yet. ${n === 1 ? "It stays" : "They stay"} on this phone and ${n === 1 ? "goes" : "go"} up when you sign in again.` : "Your book is safe online. You'll need internet to sign in again.", "Sign out", false))) return;
      await sync.leave(); await online.signOut(); shops = null; location.hash = "#/welcome";
    }));
    $("#oDel")?.addEventListener("click", once(async () => {
      if (!(await ask("Delete your account?", "Every customer, sale, payment and item goes, online and on this phone. This can't be undone, so save a backup first in Settings.", "Delete account"))) return;
      if (!(await ask("Are you sure?", "Nobody can bring it back after this.", "Yes, delete it"))) return;
      try { await online.rpc("delete_account", {}); await sync.leave({ forget: true, wipe: true }); await online.signOut(); shops = null; location.hash = "#/welcome"; toast("Your account is deleted"); }
      catch (e) { toast(fails(e), null, null, 5000); }
    }));
  }

  // coming back from a link in an email
  async function start() {
    if (!online.ready) return;
    await sync.count();
    try { const back = await online.finishSignIn(); if (back) { if (back.reset) location.hash = "#/welcome/password"; else await afterSignIn(); } }
    catch (e) { coming = fails(e); location.hash = "#/welcome/signin"; }
  }
  const lateError = () => { if (coming) { const e = $(".gate .err"); if (e) e.textContent = coming; coming = null; } };
  // Akontaa opens only for someone with an account. A sign-in that ran out doesn't lock the shop: selling goes on, and Account asks to sign in again.
  // A phone that already had a book before accounts came is never locked out of it, with or without internet: Home asks to move it instead.
  async function locked() { if (!online.ready) return false; const a = await db.get("online", "account"); return a ? !a.signedIn && !a.expired : !(await hasBook()); }
  const G = "gate", screens = [["", welcome, mountWelcome], ["/new", create, mountCreate], ["/signin", signin, mountSignin], ["/forgot", forgotView, mountForgot], ["/code", codeView, mountCode], ["/email", emailView, () => raise()], ["/password", passwordView, mountPassword],
    ["/shop", shopView, mountShop], ["/ready", readyView, mountReady], ["/found", foundBook, mountFound]];
  const routes = screens.map(([path, view, mount]) => [new RegExp(`^#/welcome${path}$`), G, () => (online.ready ? view() : (location.hash = "#/", "")), () => mount()]);
  return { routes, locked, onlineView, mountOnline, homeLine, moveCard, mountMove, progress, line, summary, start };
}
