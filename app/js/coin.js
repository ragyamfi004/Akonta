// Every shop's own gold coin, drawn from its name: the cedi on one side, the shop's cloth and initials on the other.
// Flat struck metal: solid tones only, no gradients. Everything is a handful of shapes, so a cheap phone can turn it smoothly.
const M = { edge: "#6b480c", cut: "#7d560f", low: "#b57c16", mid: "#cb9120", face: "#dda32b", top: "#f1c152", lit: "#ffe9ad", ink: "#4e3407" };
const hash = (s) => { let h = 7; for (const ch of String(s)) h = (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0; return h; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
let made = 0;

// The shop's cloth, pressed into the metal: a 7 × 7 weave, the same left and right, from four strip-cloth blocks
function cloth(name) {
  let h = hash(name), g = "";
  const next = () => (h = (Math.imul(h ^ (h >>> 15), 2246822519) + 3266489917) >>> 0), S = 40, from = 200 - S * 3.5;
  const block = (kind, x, y) => {
    const r = (dx, dy, w, hh, f) => `<rect x="${x + dx}" y="${y + dy}" width="${w}" height="${hh}" fill="${f}"/>`;
    if (kind === 0) return r(0, 4, S, 6, M.low) + r(0, 17, S, 6, M.low) + r(0, 30, S, 6, M.low);
    if (kind === 1) return r(4, 0, 6, S, M.cut) + r(17, 0, 6, S, M.cut) + r(30, 0, 6, S, M.cut);
    if (kind === 2) return r(0, 0, S, S, M.low) + r(14, 0, 12, S, M.mid) + r(0, 14, S, 12, M.mid) + r(14, 14, 12, 12, M.top);
    return r(0, 0, 13, 13, M.low) + r(27, 0, 13, 13, M.low) + r(13, 13, 14, 14, M.low) + r(0, 27, 13, 13, M.low) + r(27, 27, 13, 13, M.low);
  };
  const set = [next() % 4, next() % 4]; if (set[0] === set[1]) set[1] = (set[1] + 1) % 4;
  for (let row = 0; row < 7; row++) for (let col = 0; col < 4; col++) {
    const kind = (row + col) % 2 ? set[0] : (next() >>> 9) % 3 ? set[1] : 3;
    g += block(kind, from + col * S, from + row * S);
    if (col < 3) g += block(kind, from + (6 - col) * S, from + row * S);
  }
  return g;
}

// words round the rim, repeated until they go all the way round
function legend(words, id) {
  const w = tidy(words).toUpperCase() + " · ", n = Math.max(1, Math.round(46 / w.length)), text = w.repeat(n);
  return `<path id="r${id}" d="M200 368a168 168 0 1 1 .1 0" fill="none"/>`
    + [[1.3, M.lit], [0, M.ink]].map(([o, f]) => `<text transform="translate(${o} ${o})" fill="${f}" font-family="Geist,Inter,sans-serif" font-weight="700" font-size="${text.length > 58 ? 17 : 21}"><textPath href="#r${id}" textLength="1050" lengthAdjust="spacing">${esc(text)}</textPath></text>`).join("");
}
const tidy = (s) => String(s || "").trim().replace(/\s+/g, " ");
export const shopInitials = (n) => tidy(n).split(" ").filter(Boolean).slice(0, 2).map((w) => [...w][0]).join("").toUpperCase();

// raised shape: a dark side under it, a lit edge above it, then the face
const raise = (draw) => [[7, 8, M.ink], [5, 6, M.ink], [3, 4, M.edge], [-2, -2.5, M.lit], [0, 0, M.top]].map(([x, y, f]) => `<g transform="translate(${x} ${y})">${draw(f)}</g>`).join("");
const cedi = (f) => `<g fill="none" stroke="${f}" stroke-width="31"><path d="M255 156A68 74 0 1 0 255 244"/><path d="M201 96V304" stroke-width="21"/></g>`;

export function coinSide({ side = "cedi", name = "", words = "" }) {
  const id = ++made, year = new Date().getFullYear(), inits = shopInitials(name);
  const middle = side === "cedi" ? raise(cedi)
    : (inits ? raise((f) => `<text x="200" y="${inits.length > 1 ? 232 : 240}" text-anchor="middle" font-family="Geist,Inter,sans-serif" font-weight="800" font-size="${inits.length > 1 ? 92 : 116}" letter-spacing="-5" fill="${f}">${esc(inits)}</text>`) : "");
  // the middle of the shop's side is left plain so its initials read clearly
  const plate = side === "cedi" ? "" : `<circle cx="200" cy="200" r="90" fill="${M.edge}"/><circle cx="200" cy="200" r="87" fill="${M.face}"/><text x="200" y="264" text-anchor="middle" font-family="Geist Mono,monospace" font-weight="600" font-size="15" letter-spacing="3" fill="${M.ink}">${year}</text>`;
  return `<svg viewBox="0 0 400 400" aria-hidden="true"><defs><clipPath id="c${id}"><circle cx="200" cy="200" r="137"/></clipPath></defs>
    <circle cx="200" cy="200" r="200" fill="${M.edge}"/><circle cx="200" cy="200" r="195" fill="none" stroke="${M.top}" stroke-width="10" stroke-dasharray="4.2 3.97"/>
    <circle cx="200" cy="200" r="191" fill="${M.cut}"/><circle cx="200" cy="200" r="189" fill="${M.lit}"/><circle cx="201" cy="201" r="188" fill="${M.top}"/><circle cx="200" cy="200" r="184" fill="${M.cut}"/><circle cx="201.5" cy="201.5" r="183" fill="${M.face}"/>
    <circle cx="200" cy="200" r="148" fill="none" stroke="${M.cut}" stroke-width="7" stroke-linecap="round" stroke-dasharray="0 11.625"/><circle cx="199" cy="199" r="148" fill="none" stroke="${M.lit}" stroke-width="4" stroke-linecap="round" stroke-dasharray="0 11.625"/>
    <circle cx="200" cy="200" r="140" fill="${M.ink}"/><circle cx="200" cy="200" r="137" fill="${M.mid}"/>
    <g clip-path="url(#c${id})">${side === "cedi" ? `<g opacity=".55">${cloth(name)}</g>` : cloth(name)}</g>
    ${plate}${middle}${legend(words || name || "Akonta", id)}</svg>`;
}
// both sides, ready to turn. A flat band of light crosses it when it turns.
export const coin = ({ name, words, face = "cedi", cls = "" }) => `<div class="coin3 ${cls}" data-face="${face}"><div class="coinbody"><div class="cside">${coinSide({ side: "cedi", name, words: words || "Akonta · Ghana" })}</div><div class="cside cback">${coinSide({ side: "shop", name, words: name || "Your shop" })}</div></div></div>`;
