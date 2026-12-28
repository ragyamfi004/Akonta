// Ama, Efua, the fridge and the coin as real 3D models. They are modelled in code and drawn by the phone's graphics chip, with no 3D
// library and nothing to download but this file. film.js decides where everyone stands and what they do; this only gives them bodies.
// Where 3D isn't available, or turns out slow, models() gives nothing (or rest() is called) and the drawn people carry on.
import { g, W, H, canvas, restore, GOLD, SUN, GREEN, RED, PAPER, INK, BROWN, PI, TAU, sin, cos, min, max, abs, hypot, clamp, mix, coin, handset, scope, bring } from "../../app/js/folk.js";
import { drawCloth } from "../../app/js/cloth.js";
import { mul, place, turnX, turnY, turnZ, all, sub, cross, unit, program, context, wait } from "./shapes.js";

const SKIN = "#7a4323", SHADE = "#623318", LIP = "#5e2018", HAIR = "#1d1511", SHOE = "#33200f", FAR = 2200;
const paints = {}, rgb = (hex) => (paints[hex] ||= [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2));

const go = (m, [x, y, z]) => [0, 1, 2].map((i) => m[i] * x + m[4 + i] * y + m[8 + i] * z + m[12 + i]);
const lerp = (a, b, k) => a.map((v, i) => mix(v, b[i], k));

// ---------- shapes: any surface that can be written as f(u, v) ----------
function surface(f, nu, nv, ru = 1, rv = 1) {
  const v = [], e = 1e-3;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const a = i / nu, b = j / nv, p = f(a, b), q = clamp(b * 0.996 + 0.002), n = unit(cross(sub(f(a + e, q), f(a - e, q)), sub(f(a, q + e), f(a, q - e))));
    v.push(...p, ...n, a * ru, b * rv);
  }
  return { v: new Float32Array(v), i: grid(nu, nv) };
}
const grids = {};
function grid(nu, nv) { return (grids[nu + "," + nv] ||= (() => { const t = []; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; t.push(a, a + 1, b, a + 1, b + 1, b); } return new Uint16Array(t); })()); }
const ball = (bump = () => 1, nu = 22, nv = 16) => surface((u, v) => { const a = u * TAU, b = (v - 0.5) * PI, r = bump(a, b); return [sin(a) * cos(b) * r, sin(b) * r, cos(a) * cos(b) * r]; }, nu, nv);
const ring = (r, n = 28) => surface((u, v) => { const a = u * TAU, b = -v * TAU; return [sin(a) * (1 + r * cos(b)), r * sin(b), cos(a) * (1 + r * cos(b))]; }, n, 8);
const curve = (pts, v) => { const k = v * (pts.length - 1), i = min(pts.length - 2, Math.floor(max(0, k))), t = k - i, p = (n) => pts[max(0, min(pts.length - 1, n))]; return pts[0].map((_, c) => { const a = p(i - 1)[c], b = p(i)[c], d = p(i + 1)[c], e = p(i + 2)[c]; return b + 0.5 * t * (d - a + t * (2 * a - 5 * b + 4 * d - e + t * (3 * (b - d) + e - a))); }); };
const spun = (profile, folds, ru, rv, nu = 44, nv = 14) => surface((u, v) => { const [r, y] = curve(profile, v), a = u * TAU, k = r * (1 + folds * (1 - v) ** 1.4 * sin(a * 9)); return [sin(a) * k, y, cos(a) * k]; }, nu, nv, ru, rv);
// a tube through points [x, y, z, radius]; the arms and legs are made afresh for every picture, so this is written to be quick
const rounds = {}, circle = (n) => (rounds[n] ||= Array.from({ length: n + 1 }, (_, i) => [sin((i / n) * TAU), cos((i / n) * TAU)]));
function tube(pts, nu = 14, nv = 16, ru = 1, rv = 1, v = new Float32Array((nu + 1) * (nv + 1) * 8)) {
  const c = circle(nu); let o = 0;
  for (let j = 0; j <= nv; j++) {
    const b = j / nv, p = curve(pts, b), d = unit(sub(curve(pts, min(1, b + 0.02)), curve(pts, max(0, b - 0.02)))), x = unit(cross(d, abs(d[2]) > 0.9 ? [0, 1, 0] : [0, 0, 1])), z = cross(x, d), r = p[3];
    for (let i = 0; i <= nu; i++) { const [s, k] = c[i], a = x[0] * s + z[0] * k, e = x[1] * s + z[1] * k, f = x[2] * s + z[2] * k; v[o] = p[0] + a * r; v[o + 1] = p[1] + e * r; v[o + 2] = p[2] + f * r; v[o + 3] = a; v[o + 4] = e; v[o + 5] = f; v[o + 6] = (i / nu) * ru; v[o + 7] = b * rv; o += 8; }
  }
  return { v, i: grid(nu, nv) };
}
// a box with rounded edges: a ball pushed out to the corners
const box = (w, h, d, r) => { const s = surface((u, v) => { const a = u * TAU, b = (v - 0.5) * PI, e = 0.16, p = (x) => (abs(x) < 1e-9 ? 0 : Math.sign(x) * abs(x) ** e), x = p(sin(a)) * p(cos(b)), y = p(sin(b)), z = p(cos(a)) * p(cos(b)), n = unit([sin(a) * cos(b), sin(b), cos(a) * cos(b)]); return [x * (w - r) + n[0] * r, y * (h - r) + n[1] * r, z * (d - r) + n[2] * r]; }, 40, 28);
  for (let i = 0, j = 0; j <= 28; j++) for (let k = 0; k <= 40; k++, i += 8) { const a = (k / 40) * TAU, b = (j / 28 - 0.5) * PI, q = (x) => Math.sign(x) * abs(x) ** 1.9; s.v.set(unit([q(sin(a) * cos(b)) / w, q(sin(b)) / h, q(cos(a) * cos(b)) / d]), i + 3); }
  return s; };

const V = `#version 300 es
layout(location=0) in vec3 p;layout(location=1) in vec3 n;layout(location=2) in vec2 t;uniform mat4 m;uniform mat3 nm;uniform vec4 view;uniform mat3 sun;uniform float dark;out vec3 N,S,P;out vec2 T;
void main(){vec4 w=m*vec4(p,1.);P=w.xyz;N=nm*n;T=t;vec3 s=sun*(w.xyz-vec3(view.xy,0.));S=vec3(s.xy/460.,s.z/700.)*.5+.5;
if(dark>.5)gl_Position=vec4(s.xy/460.,s.z/700.,1.);else gl_Position=vec4((w.xy-view.xy)/view.zw,-w.z/700.,1.-w.z/${FAR}.);}`;
const F = `#version 300 es
precision highp float;precision highp sampler2DShadow;in vec3 N,S,P;in vec2 T;uniform vec3 col,L;uniform vec4 look;uniform sampler2D tex;uniform sampler2DShadow shade;uniform float dark;out vec4 o;
void main(){if(dark>.5){o=vec4(1);return;}vec3 n=normalize(N);if(!gl_FrontFacing)n=-n;vec3 base=col;if(look.x>.5){vec4 c=texture(tex,T);base=pow(c.rgb,vec3(2.2));}
float d=dot(n,L),s=0.;vec3 q=S;q.z-=.0035+.004*(1.-max(d,0.));for(int i=0;i<4;i++)s+=texture(shade,q+vec3(vec2(i&1,i>>1)*2.-1.,0.)*vec3(.0011,.0011,0.));s=mix(.25,1.,s*.25);
float k=smoothstep(-.25,.95,d)*s;vec3 v=vec3(0,0,1),h=normalize(L+v);
vec3 light=vec3(1.62,1.47,1.24)*k+mix(vec3(.30,.20,.14),vec3(.50,.50,.52),n.y*.5+.5);
light+=look.w*vec3(.30,.07,.02)*smoothstep(-.35,.15,d)*(1.-smoothstep(.15,.6,d));
vec3 c=base*light+look.y*s*pow(max(dot(n,h),0.),look.z)*vec3(1.,.93,.8);
float r=pow(1.-max(n.z,0.),3.);c+=r*(.10+base*.55)*smoothstep(-.6,.6,n.x+n.y*.5);
c=c*(1.+c*.12)/(1.+c*.42);o=vec4(pow(c,vec3(1./2.2)),1.);}`;

export async function models() {
  const el = document.createElement("canvas"); el.width = el.height = 16;
  const gl = context(el, { powerPreference: "low-power" }); if (!gl) return null;
  const prog = await program(gl, V, F); gl.useProgram(prog);
  const U = {}; ["m", "nm", "view", "sun", "dark", "col", "L", "look", "tex", "shade"].forEach((n) => { U[n] = gl.getUniformLocation(prog, n); });
  // the light comes over the reader's left shoulder
  const L = unit([-0.5, 0.72, 0.62]), X = unit(cross([0, 1, 0], L)), Y = cross(L, X); gl.uniform3fv(U.L, L); gl.uniformMatrix3fv(U.sun, false, [X[0], Y[0], -L[0], X[1], Y[1], -L[1], X[2], Y[2], -L[2]]); gl.uniform1i(U.tex, 0); gl.uniform1i(U.shade, 1);
  const SH = 1024, shade = gl.createTexture(), fb = gl.createFramebuffer(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, shade); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SH, SH);
  [[gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([a, b]) => gl.texParameteri(gl.TEXTURE_2D, a, b));
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shade, 0); gl.drawBuffers([gl.NONE]); gl.activeTexture(gl.TEXTURE0); gl.enable(gl.DEPTH_TEST);

  const upload = (mesh, live) => {
    const a = mesh.a = gl.createVertexArray(); gl.bindVertexArray(a); mesh.b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, mesh.b); gl.bufferData(gl.ARRAY_BUFFER, mesh.v, live ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
    [3, 3, 2].forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 32, i * 12); });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.i, gl.STATIC_DRAW); mesh.n = mesh.i.length; return mesh;
  };
  const limbs = {}; // one set of buffers for each arm, leg and sleeve, filled again for every picture
  const bend = (key, pts, nu, nv, ru, rv) => { const k = limbs[key], t = tube(pts, nu, nv, ru, rv, k?.v); if (!k) return (limbs[key] = upload(t, true)); gl.bindBuffer(gl.ARRAY_BUFFER, k.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, t.v); return k; };
  const textures = {}, texture = (key, w, h, paint) => (textures[key] ||= (() => { const c = document.createElement("canvas"); c.width = w; c.height = h; paint(c.getContext("2d")); const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); return t; })());
  const woven = (name) => texture(name, 320, 320, (c) => drawCloth(c, name, { cols: 40, rows: 40, s: 8 }));

  const out = { detail: 1 }; let parts = [];
  // small round things (beads, fingers, eyes) are modelled roughly and cast no shadow: nobody can see the difference
  const add = (mesh, m, color, { tex = null, shine = 0.1, tight = 18, skin = 0 } = {}, casts = true) => { const size = max(...[0, 4, 8].map((i) => hypot(m[i], m[i + 1], m[i + 2]))), small = mesh === sphere && size < 19; parts.push([small ? pea : mesh, m, color && rgb(color), tex, shine, tight, skin, casts && !small]); };
  const I = place();
  // draws the parts gathered so far into the picture film.js is painting: x0..x1 and y0..y1 are the room they take, in its units
  function show(x0, y0, x1, y1, shadows = true) {
    const t = g.getTransform(), k = hypot(t.a, t.b) * out.detail, w = Math.ceil((x1 - x0) * k), h = Math.ceil((y1 - y0) * k); if (w < 2 || h < 2) { parts = []; return; }
    if (el.width < w || el.height < h) { el.width = max(el.width, w); el.height = max(el.height, h); }
    gl.uniform4f(U.view, (x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2);
    const pass = (dark) => { gl.uniform1f(U.dark, dark); for (const [mesh, m, col, tex, shine, tight, skin, casts] of parts) {
      if (dark && !casts) continue;
      gl.uniformMatrix4fv(U.m, false, m);
      if (!dark) { const a = [m[0], m[1], m[2]], b = [m[4], m[5], m[6]], c = [m[8], m[9], m[10]], f = dotSign(a, b, c); gl.uniformMatrix3fv(U.nm, false, [...cross(b, c), ...cross(c, a), ...cross(a, b)].map((q) => q * f)); if (col) gl.uniform3fv(U.col, col); gl.uniform4f(U.look, tex ? 1 : 0, shine, tight, skin); if (tex) gl.bindTexture(gl.TEXTURE_2D, tex); }
      gl.bindVertexArray(mesh.a); gl.drawElements(gl.TRIANGLES, mesh.n, gl.UNSIGNED_SHORT, 0); } };
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, SH, SH); gl.clear(gl.DEPTH_BUFFER_BIT); if (shadows) pass(1);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, shade); gl.activeTexture(gl.TEXTURE0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, el.height - h, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); pass(0); parts = [];
    g.drawImage(el, 0, 0, w, h, x0, -y1, x1 - x0, y1 - y0);
  }
  const dotSign = (a, b, c) => { const d = cross(a, b); return d[0] * c[0] + d[1] * c[1] + d[2] * c[2] < 0 ? -1 : 1; };

  // ---------- the shapes everyone shares ----------
  const M = {}, LATER = {}; let room = Infinity; // while they are being dressed, only a shape or two is made before the page gets its turn
  const mesh = (k, f) => { if (!M[k]) { if (room-- <= 0) throw LATER; M[k] = upload(f()); } return M[k]; };
  const sphere = mesh("ball", () => ball(undefined, 20, 14)), pea = mesh("pea", () => ball(undefined, 10, 8));
  const wide = [46, 55, 47]; // the head, and how far forward its face is at a point
  const headShape = (u, v) => { const a = u * TAU, b = (v - 0.5) * PI, low = max(0, -sin(b)), w = 1 - 0.2 * low ** 2.2; return [sin(a) * cos(b) * wide[0] * w, sin(b) * wide[1], cos(a) * cos(b) * wide[2] * (1 - 0.1 * low * low)]; };
  const face = (x, y) => { const low = max(0, -y / wide[1]), w = wide[0] * (1 - 0.2 * low ** 2.2); return wide[2] * (1 - 0.1 * low * low) * Math.sqrt(max(0.02, 1 - (x / w) ** 2 - (y / wide[1]) ** 2)); };
  const onFace = (pts, r, lift = 1) => pts.map(([x, y, k = 1]) => [x, y, face(x, y) + lift, r * k]);
  const arc = (x, y, w, h, n = 7) => Array.from({ length: n }, (_, i) => { const q = (i / (n - 1)) * 2 - 1; return [x + q * w, y + h * (1 - q * q), 1 - 0.55 * q * q]; });
  const smile = (top, bottom, w, lift) => surface((u, v) => { const x = (u * 2 - 1) * w, c = 1 - (x / w) ** 2, y = mix(top - 2.5 * c, bottom(c), v); return [x, y, face(x, y) + lift]; }, 14, 6);

  function person(who, x, y, s, o) {
    const ama = who === "ama", { hands = [-96, -250, 96, -250], look = 0, mood = "glad", step = null, sway = 0 } = o, walking = step !== null, name = ama ? "Akontaa" : "Efua Asante";
    const print = { tex: woven(name), shine: 0.05, tight: 10 }, skin = { shine: 0.16, tight: 22, skin: 1 }, top = ama ? [null, print] : [RED, { shine: 0.06, tight: 10 }];
    const face1 = walking ? look * 0.95 : look * 0.3, turn = turnY(face1), bob = walking ? abs(sin(step)) * 9 : 0, hip = sway * 10, up = place(0, bob, 0), body = mul(up, turn);
    // legs and shoes: a stride goes the way the body faces
    const lift = walking ? [max(0, sin(step)) * 26, max(0, -sin(step)) * 26] : [0, 0], stride = walking ? [cos(step) * 58, -cos(step) * 58] : [4, 4];
    [0, 1].forEach((i) => { const sx = i ? 27 : -27, foot = go(turn, [sx, 20 + lift[i], stride[i] - 6]), knee = go(turn, [sx * 0.95, 88 + bob + lift[i] * 0.6, stride[i] * 0.5 + 12]), thigh = go(turn, [sx * 0.8, 150 + bob, 0]);
      add(bend("leg" + i, [[...thigh, 20], [...knee, 16], [...foot, 12.5]], 12, 8), I, SKIN, skin); add(sphere, all(place(foot[0], 9 + lift[i], foot[2]), turn, turnX(walking ? lift[i] * 0.02 : 0), place(0, 0, 12, 16, 10.5, 32)), SHOE, { shine: 0.35, tight: 40 }); add(mesh("strap", () => ring(0.16, 18)), all(place(foot[0], 14 + lift[i], foot[2]), turn, place(0, 0, 8, 14, 14, 15)), GOLD, { shine: 0.5, tight: 40 }); });
    // skirt and top. The hips sway under the shoulders, and the hem swings with each step
    const lean = (y0, h, bottom, topx = 0, z = 0) => { const m = place(); m[4] = (topx - bottom) / h; m[12] = bottom - m[4] * y0; m[6] = -z / h; m[14] = z + (z / h) * y0; return m; }, swing = walking ? cos(step) * 10 : -hip * 0.5;
    add(mesh("skirt", () => spun([[86, 66], [96, 60], [98, 84], [95, 118], [88, 156], [76, 198], [60, 238], [50, 268]], 0.05, 4, 1.35)), all(up, lean(62, 204, -swing + hip * 0.3, hip), turn, place(0, 0, 0, 1, 1, 0.8)), null, print);
    const chest = all(up, lean(262, 138, hip), turn);
    add(mesh("top", () => spun([[53, 252], [51, 272], [53, 298], [60, 326], [67, 350], [66, 372], [52, 391], [26, 402], [16, 404]], 0, 3, 0.95)), mul(chest, place(0, 0, 0, 1, 1, 0.66)), ...top);
    add(mesh("belt", () => ring(0.13, 32)), mul(chest, place(0, 270, 0, 51, 58, 35)), ama ? GOLD : SUN, { shine: 0.3, tight: 26 });
    // neck and beads
    add(bend("neck", [[0, 384 + bob, 0, 22], [0, 406 + bob, 1, 18.5], [0, 432 + bob, 2, 19]], 14, 6), I, SHADE, skin);
    for (let i = 0; i < 13; i++) { const a = ((i - 6) / 6) * 1.9; add(sphere, all(body, place(sin(a) * 39, 397 - cos(a) * 14, cos(a) * 36 + 5, 7)), i % 2 ? RED : SUN, { shine: 0.6, tight: 50 }); }

    // the head turns further than the body does
    const worried = mood === "worried", joy = mood === "joy", tilt = -sway * 0.07 + (joy && !walking ? 0.03 : 0);
    const head = all(place(sway * -1.5, 408 + bob, 4), turnZ(tilt), turnY(look * (walking ? 1 : 0.55)), turnX(worried ? 0.13 : joy ? -0.07 : 0), place(0, 0, 0, 1.13), place(0, 54, 0)), on = (m, color, look) => add(m, head, color, look, false), put = (m, ...r) => add(sphere, mul(head, m), ...r);
    on(mesh("head", () => surface(headShape, 32, 24)), SKIN, skin);
    [-1, 1].forEach((e) => { put(place(e * 45, -4, -3, 6, 11, 8), SKIN, skin); add(mesh("hoop", () => ring(0.17, 22)), all(head, place(e * 48, -26, 0), turnX(PI / 2), turnZ(0), place(0, 0, 0, 10)), SUN, { shine: 0.9, tight: 60 }); });
    // eyes, brows, nose and mouth sit on the face itself
    const ey = 1;
    [-1, 1].forEach((e, i) => { const ex = e * 17.5, ez = face(ex, ey);
      if (joy) on(mesh("shut" + i, () => tube(onFace(arc(ex, ey - 4, 10.5, 9), 2.7, 0.6), 8, 12)), INK, { shine: 0.2 });
      else {
        put(all(place(ex, ey, ez - 1.6), turnY(e * 0.36), place(0, 0, 0, 10, 10.5, 4)), "#fbf4e6", { shine: 0.3, tight: 60 }); const gx = ex + clamp(abs(look)) * Math.sign(look) * 2.4 - e * 0.8;
        put(all(place(gx, ey - 0.4, ez + 1.6), turnY(e * 0.3), place(0, 0, 0, 6.4, 7.4, 2.4)), "#1a0f0a", { shine: 0.5, tight: 70 }); put(place(gx - 2.2, ey + 3, ez + 4, 1.9, 1.9, 0.9), "#ffffff", { shine: 0.9 });
        on(mesh("lash" + i, () => tube(onFace(arc(ex, ey + 3.5, 12, 8.5), 2.3, 1.6), 8, 12)), INK, { shine: 0.1 });
      }
      const by = 19 + (joy ? 3 : 0);
      on(mesh(`brow${i}${mood}`, () => tube(onFace(arc(ex, by, 11, 3.5).map(([a, b, k]) => [a, b + (worried ? -(a - ex) * e * 0.4 : (a - ex) * e * -0.12), k]), 2.6, 0.6), 8, 10)), HAIR, { shine: 0.05 });
      put(place(e * 5.2, -13.5, face(5, -13) + 1.5, 4.4, 3.6, 4.4), SKIN, skin); });
    put(place(0, -9.5, face(0, -10) + 2, 6, 8, 6.5), SKIN, skin);
    if (joy) { on(mesh("grin", () => smile(-22, (c) => -22 - 17 * Math.sqrt(max(0, c)), 17.5, 1)), "#4a1310", { shine: 0.1 }); on(mesh("teeth", () => smile(-22.4, (c) => -22.4 - 7 * Math.sqrt(max(0, c)), 15.4, 2)), "#fffaf0", { shine: 0.3 }); on(mesh("lipUp", () => tube(onFace(arc(0, -21.5, 18, -2.4, 9), 2.3, 1.2), 8, 14)), LIP, { shine: 0.35 }); on(mesh("lipLow", () => tube(onFace(Array.from({ length: 11 }, (_, i) => { const a = (i / 10) * PI; return [-cos(a) * 17.5, -22 - sin(a) * 17, 0.6 + sin(a) * 0.6]; }), 2.3, 1.2), 8, 18)), LIP, { shine: 0.35 }); }
    else { const bow = worried ? 6 : -6.5; on(mesh("lip" + bow, () => tube(onFace(arc(0, worried ? -31 : -23, 12.5, bow, 9), 3.1, 0.6), 8, 14)), LIP, { shine: 0.4, tight: 30 }); }
    if (ama) { // a headwrap: a folded crown, a band across the brow, and a bow tied high
      const wrap = { shine: 0.12, tight: 14 };
      add(mesh("crown", () => ball((a, b) => 1 + 0.035 * sin(a * 2 + b * 9) * cos(b), 30, 18)), all(head, place(0, 48, -7), turnX(-0.16), place(0, 0, 0, 54, 42, 53)), GOLD, wrap);
      [[28, 50, 49, 0.15, -0.24, 0.04], [37, 52, 51, 0.15, -0.16, -0.1], [47, 51, 50, 0.15, -0.08, 0.13]].forEach(([yy, a, b, r, tip, roll], i) => add(mesh("fold" + i, () => ring(r, 36)), all(head, place(0, yy, -4), turnX(tip), turnZ(roll), place(0, 0, 0, a, 52, b)), i % 2 ? SUN : GOLD, wrap));
      // the ends of the cloth stand up in a pleated fan, held by a knot
      const fan = mesh("fan", () => surface((u, v) => { const a = (u - 0.5) * 2.9, q = 14 + v * (50 - 7 * cos(a * 2)), f = cos(u * TAU * 7); return [sin(a) * q * 1.12, cos(a) * q, f * 5 * v - v * v * 9]; }, 84, 8));
      add(fan, all(head, place(9, 66, 27), turnZ(-0.2), turnX(-0.12)), SUN, wrap); add(fan, all(head, place(3, 64, 19), turnZ(0.16), turnX(-0.2), place(0, 0, 0, 1.12)), GOLD, wrap); put(all(place(9, 68, 36), turnZ(-0.2), place(0, 0, 0, 17, 13, 13)), GOLD, wrap);
    } else { // natural hair, up in a puff, with a gold band
      const curls = { shine: 0.1, tight: 8 };
      put(all(place(0, 19, -11), place(0, 0, 0, 50, 45, 49)), HAIR, curls);
      add(mesh("puff", () => ball((a, b) => 1 + 0.045 * sin(a * 11 + b * 3) * sin(b * 13) + 0.02 * sin(a * 23) * cos(b * 19), 40, 26)), mul(head, place(0, 80, -9, 47, 39, 44)), HAIR, curls);
      add(mesh("band", () => ring(0.15, 36)), all(head, place(0, 22, -5), turnX(-0.38), place(0, 0, 0, 49, 60, 53)), SUN, { shine: 0.35, tight: 26 });
    }

    // arms. The hands go exactly where the film asks, so whatever they hold stays in them
    let phone = o.holds === handset; const others = o.holds && !phone;
    [0, 1].forEach((i) => {
      const e = i ? 1 : -1, sh = go(chest, [e * 57, 372, 0]), hx = hands[i * 2], hy = -hands[i * 2 + 1] + bob, high = hy > 372, near = high && abs(hx) < 90, hz = near ? 14 : high ? 20 : 30, away = 1 - hz / FAR, wr = [hx * away, 300 + (hy - 300) * away, hz];
      const dx = wr[0] - sh[0], dy = wr[1] - sh[1], d = min(162, hypot(dx, dy)), a = Math.atan2(dy, dx), end = [sh[0] + cos(a) * d, sh[1] + sin(a) * d, hz], b = Math.acos(clamp(d / 164)) * (high ? -e : e); // elbows always point away from the body
      const el2 = [sh[0] + cos(a + b) * 82, sh[1] + sin(a + b) * 82, near ? 26 : 4];
      const A = lerp(sh, el2, 0.55), B = lerp(sh, el2, 0.93), C = lerp(el2, end, 0.1), D = lerp(el2, end, 0.55);
      add(bend("arm" + i, [[...sh, 17], [...A, 15.5], [...B, 14.5], [...C, 14.5], [...D, 13.5], [...end, 9.5]], 12, 16), I, SKIN, skin);
      const S0 = lerp(sh, el2, -0.14), S2 = lerp(sh, el2, 0.72); add(bend("sleeve" + i, [[...S0, 13], [...lerp(sh, el2, 0.05), 23], [...lerp(sh, el2, 0.4), 23], [...S2, 26]], 18, 10, 2, 0.5), I, ...top); add(sphere, place(...lerp(sh, el2, -0.02), 23, 21, 21), ...top);
      add(bend("cuff" + i, [[...lerp(sh, el2, 0.68), 27], [...lerp(sh, el2, 0.71), 28], [...lerp(sh, el2, 0.75), 27]], 18, 4), I, ama ? GOLD : SUN, { shine: 0.2 });
      // the hand: palm, four fingers and a thumb, in line with the forearm
      const holds = i && o.holds, Yh = unit(sub(end, D)), Zh = unit(sub([0, 0, 1], Yh.map((q) => q * Yh[2]))), Xh = cross(Yh, Zh), H = new Float32Array([...Xh, 0, ...Yh, 0, ...Zh, 0, ...end, 1]), open = high && !holds && !near ? 1 : 0;
      add(sphere, mul(H, place(0, 10, 0, 11.5, 14.5, 7.5)), SKIN, skin);
      for (let f = 0; f < 4; f++) { const q = f - 1.5; add(sphere, all(H, place(q * 5.4, 19, holds ? 6 : 1), turnZ(-q * (open ? 0.17 : 0.03)), turnX(holds ? 1.0 : open ? 0.05 : 0.5), place(0, 9 - abs(q) * 1.4, 0, 3.6, 12.5 - abs(q), 3.8)), SKIN, skin); }
      add(sphere, all(H, place(-e * 9, 8, 4), turnZ(e * (open ? 0.95 : 0.55)), place(0, 9, 0, 4, 11.5, 4.4)), SKIN, skin);
      if (i && phone) { const P = all(place(end[0] + Yh[0] * 14, end[1] + Yh[1] * 14 + 8, end[2] + (near ? 2 : 12)), turnZ(near ? -0.12 : -0.05), turnY(near ? -0.7 : -0.25)); add(mesh("phone", () => box(18, 36, 4.5, 3)), P, INK, { shine: 0.6, tight: 40 }); add(mesh("screen", () => surface((u, v) => [(u - 0.5) * 27, (v - 0.5) * 52, 0], 1, 1, 0.5, 1)), mul(P, place(0, 0, 5.2)), null, { tex: woven("Akontaa"), shine: 0.3, tight: 40 }); }
    });
    scope(() => {
      if (!o.afloat) { g.fillStyle = "rgba(10,8,5,.28)"; g.beginPath(); g.ellipse(8, 0, walking ? 92 : 84, 12, 0, 0, TAU); g.fill(); } // the shadow at their feet
      if (others) scope(o.holds, hands[2], hands[3]);
      show(-215, -24, 215, 672);
      if (o.head) scope(o.head, 0, -bob);
    }, x, y, s);
    return true;
  }

  // the fridge itself never moves, so it is drawn once for each size and that picture is slid and tipped about
  const kept = new Map();
  function fridge(x, y, s, r, sy) {
    const t = g.getTransform(), k = hypot(t.a, t.b) * s * out.detail, key = Math.ceil(k * 100); let p = kept.get(key);
    if (!p) { if (kept.size > 3) kept.clear(); p = document.createElement("canvas"); p.width = max(1, Math.ceil(320 * k)); p.height = max(1, Math.ceil(434 * k)); const back = [g, W, H]; canvas(p.getContext("2d"), 320, p.width, p.height); g.translate(160, 420); model(); restore(...back); if (key > 20) kept.set(key, p); }
    scope(() => g.drawImage(p, -160, -420, 320, 434), x, y, s, r, sy); return true;
  }
  function model() {
    const m = mul(turnY(-0.36), place(0, 0, 0, 0.9, 1, 0.9)), grey = { shine: 0.8, tight: 50 };
    add(mesh("fridge", () => box(115, 196, 74, 14)), mul(m, place(0, 204, 0)), PAPER, { shine: 0.35, tight: 36 }); add(mesh("seam", () => box(116.5, 3, 75.5, 2)), mul(m, place(0, 262, 0)), "#3a3226");
    [[311, 27], [184, 46]].forEach(([yy, h]) => add(sphere, mul(m, place(-90, yy, 82, 6.5, h, 7)), "#8d8674", grey));
    add(mesh("patch", () => surface((u, v) => [(u - 0.5) * 84, (v - 0.5) * 50, 0], 1, 1, 0.84, 0.5)), mul(m, place(12, 330, 75.5)), null, { tex: woven("Akontaa") }); [-80, 80].forEach((q) => add(sphere, mul(m, place(q, 5, 40, 16, 8, 16)), INK));
    show(-160, -14, 160, 420);
  }
  const minted = () => texture("coin", 256, 256, (c) => { const old = c; old.fillStyle = SUN; old.fillRect(0, 0, 256, 256); old.lineCap = "round"; old.strokeStyle = "#b97f17"; old.lineWidth = 9; old.beginPath(); old.arc(128, 128, 98, 0, TAU); old.stroke(); old.strokeStyle = INK; old.lineWidth = 18; old.beginPath(); old.arc(134, 128, 46, PI * 0.28, PI * 1.72); old.stroke(); old.lineWidth = 13; old.beginPath(); old.moveTo(143, 57); old.lineTo(118, 199); old.stroke(); });
  function spin(x, y, r, turn) {
    const m = turnY(turn), gold = { shine: 0.9, tight: 34 };
    add(mesh("rim", () => surface((u, v) => { const a = u * TAU, p = [[88, 9], [97, 11], [100, 8], [100, 0], [100, -8], [97, -11], [88, -9]], [q, z] = curve(p, v); return [sin(a) * q, cos(a) * q, z]; }, 40, 12)), m, GOLD, gold);
    [0, PI].forEach((f) => add(mesh("side", () => { const q = surface((u, v) => { const a = u * TAU; return [sin(a) * v * 90, cos(a) * v * 90, 9]; }, 36, 2); for (let i = 0; i < q.v.length; i += 8) { q.v.set([0, 0, 1], i + 3); q.v[i + 6] = q.v[i] / 200 + 0.5; q.v[i + 7] = q.v[i + 1] / 200 + 0.5; } return q; }), mul(m, turnY(f)), null, { ...gold, tex: minted() }));
    scope(() => { show(-112, -112, 112, 112, false); }, x, y, r / 100); return true;
  }
  Object.assign(out, { person, fridge, coin: spin }); el.addEventListener("webglcontextlost", () => bring(null));
  // everyone is dressed once, out of sight and a piece at a time, so the first time they are seen costs nothing extra
  const slip = document.createElement("canvas"); slip.width = 60; slip.height = 90; const c = slip.getContext("2d");
  const dress = async (f) => { for (let done = false; !done; await wait()) { room = 2; canvas(c, 480, 60, 90); try { f(); done = true; } catch (e) { parts = []; if (e !== LATER) throw e; } } };
  for (const who of ["ama", "efua"]) { await dress(() => woven(who === "ama" ? "Akontaa" : "Efua Asante")); for (const mood of ["glad", "joy", "worried"]) await dress(() => person(who, 240, 640, 1, { mood, holds: mood === "glad" ? handset : null })); }
  await dress(() => fridge(240, 640, 1, 0)); await dress(() => spin(240, 300, 50, 0)); room = Infinity; if (gl.isContextLost()) return null;
  return out;
}
