// Every shop and every customer has their own cloth, woven from their name: the same name always gives the same cloth.
// It is built the way strip cloth is: narrow strips side by side, each one changing between plain weave and a pattern,
// with the pattern of one strip lying beside the plain of the next. The patterns are Akontaa's own, not copies of named cloths.
// Used by the app (covers, page edges, the backup book) and by the website. A cell is one thread crossing.

const GOLD = "#e3a92b", SUN = "#f2c14e", GREEN = "#0e4d36", LEAF = "#1f8a5b", RED = "#c43d28", BLACK = "#14110c", BROWN = "#5a2a14", CREAM = "#f3ead7";
// ground, first thread, second thread, small thread
const YARN = [
  [GREEN, SUN, RED, CREAM], [BLACK, GOLD, LEAF, CREAM], [BROWN, SUN, LEAF, CREAM], [GREEN, GOLD, BLACK, CREAM], [RED, SUN, BLACK, GREEN],
  [BLACK, SUN, RED, GREEN], [GOLD, GREEN, RED, BLACK], [BROWN, GOLD, BLACK, CREAM], [LEAF, SUN, BLACK, RED], [BLACK, RED, GOLD, CREAM],
];
export const N = 10; // threads across one strip
const hashOf = (name) => { let h = 0; for (const ch of String(name)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d) >>> 0; return (h ^ (h >>> 12)) >>> 0; };

// each pattern says which thread (0 to 3) shows at a crossing, x and y from 0 to 9
const far = (v) => Math.abs(v - 4.5) - 0.5; // 0 in the middle, 4 at the edge
const PATTERNS = [
  (x, y) => (far(x) + far(y) < 2 ? 3 : far(x) + far(y) < 4 ? 2 : far(x) + far(y) < 6 ? 1 : 0),           // stepped diamond
  (x, y) => (y % 5 === 4 ? 2 : far(x) <= y % 5 ? 1 : 0),                                                  // two stepped hills
  (x, y) => (far(x) > far(y) ? 1 : far(x) === far(y) ? 3 : 2),                                            // hourglass
  (x, y) => (y < 1 || y > 8 ? 2 : ((x >> 1) + (y >> 1)) % 2 ? 1 : 0),                                     // checks between bars
  (x, y) => ([1, 1, 2, 1, 1, 1, 1, 2, 1, 1][y] === 2 ? 2 : far(y) < 1 && x % 4 < 2 ? 3 : 1),              // bars with a broken line
  (x, y) => (far(x) < 1 || far(y) < 1 ? 1 : far(x) === 4 || far(y) === 4 ? 2 : far(x) + far(y) === 4 ? 3 : 0), // cross in a frame
];
const PLAIN = [(x) => (x === 1 || x === 8 ? 1 : 0), (x) => (x === 4 || x === 5 ? 2 : x === 2 || x === 7 ? 1 : 0), (x) => (x < 2 || x > 7 ? 1 : x === 3 || x === 6 ? 2 : 0)];

export function yarnOf(name) {
  if (name === "Akontaa") return { colours: YARN[0], a: PATTERNS[0], b: PATTERNS[1], plain: PLAIN[1] }; // our own: forest, gold, kente red
  const h = hashOf(name), a = (h >>> 4) % PATTERNS.length, b = (a + 1 + ((h >>> 8) % (PATTERNS.length - 1))) % PATTERNS.length;
  return { colours: YARN[h % YARN.length], a: PATTERNS[a], b: PATTERNS[b], plain: PLAIN[(h >>> 12) % PLAIN.length] };
}
// the thread that shows at a crossing, anywhere on an endless cloth
export function threadAt(y0, x, y) {
  const strip = Math.floor(x / N), block = Math.floor(y / N), i = ((x % N) + N) % N, j = ((y % N) + N) % N;
  if ((strip + block) % 2) return y0.plain(i, j);
  return (((strip + block) >> 1) + strip) % 2 ? y0.b(i, j) : y0.a(i, j);
}
// draw rows of a cloth on a canvas, `s` pixels to a thread. A thin darker edge on each crossing makes it look woven, not printed
export function drawCloth(g, name, { cols, rows, from = 0, to = rows, s, across = false }) {
  const y0 = yarnOf(name);
  for (let y = from; y < to; y++) for (let x = 0; x < cols; x++) {
    const t = across ? threadAt(y0, y, x) : threadAt(y0, x, y);
    g.fillStyle = y0.colours[t]; g.fillRect(x * s, y * s, s, s);
    if (s > 2) { g.fillStyle = "rgba(0,0,0,.2)"; (across ? !t : t) ? g.fillRect(x * s, y * s + s - 1, s, 1) : g.fillRect(x * s + s - 1, y * s, 1, s); }
  }
}

const made = new Map();
function picture(key, w, h, draw) {
  if (!made.has(key)) {
    if (made.size > 600) made.clear();
    const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d", { willReadFrequently: true })); // read straight back, so keep it off the graphics chip
    made.set(key, `url(${c.toDataURL()})`);
  }
  return made.get(key);
}
// a cover: pattern above, and a plain hem below where the initials go
export function cover(name, small = false) {
  const strips = small ? 2 : 3, cols = strips * N, s = small ? 5 : 8, hem = small ? 9 : 10, y0 = yarnOf(name), ground = y0.colours[0];
  const bg = picture(`${small ? "s" : "c"}${name}`, cols * s, cols * s, (g) => {
    g.fillStyle = ground; g.fillRect(0, 0, cols * s, cols * s);
    drawCloth(g, name, { cols, rows: cols - hem - 1, s });
    g.fillStyle = y0.colours[1]; g.fillRect(0, (cols - hem - 1) * s, cols * s, s);
  });
  return { bg: `${ground} ${bg} center/100% 100%`, ink: [GOLD, SUN, CREAM].includes(ground) ? BLACK : "#fff" };
}
// the edge of a page: one strip of the cloth, lying on its side
export const edge = (name, h = 16) => `${picture(`e${name}`, 4 * N * 4, N * 4, (g) => drawCloth(g, name, { cols: 4 * N, rows: N, s: 4, across: true }))} 0 0/auto ${h}px`;

// ---- cloth on the loom: woven only as far as something has been paid, bare threads for the rest (see loom.js) ----
const REPEAT = 4 * N; // the pattern comes round again after 4 strips and 4 blocks
const png = (w, h, draw) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d", { willReadFrequently: true })); return `url(${c.toDataURL()})`; };
const SEEN = { [BLACK]: "#8a7350", [CREAM]: "#c9b083", [BROWN]: "#93573a", [GREEN]: "#2f7d5c" }; // dark and pale yarn must show as single threads on a dark and on a pale page
const wild = (x) => { const v = Math.sin(x * 127.1 + 3.7) * 43758.5453; return v - Math.floor(v); };
const AT_ONCE = 8;
let rules = null, waiting = [], now = AT_ONCE; const known = new Set();
const rule = (id, css) => {
  if (!rules) { const el = document.createElement("style"); document.head.append(el); rules = el.sheet; }
  rules.insertRule(`.${id}{${css}}`, rules.cssRules.length);
};
const later = (f) => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: 300 }) : setTimeout(f, 30));
function drawWaiting(idle) { do waiting.shift()(); while (waiting.length && idle?.timeRemaining?.() > 12); if (waiting.length) later(drawWaiting); }
function soon(draw) {
  if (now > 0) { if (now-- === AT_ONCE) setTimeout(() => { now = AT_ONCE; }, 100); draw(); }
  else if (waiting.push(draw) === 1) later(drawWaiting);
}
// A cloth is drawn once and kept as a style rule. The first ones on a screen are drawn at once and the rest a few at a time,
// so a shop with hundreds of customers doesn't wait. Gives the names of the rules.
export function yarnClass(name) {
  const y0 = yarnOf(name), t = `t${YARN.indexOf(y0.colours)}${PLAIN.indexOf(y0.plain)}`, id = `${t}w${PATTERNS.indexOf(y0.a)}${PATTERNS.indexOf(y0.b)}`, S = 4, W = REPEAT * S;
  if (!known.has(t)) {
    known.add(t);
    const [ground, first] = y0.colours, colour = Array.from({ length: REPEAT }, (_, x) => { const c = y0.colours[y0.plain(x % N, 0)]; return SEEN[c] || c; });
    const threads = png(W * 2, 4, (g) => colour.forEach((c, x) => { g.fillStyle = c; g.fillRect(x * S * 2 + 2, 0, 4, 4); }));
    const ends = png(W * 2, 48, (g) => colour.forEach((c, x) => { g.fillStyle = c; g.fillRect(x * S * 2 + 2, 0, 4, 16 + Math.round(wild(x) * 32)); })); // cut by hand: no two the same length
    rule(t, `--threads:${threads};--ends:${ends};--ground:${ground};--first:${first};--ink2nd:${[GOLD, SUN, CREAM].includes(ground) ? BLACK : "#fff"}`);
  }
  if (!known.has(id)) {
    known.add(id);
    soon(() => rule(id, `--woven:${png(W, W, (g) => drawCloth(g, name, { cols: REPEAT, rows: REPEAT, s: S }))}`));
  }
  return `${t} ${id}`;
}
// the same for folded cloth on a shelf. Items with the same yarn and patterns share one picture
export function foldClass(name) {
  const y0 = yarnOf(name), id = `f${YARN.indexOf(y0.colours)}${PLAIN.indexOf(y0.plain)}${PATTERNS.indexOf(y0.a)}${PATTERNS.indexOf(y0.b)}`;
  if (!known.has(id)) { known.add(id); soon(() => rule(id, `--fold:${png(REPEAT * 2, N * 2, (g) => drawCloth(g, name, { cols: REPEAT, rows: N, s: 2, across: true }))}`)); }
  return id;
}
