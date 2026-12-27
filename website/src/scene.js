// The shapes in the 3D at the top of the page, each a list of points (place, direction it faces, place on its picture) and triangles.
const { PI, sin, cos } = Math, TAU = PI * 2;
const make = () => { const v = [], i = []; return { v, i, at: (...p) => v.push(...p) / 8 - 1, tri: (...t) => i.push(...t), done: () => ({ v: new Float32Array(v), i: new Uint16Array(i) }) }; };
const strip = (m, rows) => { for (let r = 0; r + 1 < rows.length; r++) for (let k = 0; k + 1 < rows[r].length; k++) { const a = rows[r][k], b = rows[r][k + 1], c = rows[r + 1][k], d = rows[r + 1][k + 1]; m.tri(a, b, c, b, d, c); } };

// the C of the cedi: a rounded bar bent round, with rounded ends
export function bentC(open = 0.75, turns = 64, soft = 5) {
  const m = make(), R0 = 1.25, R1 = 2, Z = 0.35, B = 0.1, BZ = 0.12, edge = [];
  [[R1, Z, 0], [R0, Z, 1], [R0, -Z, 2], [R1, -Z, 3]].forEach(([r, z, q]) => { for (let k = 0; k <= soft; k++) { const a = (q + k / soft) * PI / 2; edge.push([r, z, cos(a), sin(a)]); } }); edge.push(edge[0]);
  const row = (a, e, out) => edge.map(([r, z, nr, nz]) => { const c = cos(a), s = sin(a), k = Math.sqrt(1 - e * e), q = r + nr * B * k, d = out * e; return m.at(q * c - s * d * B + 0.25, q * s + c * d * B, z + nz * BZ * k, nr * k * c - s * d, nr * k * s + c * d, nz * k, 0, 0); });
  const rows = [], ends = [open, TAU - open]; for (let k = soft; k > 0; k--) rows.push(row(ends[0], sin(k / soft * PI / 2), -1)); for (let k = 0; k <= turns; k++) rows.push(row(open + (ends[1] - open) * k / turns, 0, 1)); for (let k = 1; k <= soft; k++) rows.push(row(ends[1], sin(k / soft * PI / 2), 1)); strip(m, rows);
  ends.forEach((a, e) => { const d = e ? 1 : -1, c = cos(a), s = sin(a), p = [[R1, Z], [R0, Z], [R0, -Z], [R1, -Z]].map(([r, z]) => m.at(r * c - s * d * B + 0.25, r * s + c * d * B, z, -s * d, c * d, 0, 0, 0)); m.tri(p[0], p[1], p[2], p[0], p[2], p[3]); });
  return m.done();
}
export function block(w, h, d) {
  const m = make(); [[0, 1, 2], [1, 2, 0], [2, 0, 1]].forEach(([n, a, b]) => [-1, 1].forEach((s) => { const z = [w / 2, h / 2, d / 2], c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => { const p = [0, 0, 0], q = [0, 0, 0]; p[n] = s * z[n]; p[a] = x * z[a]; p[b] = y * z[b]; q[n] = s; return m.at(...p, ...q, 0, 0); }); m.tri(c[0], c[1], c[2], c[0], c[2], c[3]); })); return m.done();
}
// a rounded slab (the phone), or only its front with a picture on it (the screen)
export function slab(w, h, r, depth, soft = 0, steps = 10) {
  const m = make(), rim = []; [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]].forEach(([x, y, q]) => { for (let k = 0; k <= steps; k++) { const a = (q + k / steps) * PI / 2; rim.push([x * (w / 2 - r), y * (h / 2 - r), cos(a), sin(a)]); } }); rim.push(rim[0]);
  const loop = (out, z, nz) => { const s = Math.sqrt(1 - nz * nz); return rim.map(([x, y, c, n]) => m.at(x + c * (r + out), y + n * (r + out), z, c * s, n * s, nz, (x + c * r) / w + 0.5, (y + n * r) / h + 0.5)); };
  const lid = (z, nz) => { const mid = m.at(0, 0, z, 0, 0, nz, 0.5, 0.5), l = loop(0, z, nz); for (let k = 0; k + 1 < l.length; k++) m.tri(mid, l[k], l[k + 1]); };
  if (soft) { const rows = []; for (const s of [1, -1]) for (let k = 0; k <= 5; k++) { const a = (s > 0 ? k : 5 - k) / 5 * PI / 2; rows.push(loop(sin(a) * soft, s * (depth / 2 + cos(a) * soft), s * cos(a))); } strip(m, rows); lid(-depth / 2 - soft, -1); }
  lid(depth / 2 + soft, 1); return m.done();
}
export function disc(r, d, n = 32) { // a coin: a rim, and a picture on both faces
  const m = make(), ring = [1, -1].map((s) => Array.from({ length: n + 1 }, (_, k) => { const a = k / n * TAU; return m.at(cos(a) * r, sin(a) * r, s * d / 2, cos(a), sin(a), 0, 0.02, 0.5); })); strip(m, ring);
  [1, -1].forEach((s) => { const mid = m.at(0, 0, s * d / 2, 0, 0, s, 0.5, 0.5), l = Array.from({ length: n + 1 }, (_, k) => { const a = k / n * TAU; return m.at(cos(a) * r, sin(a) * r, s * d / 2, 0, 0, s, s * cos(a) / 2 + 0.5, sin(a) / 2 + 0.5); }); for (let k = 0; k < n; k++) m.tri(mid, l[k], l[k + 1]); }); return m.done();
}
export function sheet(w, h, nx, ny) { const m = make(), rows = []; for (let y = 0; y <= ny; y++) { const r = []; for (let x = 0; x <= nx; x++) r.push(m.at((x / nx - 0.5) * w, (0.5 - y / ny) * h, 0, 0, 0, 1, x / nx, 1 - y / ny)); rows.push(r); } strip(m, rows); return m.done(); }

export function coinFace() {
  const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d");
  g.fillStyle = "#f0c65a"; g.fillRect(0, 0, 256, 256); g.strokeStyle = "#9c6d14"; g.lineCap = "round"; g.lineWidth = 7; g.beginPath(); g.arc(128, 128, 106, 0, TAU); g.stroke();
  g.strokeStyle = "#5b3d0a"; g.lineWidth = 20; g.beginPath(); g.arc(132, 128, 47, 0.75, TAU - 0.75); g.stroke(); g.lineWidth = 14; g.beginPath(); g.moveTo(140, 58); g.lineTo(120, 198); g.stroke(); return c;
}
