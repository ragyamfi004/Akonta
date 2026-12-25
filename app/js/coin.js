// Akonta's gold coin: always the cedi. A shop's coin carries its name round the rim and a ring of cloth woven from that name.
// Flat, solid colours only. It has a real edge and turns under a finger.
const GOLD = "#e3a92b", PALE = "#f6cf72", DEEP = "#b87f17", INK = "#1a1206";
const hash = (s) => { let h = 7; for (const ch of String(s)) h = (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0; return h; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const tidy = (s) => String(s || "").trim().replace(/\s+/g, " ");
let made = 0;

const at = (r, deg) => { const a = ((deg - 90) * Math.PI) / 180; return `${(200 + r * Math.cos(a)).toFixed(1)} ${(200 + r * Math.sin(a)).toFixed(1)}`; };
const piece = (r1, r2, a, b, f) => `<path d="M${at(r2, a)}A${r2} ${r2} 0 0 1 ${at(r2, b)}L${at(r1, b)}A${r1} ${r1} 0 0 0 ${at(r1, a)}Z" fill="${f}"/>`;
// strip cloth bent into a ring: a pattern of six blocks from the name, repeated six times
function cloth(name) {
  let h = hash(name), g = ""; const next = () => (h = (Math.imul(h ^ (h >>> 15), 2246822519) + 3266489917) >>> 0) >>> 8;
  const set = Array.from({ length: 6 }, () => next() % 5), R1 = 113, R2 = 145, M = 129;
  for (let i = 0; i < 36; i++) {
    const a = i * 10 + 0.7, b = a + 8.6, k = set[i % 6];
    if (k === 0) g += piece(R1, R2, a, b, INK);
    else if (k === 1) g += piece(R1, R2, a, b, DEEP);
    else if (k === 2) g += piece(R1, M - 1, a, b, INK) + piece(M + 1, R2, a, b, PALE);
    else if (k === 3) g += piece(R1, R2, a, a + 2, INK) + piece(R1, R2, a + 3.3, a + 5.3, INK) + piece(R1, R2, a + 6.6, b, INK);
    else g += piece(R1, M - 1, a, b, PALE) + piece(M + 1, R2, a, b, DEEP);
  }
  return g;
}
export function coinSide({ name = "", words = "" }) {
  const id = ++made, w = tidy(words || name || "Akonta").toUpperCase() + "  ·  ", n = Math.max(1, Math.round(50 / w.length)), text = w.repeat(n);
  return `<svg viewBox="0 0 400 400" aria-hidden="true"><circle cx="200" cy="200" r="200" fill="${PALE}"/><circle cx="200" cy="200" r="194" fill="${GOLD}"/>
    <path id="r${id}" d="M200 364.500a164.500 164.500 0 1 1 .1 0" fill="none"/><text fill="${INK}" font-family="Geist,Inter,sans-serif" font-weight="600" font-size="${text.length > 62 ? 15 : 18}" xml:space="preserve"><textPath href="#r${id}" textLength="1030" lengthAdjust="spacing">${esc(text)}</textPath></text>
    ${cloth(name || "Akonta")}
    <g transform="translate(-35 -34) scale(1.17)" fill="none" stroke="${INK}" stroke-width="25"><path d="M239.500 166A48 52 0 1 0 239.500 234"/><path d="M203 118V282" stroke-width="17"/></g></svg>`;
}
const EDGE = Array.from({ length: 9 }, (_, i) => `<i style="transform:translateZ(${i * 2 - 8}px);background:${i % 2 ? DEEP : "#8f610f"}"></i>`).join("");
export const coin = ({ name = "", words = "", cls = "" }) => `<div class="coin3 ${cls}" role="img" aria-label="Akonta's gold cedi coin"><div class="coinbody">${EDGE}<div class="cside">${coinSide({ name, words })}</div><div class="cside cback">${coinSide({ name, words })}</div></div></div>`;
// a finger spins it; let go and it settles face up
export function spin(el) {
  const body = el.querySelector(".coinbody"); let from = null, turn = 0, last = 0, speed = 0;
  const draw = (ms) => { body.style.transition = ms ? `transform ${ms}ms cubic-bezier(.16,.9,.25,1)` : "none"; body.style.transform = `rotateY(${turn}deg)`; };
  const settle = (more) => { turn = Math.round((turn + more) / 180) * 180; draw(1300); };
  el.addEventListener("pointerdown", (e) => { el.classList.remove("enter"); from = e.clientX; last = from; speed = 0; try { el.setPointerCapture(e.pointerId); } catch {} });
  el.addEventListener("pointermove", (e) => { if (from === null) return; speed = e.clientX - last; last = e.clientX; turn += speed * 0.7; draw(0); });
  const up = (e) => { if (from === null) return; const tap = Math.abs(e.clientX - from) < 6; from = null; settle(tap ? 360 : speed * 14); };
  el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
}
