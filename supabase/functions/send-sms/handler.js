// Texts a sign-in code through Arkesel, a Ghanaian SMS company. Supabase's sign-in service calls this (the "Send SMS" hook)
// and signs each call, so nobody else can make it send. Only Ghana's mobile numbers are texted: a code sent abroad costs far more.
const GHANA = /^233[25]\d{8}$/, OLDEST = 300; // seconds a signed call stays good
const bytes = (s64) => Uint8Array.from(atob(s64), (c) => c.charCodeAt(0));
const no = (status, message) => new Response(JSON.stringify({ error: { http_code: status, message } }), { status, headers: { "content-type": "application/json" } });

// Is this really from our own sign-in service? (standardwebhooks.com)
export async function signed(body, headers, secret, now = Date.now()) {
  const id = headers.get("webhook-id"), at = headers.get("webhook-timestamp"), given = headers.get("webhook-signature");
  if (!id || !at || !given || !secret || !(Math.abs(now / 1000 - Number(at)) < OLDEST)) return false;
  const key = await crypto.subtle.importKey("raw", bytes(secret.replace(/^v1,whsec_/, "")), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  for (const one of given.split(" ")) {
    const [kind, sig] = one.split(",");
    try { if (kind === "v1" && await crypto.subtle.verify("HMAC", key, bytes(sig), new TextEncoder().encode(`${id}.${at}.${body}`))) return true; } catch {} // not a signature at all
  }
  return false;
}

export async function handle(req, env, send = fetch) {
  if (!env.ARKESEL_API_KEY || !env.SMS_SENDER || !env.SEND_SMS_HOOK_SECRET) return no(500, "Text messages aren't set up");
  const body = await req.text();
  if (!(await signed(body, req.headers, env.SEND_SMS_HOOK_SECRET))) return no(401, "Not allowed");
  let to, code;
  try { const d = JSON.parse(body); to = String(d.user.phone_change || d.user.phone).replace(/^\+/, ""); code = String(d.sms.otp); } catch { return no(400, "Nothing to send"); }
  if (!GHANA.test(to) || !/^\d{6,8}$/.test(code)) return no(400, "Only Ghana mobile numbers can get a code");
  try {
    const r = await send("https://sms.arkesel.com/api/v2/sms/send", { method: "POST", signal: AbortSignal.timeout(4500), headers: { "api-key": env.ARKESEL_API_KEY, "content-type": "application/json" },
      body: JSON.stringify({ sender: env.SMS_SENDER, recipients: [to], message: `${code} is your Akontaa code. Don't share it with anyone, even someone who says they work for Akontaa.` }) });
    const answer = await r.json().catch(() => null);
    if (!r.ok || (answer?.status && answer.status !== "success")) { console.error("Arkesel refused:", r.status, answer?.status || ""); return no(502, "The text message wasn't accepted"); } // never the number or the code
  } catch (e) { console.error("Arkesel didn't answer:", e.name); return no(502, "The text message service didn't answer"); }
  return new Response("{}", { headers: { "content-type": "application/json" } });
}
