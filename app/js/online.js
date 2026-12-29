// The only file that talks to Akontaa's online database (Supabase). Plain requests, no library.
// Only the testers' version has accounts until OPEN is switched on in place.js. Without accounts there is no sign-in, nothing is sent, and Akontaa works as it did before.
// Who may sign up is decided by the database: invited emails only, until open_to_all is set (private.launch).
// The key here is the "publishable" one: it is meant to be seen, and the database's own rules decide what anyone may do.
import { OPEN, TESTERS, named } from "./place.js";
const URL_ = "https://mtabeqfjlztdclyljccy.supabase.co", KEY = "sb_publishable_xCNlQ6GM7W5BGo5gakLFPw_Wbc-WxVS";
export const ready = (TESTERS || OPEN) && !!(URL_ && KEY);
export const testing = TESTERS;
const SESSION = named("akonta-session"), VERIFIER = named("akonta-verifier");

const problem = (msg, more) => Object.assign(new Error(msg), more);
async function ask(path, { method = "POST", body, token, headers = {} } = {}) {
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 25000);
  try {
    const res = await fetch(URL_ + path, { method, signal: stop.signal, headers: { apikey: KEY, ...(token ? { authorization: `Bearer ${token}` } : {}), ...(body ? { "content-type": "application/json" } : {}), ...headers }, body: body && JSON.stringify(body) });
    const text = await res.text(); let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { throw problem("Not the database", { offline: true }); } // a "buy more data" page answered instead
    return { ok: res.ok, status: res.status, data };
  } catch (e) { throw e.offline ? e : problem("No internet", { offline: true }); }
  finally { clearTimeout(t); }
}

// ---------- who is signed in ----------
const b64 = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const read = () => { try { return JSON.parse(localStorage.getItem(SESSION)); } catch { return null; } };
const keep = (d) => { const s = { access: d.access_token, refresh: d.refresh_token, until: Date.now() + (d.expires_in - 60) * 1000, user: person(d.user) }; localStorage.setItem(SESSION, JSON.stringify(s)); return s; };
const person = (u) => ({ email: u?.email || "", name: u?.user_metadata?.full_name || u?.user_metadata?.name || "" });

const HERE = () => location.origin + location.pathname;
// makes the secret, keeps it here with what it is for, and gives the half that may be sent
async function half(why) {
  const secret = b64(crypto.getRandomValues(new Uint8Array(48)));
  localStorage.setItem(VERIFIER, `${why}:${secret}`);
  return b64(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret))));
}
// ---------- email and password ----------
const SAY = { invalid_credentials: "That email and password don't match", user_already_exists: "That email already has an account. Sign in instead", email_exists: "That email already has an account. Sign in instead",
  weak_password: "That password is too easy to guess. Make it longer", email_not_confirmed: "Open the link we sent to your email first", email_address_invalid: "That email address doesn't look right",
  signup_disabled: "New accounts aren't open yet", over_email_send_rate_limit: "Too many emails were sent. Wait a few minutes", email_address_not_authorized: "Akontaa can't send emails yet", over_request_rate_limit: "Too many tries. Wait a few minutes", same_password: "That is already your password" };
async function auth(path, body, opts) {
  const r = await ask(`/auth/v1/${path}`, { body, ...opts });
  // the database turns away an email that wasn't invited, and the sign-in service reports that as its own failure
  if (path.startsWith("signup") && r.data?.error_code === "unexpected_failure") throw problem("Accounts are only for invited people for now. Check that you typed the invited email");
  if (r.status >= 500) throw problem("The database is busy", { offline: true, busy: true });
  if (!r.ok) throw problem(SAY[r.data?.error_code] || "That didn't work", { code: r.data?.error_code });
  return r.data;
}
// true when the account is open, false when the owner must first open the link sent to their email
export async function signUp({ name, email, password, terms }) {
  const d = await auth(`signup?redirect_to=${encodeURIComponent(HERE())}`, { email, password, data: { full_name: name, terms_agreed: terms }, code_challenge: await half("email"), code_challenge_method: "s256" });
  if (!d.access_token) return false;
  localStorage.removeItem(VERIFIER); keep(d); return true;
}
export async function signInEmail({ email, password }) { keep(await auth("token?grant_type=password", { email, password })); }
export async function forgot(email) { await auth(`recover?redirect_to=${encodeURIComponent(HERE())}`, { email, code_challenge: await half("reset"), code_challenge_method: "s256" }); }
export async function newPassword(password) { await auth("user", { password }, { method: "PUT", token: await token() }); }

// Back from a link in an email: null if this wasn't one of those, otherwise { reset } says if a new password is wanted
export async function finishSignIn() {
  const q = new URLSearchParams(location.search), code = q.get("code"), [why, secret] = (localStorage.getItem(VERIFIER) || "").split(":");
  if (!code && !q.get("error")) return null;
  history.replaceState(null, "", location.pathname + location.hash);
  if (!secret) return null; // a link somebody else made: this phone never asked to sign in
  localStorage.removeItem(VERIFIER);
  if (!code) throw problem("That link has expired");
  const r = await ask("/auth/v1/token?grant_type=pkce", { body: { auth_code: code, code_verifier: secret } });
  if (!r.ok) throw problem("Signing in didn't finish");
  keep(r.data); return { reset: why === "reset" };
}
export const who = () => read()?.user || null;

// A sign-in on the phone lasts for as long as Akontaa is used. Only a phone nobody has opened it on for 90 days is asked to sign in again; its book stays.
const USED = named("akonta-used"), IDLE = 90 * 864e5, CLOCK_OK = Date.UTC(2026, 11, 1); // a phone whose battery died can think it is 1970
export function stillHere(now = Date.now()) {
  if (!ready || now < CLOCK_OK) return;
  try {
    const used = Number(localStorage.getItem(USED));
    if (used >= CLOCK_OK && now - used > IDLE) localStorage.removeItem(SESSION); // the next sync notices, and Account says to sign in again
    localStorage.setItem(USED, String(now));
  } catch {}
}
// A sign-in is over only when the sign-in service itself says so, with a code. A block or a proxy page on the way has none, and these codes pass
const PASSING = ["over_request_rate_limit", "request_timeout", "conflict", "unexpected_failure"];

let refreshing = null;
async function token() {
  const s = read();
  if (!s) throw problem("Signed out", { signedOut: true });
  if (s.until > Date.now()) return s.access;
  return (refreshing ||= (async () => {
    const r = await ask("/auth/v1/token?grant_type=refresh_token", { body: { refresh_token: s.refresh } });
    if (r.ok) return keep(r.data).access;
    if (r.status >= 500 || r.status === 429) throw problem("The database is busy", { offline: true, busy: true });
    const other = read(); // another tab may have renewed it first
    if (other && other.refresh !== s.refresh) return other.access;
    if (!r.data?.error_code || PASSING.includes(r.data.error_code)) throw problem("The database is busy", { offline: true, busy: true });
    localStorage.removeItem(SESSION); throw problem("Signed out", { signedOut: true });
  })().finally(() => { refreshing = null; }));
}
export async function signOut({ others = false } = {}) {
  const s = read(); if (!s) return;
  try { const r = await ask(`/auth/v1/logout?scope=${others ? "others" : "local"}`, { token: await token() }); if (others && !r.ok) throw problem("Not done"); }
  catch (e) { if (others) throw e; } // signing out of this phone works without internet too
  if (!others) localStorage.removeItem(SESSION);
}

// ---------- the book ----------
async function call(path, opts) {
  const r = await ask(path, { ...opts, token: await token() });
  if (r.ok) return r.data;
  if (r.status === 401) { const s = read(); if (s) localStorage.setItem(SESSION, JSON.stringify({ ...s, until: 0 })); throw problem("Try again", { offline: true }); } // renewed on the next try
  // 22… and 23… are the database refusing one record's contents; anything else is not the record's fault
  throw problem(r.data?.message || "The database refused", { status: r.status, offline: r.status >= 500 || r.status === 429, busy: r.status >= 500 || r.status === 429, full: r.data?.code === "PT413", restored: r.data?.code === "PT409", badRecord: /^2[23]/.test(r.data?.code || "") });
}
export const rpc = (name, args) => call(`/rest/v1/rpc/${name}`, { body: args });
export const myShops = () => call("/rest/v1/shops?select=id,name&order=created_at", { method: "GET" });
