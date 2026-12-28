// The people and things Akontaa is drawn with: Ama, Efua, the fridge, the cedi and the shop. Used by the website's film and by the
// sign-up screens. Everything is drawn on a canvas from numbers alone, so there is nothing to download but this file.
// Call canvas() first: it says where to draw, and how many units wide the picture is.
import { drawCloth } from "./cloth.js";

export const GOLD = "#e3a92b", SUN = "#f2c14e", GREEN = "#0e4d36", LEAF = "#1f8a5b", RED = "#b8351f", BROWN = "#5a2a14", PAPER = "#f3ead7", INK = "#14110c";
export const { PI, sin, cos, min, max, abs, floor, round, hypot, atan2 } = Math, TAU = PI * 2;
export const clamp = (v) => min(1, max(0, v)), at = (t, a, d) => clamp((t - a) / d);
export const out = (x) => 1 - (1 - x) ** 3, inn = (x) => x * x * x, both = (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);
export const back = (x) => 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2, mix = (a, b, x) => a + (b - a) * x;
export const rnd = (n) => { const v = sin(n * 127.1 + 311.7) * 43758.5453; return v - floor(v); };


export let g, W, H;
// The website gives everyone a 3D body (website/src/models.js). Without one they are drawn, as here
export let solid = null; export const bring = (models) => { solid = models; };
const cloths = new Map(), words = new Map();
export function canvas(ctx, units, w, h, clear) { g = ctx; W = units; H = (W * h) / w; const k = w / W; if (clear) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); } g.setTransform(k, 0, 0, k, 0, 0); }
export function restore(ctx, w, h) { g = ctx; W = w; H = h; } // back to the picture that was being painted
export const scope = (fn, x = 0, y = 0, s = 1, r = 0, sy = s) => { g.save(); g.translate(x, y); g.rotate(r); g.scale(s, sy); fn(); g.restore(); };
export const fill = (c) => { g.fillStyle = c; g.fill(); }, line = (c, w) => { g.strokeStyle = c; g.lineWidth = w; g.stroke(); };
export const poly = (...p) => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); };
export const oval = (x, y, a, b = a, r = 0) => { g.beginPath(); g.ellipse(x, y, a, b, r, 0, TAU); };
export const path = (d) => { g.beginPath(); d(g); };
export const flat = (c) => { g.fillStyle = c; g.fillRect(0, 0, W, H); };

export function cloth(name, s = 4) { // a piece of real Akontaa cloth, as a pattern to paint with
  const key = name + s;
  if (!cloths.has(key)) { if (cloths.size > 40) cloths.clear(); const c = document.createElement("canvas"); c.width = c.height = 40 * s; drawCloth(c.getContext("2d"), name, { cols: 40, rows: 40, s }); cloths.set(key, c); }
  return g.createPattern(cloths.get(key), "repeat");
}
export const FACE = (px) => `800 semi-expanded ${px}px Archivo, sans-serif`;
// a word set as large as the space allows
export function word(text, cx, cy, w, h, color, { dx = () => 0, dy = () => 0, r = 0, letters = false } = {}) {
  let m = words.get(text);
  if (!m) { if (words.size > 200) words.clear(); g.font = FACE(200); m = { w: g.measureText(text).width, at: [...text].map((_, i) => g.measureText(text.slice(0, i)).width) }; words.set(text, m); }
  const px = min((w / m.w) * 200, h / 0.7), k = px / 200;
  g.font = FACE(px); g.fillStyle = color; g.textBaseline = "alphabetic"; g.textAlign = "left";
  scope(() => {
    if (!letters) return g.fillText(text, (-m.w * k) / 2 + dx(0), px * 0.35 + dy(0));
    [...text].forEach((ch, i) => g.fillText(ch, (-m.w / 2 + m.at[i]) * k + dx(i), px * 0.35 + dy(i)));
  }, cx, cy, 1, r);
  return { w: m.w * k, h: px * 0.7 };
}
// ---------- the people ----------
const SKIN = "#7d4526", DARKSKIN = "#5f3119";
export function limb(x1, y1, x2, y2, bend, len, w, skin, sleeve) { // an arm or a leg: two straight bones, bent at the joint
  let d = hypot(x2 - x1, y2 - y1), a = atan2(y2 - y1, x2 - x1); if (d > len * 1.98) { d = len * 1.98; x2 = x1 + cos(a) * d; y2 = y1 + sin(a) * d; }
  const k = Math.acos(clamp(d / 2 / len)) * bend, ex = x1 + cos(a + k) * len, ey = y1 + sin(a + k) * len;
  g.lineCap = g.lineJoin = "round";
  const both2 = () => path((c) => { c.moveTo(x1, y1); c.lineTo(ex, ey); c.lineTo(x2, y2); });
  both2(); line(INK, w + 9); both2(); line(skin, w);
  if (sleeve) { const sx = mix(x1, ex, 0.72), sy = mix(y1, ey, 0.72); path((c) => { c.moveTo(x1, y1); c.lineTo(sx, sy); }); g.lineCap = "butt"; line(INK, w + 23); path((c) => { c.moveTo(x1, y1); c.lineTo(mix(x1, sx, 0.94), mix(y1, sy, 0.94)); }); line(sleeve, w + 14); g.lineCap = "round"; }
  return [x2, y2];
}
// feet at 0,0 and about 560 tall. o: hands [lx,ly,rx,ry], look (-1..1), mood, step (walking), sway
export function person(who, x, y, s, o = {}) {
  if (solid) return solid.person(who, x, y, s, o);
  const ama = who === "ama", { hands = [-96, -250, 96, -250], look = 0, mood = "glad", step = null, sway = 0, blink = 0 } = o;
  const dress = ama ? cloth("Akontaa", 5) : RED, wrap = ama ? GOLD : cloth("Efua Asante", 5);
  scope(() => {
    // feet
    const lift = step === null ? [0, 0] : [max(0, sin(step)) * 26, max(0, -sin(step)) * 26], go = step === null ? [-34, 34] : [cos(step) * 62, -cos(step) * 62];
    [0, 1].forEach((i) => { limb(i ? 24 : -24, -150, go[i], -14 - lift[i], look < 0 ? 1 : -1, 72, 26, i ? DARKSKIN : SKIN); path((c) => c.ellipse(go[i] + (look >= 0 ? 12 : -12), -8 - lift[i], 34, 13, 0, 0, TAU)); fill(INK); });
    const hip = sway * 10, bob = step === null ? 0 : abs(sin(step)) * -9;
    g.translate(0, bob);
    const swing = step === null ? 0 : cos(step) * 16;
    // the arm behind
    limb(-58, -372, hands[0], hands[1], hands[1] > -372 ? 1 : -1, 82, 27, SKIN, dress);
    // skirt, then the top
    path((c) => { c.moveTo(-50 + hip, -262); c.bezierCurveTo(-92 + hip, -200, -104, -110, -92 - swing, -62); c.quadraticCurveTo(0, -44, 92 - swing, -62); c.bezierCurveTo(104, -110, 92 + hip, -200, 50 + hip, -262); c.closePath(); });
    fill(ama ? dress : cloth("Efua Asante", 5)); line(INK, 7);
    path((c) => { c.moveTo(-30, -400); c.quadraticCurveTo(-80, -398, -76, -352); c.quadraticCurveTo(-46, -310, -52 + hip, -256); c.quadraticCurveTo(hip, -244, 52 + hip, -256); c.quadraticCurveTo(46, -310, 76, -352); c.quadraticCurveTo(80, -398, 30, -400); c.closePath(); });
    fill(dress); line(INK, 7);
    path((c) => { c.moveTo(-52 + hip, -270); c.quadraticCurveTo(hip, -256, 52 + hip, -270); }); line(ama ? GOLD : SUN, 15);
    // neck, beads and head
    path((c) => { c.moveTo(-19, -424); c.lineTo(-23, -398); c.quadraticCurveTo(0, -376, 23, -398); c.lineTo(19, -424); }); fill(DARKSKIN);
    for (let i = -3; i <= 3; i++) { oval(i * 9.5, -384 - i * i * 1.4 + 7, 6); fill(i % 2 ? RED : SUN); }
    const hx = look * 9;
    oval(-44, -462, 9, 13); fill(SKIN); oval(44, -462, 9, 13); fill(SKIN);
    path((c) => { c.moveTo(-45, -480); c.bezierCurveTo(-46, -426, -22, -406, 0, -406); c.bezierCurveTo(22, -406, 46, -426, 45, -480); c.bezierCurveTo(42, -520, -42, -520, -45, -480); }); fill(SKIN); line(INK, 6);
    [-46, 46].forEach((e) => { oval(e, -440, 9); line(SUN, 5); });
    // face
    g.lineCap = "round"; const worried = mood === "worried";
    [-17, 17].forEach((e, i) => {
      if (mood === "joy" || blink) path((c) => c.arc(hx + e, -462, 9, PI * 1.1, PI * 1.9)); else { oval(hx + e, -463, 5.5, 7.5); fill(INK); path((c) => c.arc(hx + e, -463, 9.5, PI * 1.15, PI * 1.85)); }
      line(INK, 5);
      path((c) => { c.moveTo(hx + e - 10, -482 + (worried ? (i ? -5 : 5) : 0)); c.lineTo(hx + e + 10, -482 + (worried ? (i ? 5 : -5) : 0)); }); line(INK, 5);
    });
    path((c) => { c.moveTo(hx + 1, -458); c.lineTo(hx + 7, -444); c.lineTo(hx - 2, -443); }); line(DARKSKIN, 4);
    if (mood === "joy") { path((c) => { c.moveTo(hx - 17, -434); c.quadraticCurveTo(hx, -408, hx + 17, -434); c.closePath(); }); fill("#fff"); line(INK, 4.5); }
    else { path((c) => { c.moveTo(hx - 12, worried ? -424 : -431); c.quadraticCurveTo(hx, worried ? -434 : -420, hx + 12, worried ? -424 : -431); }); line(INK, 5); }
    // Ama's headwrap, tied high; Efua's hair with a band
    if (ama) {
      path((c) => { c.moveTo(-52, -478); c.bezierCurveTo(-76, -560, -30, -596, 8, -588); c.bezierCurveTo(66, -594, 74, -540, 52, -478); c.quadraticCurveTo(0, -512, -52, -478); }); fill(wrap); line(INK, 7);
      path((c) => { c.moveTo(6, -560); c.bezierCurveTo(-8, -632, 44, -640, 34, -574); c.bezierCurveTo(88, -618, 108, -566, 30, -548); c.closePath(); }); fill(wrap); line(INK, 7);
      path((c) => { c.moveTo(-50, -506); c.quadraticCurveTo(-8, -540, 22, -562); c.moveTo(-34, -540); c.quadraticCurveTo(-8, -560, 14, -566); c.moveTo(50, -508); c.quadraticCurveTo(42, -540, 30, -556); }); line(BROWN, 5);
    } else {
      oval(0, -548, 47, 40); fill(INK);
      path((c) => { c.moveTo(-48, -474); c.bezierCurveTo(-54, -530, 54, -530, 48, -474); c.quadraticCurveTo(0, -512, -48, -474); }); fill(INK);
      path((c) => { c.moveTo(-46, -500); c.quadraticCurveTo(0, -540, 46, -500); }); line(INK, 25); path((c) => { c.moveTo(-46, -500); c.quadraticCurveTo(0, -540, 46, -500); }); line(SUN, 16);
    }
    if (o.head) o.head();
    // the arm in front
    const [rx, ry] = limb(58, -372, hands[2], hands[3], hands[3] > -372 ? -1 : 1, 82, 27, SKIN, dress);
    if (o.holds) scope(o.holds, rx, ry);
  }, x, y, s);
}

// ---------- the things ----------
export function fridge(x, y, s, r = 0, sy = s) { // stands on x,y; 230 by 400
  if (solid) return solid.fridge(x, y, s, r, sy);
  scope(() => {
    g.beginPath(); g.roundRect(-115, -400, 230, 392, 16); fill(PAPER); line(INK, 9);
    g.fillStyle = "#d9cdb4"; g.fillRect(74, -390, 34, 372); g.fillStyle = INK; g.fillRect(-111, -262, 222, 8);
    g.beginPath(); g.roundRect(-92, -340, 14, 58, 7); g.roundRect(-92, -232, 14, 96, 7); fill(INK);
    g.fillStyle = cloth("Akontaa", 3); g.fillRect(-30, -352, 74, 44); g.fillStyle = INK; g.fillRect(-90, -8, 30, 10); g.fillRect(60, -8, 30, 10);
  }, x, y, s, r, sy);
}
export function coin(x, y, r, turn) { // a cedi coin, spinning
  if (solid) return solid.coin(x, y, r, turn);
  const w = cos(turn), a = max(0.08, abs(w));
  scope(() => { oval(7 / a, 0, r); fill(BROWN); oval(0, 0, r); fill(SUN); line(INK, r * 0.07); oval(0, 0, r * 0.78); line("#b97f17", r * 0.07);
    path((c) => { c.arc(r * 0.05, 0, r * 0.36, PI * 0.28, PI * 1.72); }); g.lineCap = "round"; line(INK, r * 0.14); path((c) => { c.moveTo(r * 0.12, -r * 0.56); c.lineTo(-r * 0.08, r * 0.56); }); line(INK, r * 0.1); }, x, y, a, 0, 1);
}
export const handset = () => { g.beginPath(); g.roundRect(-17, -36, 34, 64, 8); fill(INK); g.fillStyle = cloth("Akontaa", 2); g.fillRect(-11, -29, 22, 44); };

// A painted shop. `up` is how far the shutter is open (0 to 1), `name` is on the sign and picks the awning's cloth, `lock` turns the
// gold coin that holds the shutter shut, `wave` and `walk` are how far Ama's wave and the first customer have got, `rattle` shakes the shutter
export function shop({ up = 0, name = "", lock = null, wave = null, sway = 0, walk = 0, step = 0, rattle = 0, closed = false }) {
  const yarn = name || "Akontaa", sign = (name || "Your shop").toUpperCase();
  g.fillStyle = BROWN; g.fillRect(96, 214, 808, 596); g.fillStyle = INK; g.fillRect(134, 250, 732, 556);
  g.save(); g.beginPath(); g.rect(134, 250, 732, 556); g.clip();
  g.fillStyle = "#c98f1c"; g.fillRect(134, 250, 732, 556);
  [424, 560].forEach((y) => { g.fillStyle = BROWN; g.fillRect(134, y, 732, 16); }); // shelves
  [0, 1, 2, 3].forEach((i) => { const x = 166 + i * 62; for (let k = 0; k < 2 + ((i * 7) % 4); k++) { g.fillStyle = cloth(["Ama Serwaa", "Efua Asante", "Kofi Mensah", yarn][i], 2); g.fillRect(x + (k % 2) * 3, 406 - k * 19, 50, 17); } });
  [0, 1, 2].forEach((i) => { g.beginPath(); g.roundRect(172 + i * 58, 478, 40, 80, 7); fill(INK); g.fillStyle = [LEAF, RED, SUN][i]; g.fillRect(177 + i * 58, 486, 30, 58); });
  g.beginPath(); g.roundRect(372, 500, 92, 58, 6); fill(RED); line(INK, 5); oval(394, 530, 13); fill(INK); oval(442, 530, 13); fill(INK); // a radio
  fridge(776, 806, 1.12);
  const w = sin((wave || 0) * 9) * 18, hello = wave !== null;
  person("ama", 560, 850, 0.86, { mood: hello ? "joy" : "glad", look: -0.6, sway: sin(sway * 4) * 0.4, hands: hello ? [-128 - w * 0.4, -492 + w, 96, -250] : [-96, -250, 96, -250] });
  g.fillStyle = BROWN; g.fillRect(392, 640, 284, 170); g.fillStyle = cloth(yarn, 4); g.fillRect(392, 662, 284, 144); g.fillStyle = SUN; g.fillRect(380, 632, 308, 20); g.fillStyle = INK; g.fillRect(380, 650, 308, 5);
  const low = mix(806, 236, up), shake = sin(rattle * 40) * 9 * rattle; g.translate(shake, 0); g.fillStyle = "#8f8a7c"; g.fillRect(134, 250, 732, low - 250); g.fillStyle = "#6f6a5e"; for (let y = low - 22; y > 240; y -= 26) g.fillRect(134, y, 732, 5); if (up < 1) { g.fillStyle = INK; g.fillRect(134, low - 8, 732, 10); g.fillRect(460, low - 34, 80, 14); if (lock !== null) coin(500, low - 128, 78, lock); if (closed) scope(() => { path((c) => { c.moveTo(-70, -34); c.lineTo(0, -96); c.lineTo(70, -34); }); line(INK, 6); g.beginPath(); g.roundRect(-132, -36, 264, 84, 6); fill(PAPER); line(INK, 7); word("CLOSED", 0, 6, 200, 42, RED); }, 500, low - 330, 1, shake * 0.01); }
  g.restore();
  // awning in the shop's own cloth, and the signboard
  g.save(); g.beginPath(); g.moveTo(96, 214); g.lineTo(904, 214); g.lineTo(946, 300); for (let i = 7; i >= 0; i--) { const x = 54 + i * 111.5; g.quadraticCurveTo(x + 55.7, 346, x, 300); } g.closePath(); g.fillStyle = cloth(yarn, 6); g.fill(); line(INK, 8); g.restore();
  g.fillStyle = INK; g.fillRect(180, 176, 16, 40); g.fillRect(804, 176, 16, 40);
  g.beginPath(); g.roundRect(70, 20, 860, 166, 8); fill(PAPER); line(INK, 9); g.beginPath(); g.roundRect(88, 38, 824, 130, 4); line(RED, 7); word(sign, 500, 103, 760, 74, name ? GREEN : INK);
  if (walk > 0) person("efua", mix(-110, 262, out(walk) * 0.35 + walk * 0.65), 846, 0.86, { step: walk < 1 ? step : null, look: 0.8, mood: walk < 1 ? "glad" : "joy", hands: walk < 1 ? [-70 + sin(step) * 40, -240, 70 - sin(step) * 40, -240] : [-96, -250, 128, -440] });
}
