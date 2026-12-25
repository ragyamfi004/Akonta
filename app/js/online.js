// The only file that talks to Akonta's online database (Supabase). Plain requests, no library.
// While URL and KEY are empty there is no online copy, no sign-in screen, and Akonta works exactly as it did before.
// The key here is the "publishable" one: it is meant to be seen, and the database's own rules decide what anyone may do.
const URL_ = "", KEY = "";
export const ready = !!(URL_ && KEY);
const SESSION = "akonta-session", VERIFIER = "akonta-verifier";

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

// ---------- signing in with Google ----------
const b64 = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const read = () => { try { return JSON.parse(localStorage.getItem(SESSION)); } catch { return null; } };
const keep = (d) => { const s = { access: d.access_token, refresh: d.refresh_token, until: Date.now() + (d.expires_in - 60) * 1000, user: person(d.user) }; localStorage.setItem(SESSION, JSON.stringify(s)); return s; };
const person = (u) => ({ email: u?.email || "", name: u?.user_metadata?.given_name || u?.user_metadata?.full_name || u?.user_metadata?.name || "" });

// Leaves the app for Google's own page. The secret half of the request stays on this phone, so a stolen link is useless.
export async function signIn() {
  if (!navigator.onLine) throw problem("No internet", { offline: true });
  const secret = b64(crypto.getRandomValues(new Uint8Array(48)));
  localStorage.setItem(VERIFIER, secret);
  const half = b64(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret))));
  location.assign(`${URL_}/auth/v1/authorize?${new URLSearchParams({ provider: "google", redirect_to: location.origin + location.pathname, code_challenge: half, code_challenge_method: "s256" })}`);
  return new Promise(() => {}); // the page is leaving
}
// Back from Google: null if this wasn't a sign-in, otherwise who signed in
export async function finishSignIn() {
  const q = new URLSearchParams(location.search), code = q.get("code"), secret = localStorage.getItem(VERIFIER);
  if (!code && !q.get("error")) return null;
  history.replaceState(null, "", location.pathname + location.hash);
  if (!secret) return null; // a link somebody else made: this phone never asked to sign in
  localStorage.removeItem(VERIFIER);
  if (!code) throw problem("Google sign-in was stopped");
  const r = await ask("/auth/v1/token?grant_type=pkce", { body: { auth_code: code, code_verifier: secret } });
  if (!r.ok) throw problem("Google sign-in didn't finish");
  return keep(r.data).user;
}
export const who = () => read()?.user || null;

let refreshing = null;
async function token() {
  const s = read();
  if (!s) throw problem("Signed out", { signedOut: true });
  if (s.until > Date.now()) return s.access;
  return (refreshing ||= (async () => {
    const r = await ask("/auth/v1/token?grant_type=refresh_token", { body: { refresh_token: s.refresh } });
    if (r.ok) return keep(r.data).access;
    if (r.status >= 500 || r.status === 429) throw problem("The database is busy", { offline: true });
    const other = read(); // another tab may have renewed it first
    if (other && other.refresh !== s.refresh) return other.access;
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
  throw problem(r.data?.message || "The database refused", { status: r.status, offline: r.status >= 500 || r.status === 429, badRecord: /^2[23]/.test(r.data?.code || "") });
}
export const rpc = (name, args) => call(`/rest/v1/rpc/${name}`, { body: args });
export const myShops = () => call("/rest/v1/shops?select=id,name&order=created_at", { method: "GET" });
