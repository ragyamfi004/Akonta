// The function that texts sign-in codes: only our own sign-in service can use it, and only for Ghana numbers.
import assert from "node:assert/strict";
import { handle } from "../../supabase/functions/send-sms/handler.js";
const secret = btoa("a secret only for this test"), env = { ARKESEL_API_KEY: "k", SMS_SENDER: "Akontaa", SEND_SMS_HOOK_SECRET: `v1,whsec_${secret}` };
const sign = async (text, key = secret) => btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign("HMAC", await crypto.subtle.importKey("raw", Uint8Array.from(atob(key), (c) => c.charCodeAt(0)), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]), new TextEncoder().encode(text)))));
let sent = [], answer = () => new Response('{"status":"success"}');
const post = async (data, { at = Math.floor(Date.now() / 1000), key, body = JSON.stringify(data), change = body } = {}) => {
  sent = []; const headers = { "webhook-id": "m1", "webhook-timestamp": String(at), "webhook-signature": `v1,bad v1,${await sign(`m1.${at}.${body}`, key)}` };
  return (await handle(new Request("https://x/", { method: "POST", headers, body: change }), env, async (url, o) => { sent.push([url, JSON.parse(o.body)]); return answer(); })).status;
};
const to = (phone, more = {}) => ({ user: { phone, ...more }, sms: { otp: "123456" } });

assert.equal(await post(to("233241234567")), 200); assert.deepEqual(sent[0][1].recipients, ["233241234567"]); assert.match(sent[0][1].message, /^123456 /);
await post(to("233241234567", { phone_change: "233501234567" })); assert.deepEqual(sent[0][1].recipients, ["233501234567"], "a changed number is proved, not the old one");
for (const [what, args, status] of [["a wrong secret", [to("233241234567"), { key: btoa("someone else") }], 401], ["an old call sent again", [to("233241234567"), { at: 1700000000 }], 401],
  ["a number changed on the way", [to("233241234567"), { change: JSON.stringify(to("233509999999")) }], 401], ["another country", [to("447700900123")], 400], ["a Ghana landline", [to("233302123456")], 400], ["nothing", [{}], 400]]) {
  assert.equal(await post(...args), status, what); assert.equal(sent.length, 0, `${what} was sent`);
}
assert.equal((await handle(new Request("https://x/", { method: "POST", body: "{}" }), env)).status, 401, "unsigned");
assert.equal((await handle(new Request("https://x/", { method: "POST", body: "{}" }), {})).status, 500, "not set up");
answer = () => new Response('{"status":"error"}', { status: 403 }); assert.equal(await post(to("233241234567")), 502);
answer = () => { throw new Error("down"); }; assert.equal(await post(to("233241234567")), 502);
console.log("ok");
