// A short film about one debt, drawn in code: a fridge is sold on credit, the months go by, the notebook forgets, the loom remembers.
// Every picture is worked out from the time alone (`frame(t)`), so it can be paused, replayed or tested at any moment. Nothing is
// downloaded for it but this file, it is drawn only while it can be seen, and people move at 12 drawings a second, as in a drawn film.
import { drawCloth } from "../../app/js/cloth.js";

const GOLD = "#e3a92b", SUN = "#f2c14e", GREEN = "#0e4d36", LEAF = "#1f8a5b", RED = "#b8351f", BROWN = "#5a2a14", PAPER = "#f3ead7", INK = "#14110c";
const { PI, sin, cos, min, max, abs, floor, round, hypot, atan2 } = Math, TAU = PI * 2;
export const LENGTH = 23.5;
const CUTS = [0, 3.7, 7.7, 11.2, 15, 19.2, LENGTH];

const clamp = (v) => min(1, max(0, v)), at = (t, a, d) => clamp((t - a) / d);
const out = (x) => 1 - (1 - x) ** 3, inn = (x) => x * x * x, both = (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);
const back = (x) => 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2, mix = (a, b, x) => a + (b - a) * x;
const rnd = (n) => { const v = sin(n * 127.1 + 311.7) * 43758.5453; return v - floor(v); };

let g, W, H, tall, cloths = {}, words = new Map();
const scope = (fn, x = 0, y = 0, s = 1, r = 0, sy = s) => { g.save(); g.translate(x, y); g.rotate(r); g.scale(s, sy); fn(); g.restore(); };
const fill = (c) => { g.fillStyle = c; g.fill(); }, line = (c, w) => { g.strokeStyle = c; g.lineWidth = w; g.stroke(); };
const poly = (...p) => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); };
const oval = (x, y, a, b = a, r = 0) => { g.beginPath(); g.ellipse(x, y, a, b, r, 0, TAU); };
const path = (d) => { g.beginPath(); d(g); };
const flat = (c) => { g.fillStyle = c; g.fillRect(0, 0, W, H); };

function cloth(name, s = 4) { // a piece of real Akonta cloth, as a pattern to paint with
  const key = name + s;
  if (!cloths[key]) { const c = document.createElement("canvas"); c.width = c.height = 40 * s; drawCloth(c.getContext("2d"), name, { cols: 40, rows: 40, s }); cloths[key] = c; }
  return g.createPattern(cloths[key], "repeat");
}
const FACE = (px) => `800 semi-expanded ${px}px Archivo, sans-serif`;
// a word set as large as the space allows
function word(text, cx, cy, w, h, color, { dx = () => 0, dy = () => 0, r = 0, letters = false } = {}) {
  let m = words.get(text);
  if (!m) { g.font = FACE(200); m = { w: g.measureText(text).width, at: [...text].map((_, i) => g.measureText(text.slice(0, i)).width) }; words.set(text, m); }
  const px = min((w / m.w) * 200, h / 0.7), k = px / 200;
  g.font = FACE(px); g.fillStyle = color; g.textBaseline = "alphabetic"; g.textAlign = "left";
  scope(() => {
    if (!letters) return g.fillText(text, (-m.w * k) / 2 + dx(0), px * 0.35 + dy(0));
    [...text].forEach((ch, i) => g.fillText(ch, (-m.w / 2 + m.at[i]) * k + dx(i), px * 0.35 + dy(i)));
  }, cx, cy, 1, r);
  return { w: m.w * k, h: px * 0.7 };
}
const rays = (a, b, turn, x = W / 2, y = H * 0.62) => { flat(a); const R = hypot(W, H); g.beginPath(); for (let i = 0; i < 14; i++) { const q = (i / 14) * TAU + turn; g.moveTo(x, y); g.lineTo(x + cos(q) * R, y + sin(q) * R); g.lineTo(x + cos(q + TAU / 28) * R, y + sin(q + TAU / 28) * R); } fill(b); };

// ---------- the people ----------
const SKIN = "#7d4526", DARKSKIN = "#5f3119";
function limb(x1, y1, x2, y2, bend, len, w, skin, sleeve) { // an arm or a leg: two straight bones, bent at the joint
  let d = hypot(x2 - x1, y2 - y1), a = atan2(y2 - y1, x2 - x1); if (d > len * 1.98) { d = len * 1.98; x2 = x1 + cos(a) * d; y2 = y1 + sin(a) * d; }
  const k = Math.acos(clamp(d / 2 / len)) * bend, ex = x1 + cos(a + k) * len, ey = y1 + sin(a + k) * len;
  g.lineCap = g.lineJoin = "round";
  const both2 = () => path((c) => { c.moveTo(x1, y1); c.lineTo(ex, ey); c.lineTo(x2, y2); });
  both2(); line(INK, w + 9); both2(); line(skin, w);
  if (sleeve) { const sx = mix(x1, ex, 0.72), sy = mix(y1, ey, 0.72); path((c) => { c.moveTo(x1, y1); c.lineTo(sx, sy); }); g.lineCap = "butt"; line(INK, w + 23); path((c) => { c.moveTo(x1, y1); c.lineTo(mix(x1, sx, 0.94), mix(y1, sy, 0.94)); }); line(sleeve, w + 14); g.lineCap = "round"; }
  return [x2, y2];
}
// feet at 0,0 and about 560 tall. o: hands [lx,ly,rx,ry], look (-1..1), mood, step (walking), sway
function person(who, x, y, s, o = {}) {
  const ama = who === "ama", { hands = [-96, -250, 96, -250], look = 0, mood = "glad", step = null, sway = 0, blink = 0 } = o;
  const dress = ama ? cloth("Akonta", 5) : RED, wrap = ama ? GOLD : cloth("Efua Asante", 5);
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
function fridge(x, y, s, r = 0, sy = s) { // stands on x,y; 230 by 400
  scope(() => {
    g.beginPath(); g.roundRect(-115, -400, 230, 392, 16); fill(PAPER); line(INK, 9);
    g.fillStyle = "#d9cdb4"; g.fillRect(74, -390, 34, 372); g.fillStyle = INK; g.fillRect(-111, -262, 222, 8);
    g.beginPath(); g.roundRect(-92, -340, 14, 58, 7); g.roundRect(-92, -232, 14, 96, 7); fill(INK);
    g.fillStyle = cloth("Akonta", 3); g.fillRect(-30, -352, 74, 44); g.fillStyle = INK; g.fillRect(-90, -8, 30, 10); g.fillRect(60, -8, 30, 10);
  }, x, y, s, r, sy);
}
function coin(x, y, r, turn) { // a cedi coin, spinning
  const w = cos(turn), a = max(0.08, abs(w));
  scope(() => { oval(7 / a, 0, r); fill(BROWN); oval(0, 0, r); fill(SUN); line(INK, r * 0.07); oval(0, 0, r * 0.78); line("#b97f17", r * 0.07);
    path((c) => { c.arc(r * 0.05, 0, r * 0.36, PI * 0.28, PI * 1.72); }); g.lineCap = "round"; line(INK, r * 0.14); path((c) => { c.moveTo(r * 0.12, -r * 0.56); c.lineTo(-r * 0.08, r * 0.56); }); line(INK, r * 0.1); }, x, y, a, 0, 1);
}
function stamp(text, x, y, w, k, r = -0.1) {
  if (k <= 0) return; const s = mix(2.6, 1, inn(k));
  scope(() => { g.globalAlpha = clamp(k * 3); const m = 92; g.beginPath(); g.roundRect(-w / 2, -m, w, m * 2, 10); fill(RED); g.beginPath(); g.roundRect(-w / 2 + 12, -m + 12, w - 24, m * 2 - 24, 4); line(PAPER, 6); word(text, 0, 0, w - 70, 86, PAPER); }, x, y, s, r);
}
function scrap(text, x, y, w, r, color = INK) { // a torn piece of the notebook
  scope(() => { const h = w * 0.62; g.beginPath(); for (let i = 0; i <= 12; i++) g.lineTo(-w / 2 + (w * i) / 12, -h / 2 + (i % 2 ? 9 : -3)); for (let i = 12; i >= 0; i--) g.lineTo(-w / 2 + (w * i) / 12, h / 2 + (i % 2 ? 8 : -5)); g.closePath(); fill(PAPER);
    g.save(); g.clip(); g.fillStyle = "rgba(20,17,12,.16)"; for (let i = 1; i < 6; i++) g.fillRect(-w, -h / 2 + (i * h) / 6, w * 2, 3); g.fillStyle = "rgba(184,53,31,.5)"; g.fillRect(-w * 0.36, -h, 4, h * 2); g.restore();
    word(text, 0, 0, w * 0.74, h * 0.44, color); }, x, y, 1, r);
}
const ground = (y, c) => { g.fillStyle = c; g.fillRect(0, y, W, H - y); };
// three strips of cloth sweep across and leave the next picture behind them
function sweep(k) {
  if (k <= 0 || k >= 1) return; const w = W * 0.5, lean = H * 0.25;
  ["Akonta", "Efua Asante", "Ama Serwaa"].forEach((n, i) => { const x = mix(-w * 2.2 - lean, W + lean + w * 0.8, both(k)) + (i - 1) * w * 0.62; poly(x + lean, 0, x + lean + w * 0.64, 0, x + w * 0.64 - lean, H, x - lean, H); g.fillStyle = cloth(n, 7); g.fill(); line(INK, 8); });
}

// ---------- the six pictures ----------
const SCENES = [
  // sold, on credit
  (t, d) => {
    const hit = at(t, 2.15, 0.16), shake = hit >= 1 ? max(0, 1 - (t - 2.31) * 5) * sin(t * 90) * 12 : 0, floorY = H * 0.9;
    rays(GOLD, SUN, t * 0.12); g.translate(shake, -shake * 0.6);
    word("SOLD", W / 2, tall ? H * 0.27 : H * 0.36, W * 0.93, tall ? H * 0.3 : H * 0.52, INK, { letters: true, dy: (i) => mix(-H, 0, out(at(t, 0.1 + i * 0.12, 0.42))) });
    ground(floorY, BROWN);
    const k = at(t, 0.55, 0.75), x = mix(W * 1.3, W * (tall ? 0.7 : 0.62), out(k)), lean = k > 0.75 && k < 1 ? -0.09 * sin(((k - 0.75) / 0.25) * PI) : 0, s = tall ? 1.25 : 1.2;
    fridge(x, floorY + 6, s, lean);
    const wave = sin(d * 9) * 26, up = out(at(t, 1.1, 0.35));
    person("efua", W * (tall ? 0.29 : 0.37), floorY + 4, tall ? 1.12 : 1.02, { mood: up > 0.5 ? "joy" : "glad", look: 0.8, sway: sin(d * 4.5) * 0.6, hands: [mix(-96, -118, up), mix(-250, -500 + wave, up), mix(96, 140, up), mix(-250, -470 - wave, up)] });
    stamp("ON CREDIT", W / 2, tall ? H * 0.73 : H * 0.74, tall ? W * 0.86 : W * 0.46, hit);
  },
  // she carries it home, and the months go by
  (t, d) => {
    const months = ["JAN", "FEB", "MAR", "APR"], u = max(0, t - 0.25) / 0.92, m = min(3, floor(u)), turn = at(u - m, 0, 0.32), floorY = H * 0.86;
    flat(PAPER); g.fillStyle = "rgba(20,17,12,.13)"; for (let y = H * 0.07; y < floorY; y += H * 0.085) g.fillRect(0, y, W, 3); g.fillStyle = "rgba(184,53,31,.45)"; g.fillRect(W * 0.07, 0, 5, H);
    const mh = tall ? H * 0.24 : H * 0.5, my = tall ? H * 0.2 : H * 0.36;
    if (m > 0 && turn < 0.4) word(months[m - 1], W / 2, my - inn(turn / 0.4) * H, W * 0.84, mh, GREEN, { r: turn * 0.3 });
    if (!m || turn >= 0.4) word(months[m], W / 2, mix(H * 1.2, my, m ? back(at(turn, 0.4, 0.6)) : 1), W * 0.84, mh, m === 3 ? RED : GREEN);
    ground(floorY, GREEN); g.fillStyle = "#0a3b29"; for (let i = 0; i < 14; i++) g.fillRect(((((i * 190 - t * 330) % 2660) + 2660) % 2660) - 200, floorY + 34 + (i % 3) * 30, 110, 9);
    const step = d * 7.4, x = mix(-W * 0.06, W * 0.82, at(t, 0, 4)), s = tall ? 0.98 : 0.82, tip = sin(step) * 0.035;
    person("efua", x, floorY + 46, s, { step, look: 0.9, mood: "glad", hands: [-82, -560, 82, -560], head: () => fridge(0, -582, 0.82, tip) });
    g.font = FACE(tall ? 46 : 40); g.fillStyle = PAPER; g.textAlign = "left"; g.fillText(`${m + 1} month${m ? "s" : ""}. Nothing paid.`, W * 0.095, H * 0.965);
  },
  // who owes me?
  (t, d) => {
    rays(RED, "#a32c18", -t * 0.1, W / 2, H * 0.7); const j = (n) => (rnd(n + floor(d * 12)) - 0.5) * 7;
    const say = ["WHO", "OWES", "ME?"];
    if (tall) say.forEach((w, i) => word(w, W / 2 + j(i), H * (0.12 + i * 0.165) + j(i + 9), W * 0.9, H * 0.145, PAPER, { dx: () => mix((i % 2 ? 1 : -1) * W, 0, out(at(t, 0.12 + i * 0.22, 0.3))) }));
    else word("WHO OWES ME?", W / 2 + j(1), H * 0.16 + j(9), W * 0.86, H * 0.2, PAPER, { letters: true, dy: (i) => mix(-H, 0, out(at(t, 0.12 + (i > 8 ? 0.44 : i > 3 ? 0.22 : 0), 0.3))) });
    const base = H * 1.02, s = tall ? 1.05 : 1.04;
    const bits = [["600?", 0.17, 0.62], ["4,8??", 0.84, 0.6], ["PAID?", 0.14, 0.87], ["250", 0.87, 0.86], ["WHEN?", 0.27, 0.74], ["???", 0.74, 0.75]];
    bits.forEach(([w, x, y], i) => { const k = back(at(t, 0.9 + i * 0.16, 0.35)); if (k > 0) scope(() => scrap(w, 0, 0, tall ? 240 : 270, (rnd(i) - 0.5) * 0.5 + j(i + 20) * 0.006, i % 2 ? RED : INK), W * mix(0.5, x, k) + j(i + 3), H * mix(0.75, y, k) + j(i + 5), clamp(k)); });
    person("ama", W / 2, base, s, { mood: "worried", look: sin(d * 5) > 0 ? 0.8 : -0.8, hands: [-62, -478, 62, -478], sway: sin(d * 6) * 0.4 });
  },
  // the scraps become threads, and the loom remembers
  (t, d) => {
    flat(INK); const n = tall ? 34 : 60, gap = W / n, weave = at(t, 1.05, 1.75), fell = H * weave, colours = [SUN, LEAF, RED, SUN, PAPER, LEAF];
    for (let i = 0; i < n; i++) { const k = out(at(t, 0.05 + rnd(i) * 0.45, 0.5)); g.fillStyle = colours[i % 6]; g.fillRect(i * gap + gap * 0.32 + sin(t * 9 + i) * (1 - k) * 14, 0, gap * 0.3, H * k * 1.02); }
    if (t < 0.7) for (let i = 0; i < 6; i++) { const k = at(t, i * 0.05, 0.5); if (k < 1) scrap(["600?", "4,8??", "PAID?", "250", "WHEN?", "???"][i], W * (0.12 + i * 0.15), H * mix(0.6 + rnd(i) * 0.3, -0.3, inn(k)), 240 * (1 - k * 0.6), rnd(i) - 0.5 + k * 2); }
    if (weave > 0) {
      g.save(); g.beginPath(); g.rect(0, 0, W, fell); g.clip(); const s = tall ? 9 : 10; g.fillStyle = cloth("Akonta", s); g.fillRect(0, 0, W, H); g.restore();
      if (weave < 1) { const pass = (t * 3.4) % 2, x = pass < 1 ? pass : 2 - pass; g.fillStyle = PAPER; g.fillRect(0, fell - 3, W, 7);
        path((c) => { const cx = W * mix(-0.05, 1.05, x); c.moveTo(cx - 105, fell); c.quadraticCurveTo(cx, fell - 44, cx + 105, fell); c.quadraticCurveTo(cx, fell + 44, cx - 105, fell); }); fill(GOLD); line(INK, 8); }
    }
    const k = at(t, 2.2, 0.3); if (k > 0) { const h = tall ? H * 0.3 : H * 0.42; g.fillStyle = GREEN; g.fillRect(0, H / 2 - (h / 2) * out(k), W, h * out(k)); g.fillStyle = SUN; g.fillRect(0, H / 2 - (h / 2) * out(k), W, 9); g.fillRect(0, H / 2 + (h / 2) * out(k) - 9, W, 9);
      if (k >= 1) { word("AKONTA", W / 2, H / 2 - h * 0.17, W * 0.8, h * 0.36, SUN); word("REMEMBERS", W / 2, H / 2 + h * 0.24, (tall ? 0.8 : 0.62) * W, h * 0.2, PAPER, { dx: () => mix(W, 0, out(at(t, 2.5, 0.3))) }); } }
  },
  // a kind word, sent on the day
  (t, d) => {
    flat(GREEN); const floorY = H * 0.9; g.fillStyle = "#0a3f2c"; for (let i = 0; i < 9; i++) scope(() => g.fillRect(-60, -H, 120, H * 3), (i * W) / 7 - 60, H / 2, 1, 0.5); ground(floorY, "#0a3324");
    const px = W * (tall ? 0.27 : 0.23), py = floorY + 20, ps = tall ? 1.02 : 1.12, up = back(at(t, 0.05, 0.45));
    scope(() => { g.beginPath(); g.roundRect(-165, -640, 330, 640, 34); fill(INK); g.beginPath(); g.roundRect(-147, -614, 294, 588, 16); fill("#201a12"); g.fillStyle = cloth("Akonta", 3); g.fillRect(-147, -596, 294, 40);
      ["Ama Serwaa", "Kofi Mensah", "Yaw Darko"].forEach((n, i) => { g.fillStyle = cloth(n, 3); g.fillRect(-124, -520 + i * 92, 62, 62); g.fillStyle = "#8c7f6a"; g.fillRect(-44, -508 + i * 92, 130 - i * 22, 13); g.fillStyle = "#5b5142"; g.fillRect(-44, -480 + i * 92, 92, 10); });
      const press = t > 0.95 && t < 1.12; g.beginPath(); g.roundRect(-120, press ? -166 : -172, 240, 78, 8); fill(press ? SUN : GOLD); word("REMIND", 0, press ? -127 : -133, 168, 40, INK); }, px, py + (1 - up) * 700, ps);
    // the message crosses to her
    const fly = both(at(t, 1.1, 0.55)), ex = W * (tall ? 0.73 : 0.84), bx = mix(px, tall ? W * 0.5 : W * 0.535, fly), by = mix(H * 0.7, tall ? H * 0.2 : H * 0.29, fly);
    const paid = at(t, 2.75, 0.9), glad = t > 2.1;
    person("efua", ex, floorY + 6, tall ? 1.0 : 1.05, { look: -0.8, mood: glad ? "joy" : "glad", sway: glad ? sin(d * 6) * 0.7 : 0, hands: [mix(-96, -190, out(at(t, 2.4, 0.3))), mix(-250, -350, out(at(t, 2.4, 0.3))), 82, -268] });
    if (t > 1.1) scope(() => { const w = 580, h = 316; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 18); g.moveTo(w * 0.24, h / 2 - 4); g.lineTo(w * 0.32, h / 2 + 62); g.lineTo(w * 0.36, h / 2 - 4); fill(PAPER);
      const say = ["Good morning Efua.", "GH₵250 for the fridge", "is due today.", "Thank you. Ama"], n = floor(at(t, 1.6, 0.75) * 68); let used = 0;
      g.fillStyle = INK; g.textAlign = "left"; g.font = FACE(39); say.forEach((l, i) => { g.fillText(l.slice(0, max(0, n - used)), -w / 2 + 36, -h / 2 + 74 + i * 62); used += l.length; }); }, bx, by, mix(0.1, tall ? 1.28 : 1, fly), (1 - fly) * -0.4);
    for (let i = 0; i < 4; i++) { const k = at(t, 2.7 + i * 0.16, 0.7); if (k > 0 && k < 1) coin(mix(ex - 140, px, k), mix(floorY - 330, py - 330, k) - sin(k * PI) * H * (tall ? 0.09 : 0.02), 48, k * 11 + i); }
    if (paid >= 1) scope(() => { const k = back(at(t, 3.55, 0.25)); if (k > 0) scope(() => { oval(0, 0, 118); fill(SUN); line(INK, 9); path((c) => { c.moveTo(-54, 4); c.lineTo(-14, 46); c.lineTo(58, -44); }); g.lineCap = g.lineJoin = "round"; line(INK, 25); }, 0, 0, k); }, px, py - 350 * ps);
  },
  // paid
  (t, d) => {
    const drop = out(at(t, 0, 0.7)), s = tall ? 10 : 12, floorY = H * 0.93; flat(GREEN);
    g.save(); g.beginPath(); g.rect(0, 0, W, H * drop); g.clip(); g.fillStyle = cloth("Akonta", s); g.fillRect(0, 0, W, H); g.fillStyle = "rgba(20,17,12,.5)"; g.fillRect(0, 0, W, H); g.restore(); g.fillStyle = SUN; if (drop < 1) g.fillRect(0, H * drop - 8, W, 16);
    const bh = tall ? H * 0.34 : H * 0.62, bk = out(at(t, 0.45, 0.35)), by = tall ? H * 0.12 : H * 0.12;
    g.fillStyle = GOLD; g.fillRect(0, by, W * bk, bh); g.fillStyle = INK; g.fillRect(0, by + 14, W * bk, 5); g.fillRect(0, by + bh - 19, W * bk, 5);
    if (bk > 0.9) word("PAID", W * 0.45, by + bh / 2, W * (tall ? 0.76 : 0.55), bh * 0.74, INK, { letters: true, dy: (i) => mix(-H, 0, out(at(t, 0.7 + i * 0.1, 0.3))) });
    // the coin is the full stop
    const c = at(t, 1.25, 0.9); if (c > 0) { const r = tall ? 52 : 66, ly = by + bh / 2 + bh * (tall ? 0.12 : 0.19); coin(W * (tall ? 0.905 : 0.775), mix(-120, ly, out(c)) - (c < 1 ? sin(c * PI) * 160 : 0), r, c < 1 ? c * 16 : 0); }
    const w = d * 6.2, beat = abs(sin(w)), hop = tall ? 1.05 : 1.0;
    [["ama", tall ? 0.29 : 0.095, 0], ["efua", tall ? 0.71 : 0.905, 1]].forEach(([who, x, f]) => { const inn2 = back(at(t, 1.0 + f * 0.18, 0.45)); if (inn2 <= 0) return; const a = sin(w + f * PI);
      person(who, W * x, floorY + 10 + (1 - inn2) * 700 - beat * 16, hop, { mood: "joy", look: f ? -0.6 : 0.6, sway: a * 1.5, hands: [-128 - a * 12, -500 + a * 46, 128 - a * 12, -500 - a * 46] }); });
    ground(floorY + 34, INK); g.fillStyle = SUN; g.fillRect(0, floorY + 34, W, 7);
  },
];

export function frame(ctx, t, w, h) {
  g = ctx; tall = w / h < 1.05; W = tall ? 1000 : 1600; H = (W * h) / w; t = min(max(t, 0), LENGTH - 0.001);
  const k = w / W; g.setTransform(k, 0, 0, k, 0, 0);
  const i = CUTS.findIndex((c, n) => t < CUTS[n + 1]), u = t - CUTS[i];
  g.save(); SCENES[i](u, floor(u * 12) / 12); g.restore();
  const near = CUTS.slice(1, -1).find((c) => abs(t - c) < 0.42); if (near && near !== CUTS[3]) sweep((t - near) / 0.84 + 0.5);
}

export async function film(host, { still = false } = {}) {
  const canvas = host.querySelector("canvas"), button = host.querySelector("button"), ctx = canvas.getContext("2d", { alpha: false });
  await document.fonts.load(FACE(100)).catch(() => {});
  let t = still ? LENGTH - 0.5 : 0, last = 0, playing = !still, seen = false, raf = 0;
  const draw = () => frame(ctx, t, canvas.width, canvas.height);
  const size = () => { const b = canvas.getBoundingClientRect(), d = min(devicePixelRatio || 1, 2, 1600 / b.width); const w = round(b.width * d), h = round(b.height * d); if (w && (w !== canvas.width || h !== canvas.height)) { canvas.width = w; canvas.height = h; draw(); } };
  const label = () => { button.textContent = playing ? "Pause" : t >= LENGTH - 0.6 ? (still ? "Play the story" : "Watch again") : "Play"; };
  const tick = (now) => {
    raf = 0; if (!playing || !seen) return; const gone = now - last;
    if (gone > 30) { t += min(gone, 100) / 1000; last = now; if (t >= LENGTH) { t = LENGTH; playing = false; label(); } draw(); } // about 30 pictures a second is plenty, and kind to the battery
    raf = requestAnimationFrame(tick);
  };
  const run = () => { if (playing && seen && !raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
  const toggle = () => { if (!playing && t >= LENGTH - 0.6) t = 0; playing = !playing; label(); run(); };
  button.addEventListener("click", toggle); canvas.addEventListener("click", toggle);
  size(); label(); addEventListener("resize", size); host.classList.add("ready");
  new IntersectionObserver((es) => { seen = es[es.length - 1].intersectionRatio >= 0.35; run(); }, { threshold: [0, 0.35] }).observe(canvas);
}

// ---------- the same people, out on the page ----------
// Each acts for a few seconds when the reader reaches them, then rests; a tap or a pass of the mouse sets them going again.
const ACT = 4.8;
const board = (text, color, k) => scope(() => { g.beginPath(); g.roundRect(-108, -52, 216, 104, 6); fill(PAPER); line(INK, 7); word(text, 0, 0, 168, 54, color); }, 0, 0, k, 0, 1);
const handset = () => { g.beginPath(); g.roundRect(-17, -36, 34, 64, 8); fill(INK); g.fillStyle = cloth("Akonta", 2); g.fillRect(-11, -29, 22, 44); };
const PEOPLE = {
  // on the phone to the customer who is latest
  call: (d) => { const talk = floor(d * 4) % 3 && d < ACT;
    person("ama", 190, 640, 1, { mood: talk ? "joy" : "glad", look: 0.5 + sin(d * 1.6) * 0.4, sway: sin(d * 3) * 0.5, hands: [-98, -250, 66, -452], holds: handset });
    if (talk) for (let i = 1; i < 4; i++) { path((c) => c.arc(268, 178, 16 + i * 17 + (d * 30) % 17, -0.7, 0.7)); line(SUN, 7); } },
  // the board turns from a losing price to a safe one
  price: (d) => { const k = at(d, 1.5, 0.5), safe = k > 0.5;
    person("ama", 170, 728, 0.92, { mood: safe ? "joy" : "worried", look: 0.8, sway: safe ? sin(d * 7) * 0.7 : 0, hands: [-98, -250, 104, -470], holds: () => { g.rotate(-0.07 + (safe ? sin(d * 7) * 0.03 : 0)); g.fillStyle = INK; g.fillRect(-9, -190, 18, 230); g.fillStyle = "#c98f1c"; g.fillRect(-5, -190, 10, 226); g.translate(0, -232); board(safe ? "1,750" : "1,600", safe ? GREEN : RED, max(0.05, abs(cos(k * PI)))); } }); },
  // the message has arrived, and the answer is on its way
  remind: (d) => { const glad = d > 1.3, k = back(at(d, 1.5, 0.35));
    person("efua", 190, 728, 0.92, { mood: glad ? "joy" : "glad", look: 0.8, sway: glad ? sin(d * 5) * 0.6 : 0, hands: [-98, -250, 112, -392], holds: handset });
    if (k > 0) scope(() => { g.beginPath(); g.roundRect(0, -92, 206, 88, 16); g.moveTo(70, -8); g.lineTo(84, 24); g.lineTo(112, -8); fill(PAPER); const n = floor(at(d, 1.8, 0.8) * 3); if (d < 2.6) for (let i = 0; i < 3; i++) { oval(64 + i * 38, -48, i <= n ? 11 : 7); fill(INK); } else word("I'LL PAY", 103, -48, 160, 34, GREEN); }, 106 + 84 * (1 - k), 104 + 24 * (1 - k), k); },
  // change, tossed from hand to hand
  count: (d) => { const run = min(d, ACT - 0.4), up = (o) => sin(run * 6.4 + o) * 22;
    for (let i = 0; i < 3; i++) { const k = (run * 0.62 + i / 3) % 1, side = floor(run * 0.62 + i / 3) % 2, q = side ? 1 - k : k; coin(mix(74, 326, q), 296 - sin(k * PI) * 270, 30, k * 9 + i); }
    person("ama", 200, 640, 1, { mood: "joy", look: sin(run * 3.2) * 0.9, sway: sin(run * 6.4) * 0.5, hands: [-128, -322 + up(0), 128, -322 + up(PI)] }); },
};
// a painted shop with the reader's own name over the door. The shutter goes up and the first customer walks in
function shop(d, name) {
  const up = both(at(d, 0.25, 1.3)), own = name && name !== "Akonta", yarn = own ? name : "Akonta", sign = (own ? name : "Your shop").toUpperCase();
  g.fillStyle = "#0a3b29"; g.fillRect(0, 806, W, 14); // the ground
  g.fillStyle = BROWN; g.fillRect(96, 214, 808, 596); g.fillStyle = INK; g.fillRect(134, 250, 732, 556);
  g.save(); g.beginPath(); g.rect(134, 250, 732, 556); g.clip();
  g.fillStyle = "#c98f1c"; g.fillRect(134, 250, 732, 556);
  [424, 560].forEach((y) => { g.fillStyle = BROWN; g.fillRect(134, y, 732, 16); }); // shelves
  [0, 1, 2, 3].forEach((i) => { const x = 166 + i * 62; for (let k = 0; k < 2 + ((i * 7) % 4); k++) { g.fillStyle = cloth(["Ama Serwaa", "Efua Asante", "Kofi Mensah", yarn][i], 2); g.fillRect(x + (k % 2) * 3, 406 - k * 19, 50, 17); } });
  [0, 1, 2].forEach((i) => { g.beginPath(); g.roundRect(172 + i * 58, 478, 40, 80, 7); fill(INK); g.fillStyle = [LEAF, RED, SUN][i]; g.fillRect(177 + i * 58, 486, 30, 58); });
  g.beginPath(); g.roundRect(372, 500, 92, 58, 6); fill(RED); line(INK, 5); oval(394, 530, 13); fill(INK); oval(442, 530, 13); fill(INK); // a radio
  fridge(776, 806, 1.12);
  const wave = sin(min(d, ACT) * 9) * 18, hello = d > 1.5;
  person("ama", 560, 850, 0.86, { mood: hello ? "joy" : "glad", look: -0.6, sway: sin(min(d, ACT) * 4) * 0.4, hands: hello ? [-128 - wave * 0.4, -492 + wave, 96, -250] : [-96, -250, 96, -250] });
  g.fillStyle = BROWN; g.fillRect(392, 640, 284, 170); g.fillStyle = cloth(yarn, 4); g.fillRect(392, 662, 284, 144); g.fillStyle = SUN; g.fillRect(380, 632, 308, 20); g.fillStyle = INK; g.fillRect(380, 650, 308, 5);
  const low = mix(806, 236, up); g.fillStyle = "#8f8a7c"; g.fillRect(134, 250, 732, low - 250); g.fillStyle = "#6f6a5e"; for (let y = low - 22; y > 240; y -= 26) g.fillRect(134, y, 732, 5); if (up < 1) { g.fillStyle = INK; g.fillRect(134, low - 8, 732, 10); g.fillRect(460, low - 34, 80, 14); }
  g.restore();
  // awning in the shop's own cloth, and the signboard
  g.save(); g.beginPath(); g.moveTo(96, 214); g.lineTo(904, 214); g.lineTo(946, 300); for (let i = 7; i >= 0; i--) { const x = 54 + i * 111.5; g.quadraticCurveTo(x + 55.7, 346, x, 300); } g.closePath(); g.fillStyle = cloth(yarn, 6); g.fill(); line(INK, 8); g.restore();
  g.fillStyle = INK; g.fillRect(180, 176, 16, 40); g.fillRect(804, 176, 16, 40);
  g.beginPath(); g.roundRect(70, 20, 860, 166, 8); fill(PAPER); line(INK, 9); g.beginPath(); g.roundRect(88, 38, 824, 130, 4); line(RED, 7); word(sign, 500, 103, 760, 74, own ? GREEN : INK);
  const walk = at(d, 1.7, 1.9), s = d * 7.4; if (walk > 0) person("efua", mix(-110, 262, out(walk) * 0.35 + walk * 0.65), 846, 0.86, { step: walk < 1 ? s : null, look: 0.8, mood: walk < 1 ? "glad" : "joy", hands: walk < 1 ? [-70 + sin(s) * 40, -240, 70 - sin(s) * 40, -240] : [-96, -250, 128, -440] });
}
export function act(ctx, kind, d, w, h, name) {
  g = ctx; W = kind === "shop" ? 1000 : 480; const k = w / W; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); g.setTransform(k, 0, 0, k, 0, 0);
  g.save(); kind === "shop" ? shop(d, name) : PEOPLE[kind](d); g.restore();
}
export async function people(canvas, { still = false } = {}) {
  await document.fonts.load(FACE(100)).catch(() => {});
  const ctx = canvas.getContext("2d"), kind = canvas.dataset.who, root = document.documentElement; let t = still ? ACT : 0, last = 0, seen = false, raf = 0, begun = still, was = -1;
  const draw = () => { act(ctx, kind, floor(t * (kind === "shop" ? 24 : 12)) / (kind === "shop" ? 24 : 12), canvas.width, canvas.height, root.dataset.shop); };
  const size = () => { const b = [canvas.clientWidth, canvas.clientHeight], q = min(devicePixelRatio || 1, 2), w = round(b[0] * q), h = round(b[1] * q); if (w && (w !== canvas.width || h !== canvas.height)) { canvas.width = w; canvas.height = h; draw(); } };
  const tick = (now) => { raf = 0; if (!seen || t >= ACT) return; t = min(ACT, t + min(now - last, 100) / 1000); last = now; const n = floor(t * 24); if (n !== was) { was = n; draw(); } raf = requestAnimationFrame(tick); };
  const run = () => { if (seen && begun && t < ACT && !raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
  const again = () => { if (t >= ACT && !still) { t = kind === "shop" ? 1.6 : 0; run(); } };
  canvas.addEventListener("pointerenter", again); canvas.addEventListener("click", again); addEventListener("resize", size); addEventListener("shopname", () => { if (kind === "shop") draw(); });
  size(); canvas.classList.add("ready");
  new IntersectionObserver((es) => { const e = es[es.length - 1]; seen = e.isIntersecting; if (e.intersectionRatio > 0.55) begun = true; run(); }, { threshold: [0, 0.6] }).observe(canvas);
}
