// Backup files with a password: the whole file is scrambled (AES-256-GCM) with a key made from the owner's password
// (PBKDF2, 600,000 rounds, so guessing is slow). The password itself is never kept. This phone keeps only the finished
// key, in a form the browser won't give back, so weekly backups don't ask for the password each time.
const ROUNDS = 600000, enc = new TextEncoder();
const to64 = (buf) => { const b = new Uint8Array(buf); let s = ""; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); };
const from64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const clean = (password) => String(password).normalize("NFC").trim(); // phone keyboards like to add a space at the end
const stamped = (file) => enc.encode(`akonta|${file.exportedAt}`); // the date can be read without the password, but not changed

// what is wrong with this password, or "" if it will do
export function weakness(password, names = []) {
  const p = clean(password), low = p.toLowerCase().replace(/\s/g, "");
  if (p.length < 8) return `${8 - p.length} more to go`;
  if (new Set(low).size < 4 || /^(?:0?1234567|abcdefg|qwertyu|password|akonta)/.test(low)) return "Too easy to guess";
  if (names.some((n) => n && String(n).toLowerCase().replace(/\s/g, "") === low)) return "Don't use your own name or the shop's";
  return "";
}
async function keyFrom(password, salt, rounds) {
  const base = await crypto.subtle.importKey("raw", enc.encode(clean(password)), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: from64(salt), iterations: rounds }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
export async function newLock(password) {
  const salt = to64(crypto.getRandomValues(new Uint8Array(16)));
  return { key: await keyFrom(password, salt, ROUNDS), salt, rounds: ROUNDS };
}
export async function lockFile(data, lock) {
  const iv = crypto.getRandomValues(new Uint8Array(12)), file = { app: "akonta", locked: 1, exportedAt: data.exportedAt, salt: lock.salt, rounds: lock.rounds, iv: to64(iv) };
  file.data = to64(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: stamped(file) }, lock.key, enc.encode(JSON.stringify(data))));
  return file;
}
export const isLocked = (file) => file?.app === "akonta" && !!file.locked;
// is this a locked file this version can read? (a made-up file could ask for so many rounds that the phone hangs)
export function checkLocked(file) {
  if (file.locked !== 1) throw new Error("This backup is from a newer Akontaa. Open Akontaa with data on to update it.");
  const text = (v) => typeof v === "string" && v.length > 0;
  if (![file.salt, file.iv, file.data, file.exportedAt].every(text) || !Number.isInteger(file.rounds) || file.rounds < 100000 || file.rounds > 2000000) throw new Error("That backup file is damaged.");
}
// the lock this password makes for this file, to open it with
export const lockFor = async (password, file) => ({ key: await keyFrom(password, file.salt, file.rounds), salt: file.salt, rounds: file.rounds });
// the records inside, or null if this isn't the right password (or the file was changed)
export async function openFile(file, lock) {
  try { return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: from64(file.iv), additionalData: stamped(file) }, lock.key, from64(file.data)))); } catch { return null; }
}
