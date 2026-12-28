// Akontaa hero: one 3D world that the camera moves through as you scroll.
// Beat 0: the gold cedi.  Beat 1: the phone, large, with the cedi behind it.
// Drawn straight on the graphics chip. A general 3D library did this until 27 Dec: it was 600 KB and froze a slow phone for two seconds.
// Each object has one pose per beat; scroll progress blends between them. Draws only while the hero is on screen.
import { mul, place, turnX, turnY, turnZ, all, sub, cross, unit, program, context } from "./shapes.js";
import { bentC, block, slab, disc, sheet, coinFace } from "./scene.js";
import { drawCloth } from "../../app/js/cloth.js";

const mix = (a, b, t) => a + (b - a) * t;
const VERTEX = `#version 300 es
layout(location=0) in vec3 p;layout(location=1) in vec3 n;layout(location=2) in vec2 t;uniform mat4 m,cam;uniform float kind,time;out vec3 P,N;out vec2 T;
void main(){vec3 q=p,o=n;if(kind>1.5&&kind<2.5){ // the cloth: long soft waves running down it, a little stronger toward the free edge
float a=p.x*1.5+p.y*.18+time*.55,b=p.x*.7-time*.4+p.y*.35,d=.45+(4.5-p.y)/9.;q.z=(sin(a)*.2+sin(b)*.24)*d;
o=vec3(-(cos(a)*.3+cos(b)*.168)*d,-(cos(a)*.036+cos(b)*.084)*d+(sin(a)*.2+sin(b)*.24)/9.,1.);}
vec4 w=m*vec4(q,1.);P=w.xyz;N=mat3(m)*o;T=t;gl_Position=cam*w;}`;
// what the gold reflects: a dim room with a pale ceiling and a few soft lamps, worked out instead of downloaded
const FRAGMENT = `#version 300 es
precision highp float;in vec3 P,N;in vec2 T;uniform vec3 eye;uniform vec3 col;uniform float kind;uniform sampler2D tex;out vec4 o;
float lamp(vec3 r,vec3 d,float k){return pow(max(dot(r,d),0.),k);}
vec3 room(vec3 r){vec3 c=mix(vec3(.17,.15,.13),vec3(.58,.56,.53),smoothstep(-.45,1.,r.y));c+=vec3(3.4,3.2,2.9)*lamp(r,vec3(.62,.16,.77),34.);c+=vec3(4.6,4.4,4.)*lamp(r,vec3(-.35,.92,-.15),14.);c+=vec3(3.6)*lamp(r,vec3(.80,.56,-.2),16.);c+=vec3(1.3,1.2,1.05)*lamp(r,vec3(-.6,0.,-.8),7.);c+=vec3(1.)*lamp(r,vec3(.9,-.3,.3),10.);return c;}
void main(){vec3 n=normalize(N),v=normalize(eye-P);if(kind>2.5){o=texture(tex,T);return;}
if(kind>1.5){vec3 c=texture(tex,T).rgb;c*=c;float d=max(dot(n,vec3(.457,.762,.457)),0.);c=c*(.56+.5*d)+.028;o=vec4(sqrt(c),1.);return;}
vec3 f=col;if(kind>.5){f=texture(tex,T).rgb;f*=f;}float e=1.-max(dot(n,v),0.);e*=e*e*e;f=mix(f,vec3(1.),e*.45);
vec3 k=vec3(-4.,3.,5.)-P;float q=dot(k,k);k=normalize(k);vec3 h=normalize(k+v);float s=pow(max(dot(n,h),0.),42.);
vec3 c=f*(room(reflect(-v,n))*1.12+vec3(1.,.5,.12)*(26.*s*max(dot(n,k),0.)/q*2.1)+vec3(.9)*lamp(reflect(-v,n),vec3(.457,.762,.457),30.));
c*=1.12;float b=max(c.r,max(c.g,c.b));c=mix(c,vec3(b,b*.96,b*.86),smoothstep(.9,3.6,b)*.75);c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);o=vec4(sqrt(c),1.);}`;

export async function mountStory(canvas, { screen, beat }) {
  const gl = context(canvas); if (!gl) return false;
  const small = matchMedia("(max-width: 760px)").matches, reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const lowEnd = (navigator.deviceMemory || 8) <= 4 || (navigator.hardwareConcurrency || 8) <= 4;
  // pixel budget: 1.5x at most (1x on modest machines); drops further by itself if frames run slow
  const SIZES = [Math.min(devicePixelRatio, lowEnd ? 1 : 1.5), 1, 0.8].filter((d, i, a) => i === 0 || d < a[0]); let size = 0;
  const prog = await program(gl, VERTEX, FRAGMENT); gl.useProgram(prog);
  const U = {}; ["m", "cam", "kind", "time", "eye", "col", "tex"].forEach((n) => { U[n] = gl.getUniformLocation(prog, n); }); gl.enable(gl.DEPTH_TEST);
  const upload = ({ v, i }) => { const a = gl.createVertexArray(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); [3, 3, 2].forEach((n, k) => { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, n, gl.FLOAT, false, 32, k * 12); }); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, i, gl.STATIC_DRAW); return { a, n: i.length }; };
  const fine = gl.getExtension("EXT_texture_filter_anisotropic");
  const load = (t, picture) => { gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); if (fine) gl.texParameterf(gl.TEXTURE_2D, fine.TEXTURE_MAX_ANISOTROPY_EXT, 4); };
  const linear = (hex) => [16, 8, 0].map((b) => (((hex >> b) & 255) / 255) ** 2.2), GOLD = linear(0xe3a92b), CASE = linear(0x1d1912);

  const ring = upload(bentC(0.75, small ? 44 : 72)), bar = upload(block(0.3, 5, 0.94)), body = upload(slab(2.05, 4.25, 0.34, 0.22, 0.055)), glass = upload(slab(1.89, 4.09, 0.28, 0)), coin = upload(disc(0.36, 0.07, small ? 24 : 36)), hanging = upload(sheet(10.5, 9, small ? 28 : 48, small ? 16 : 26));
  const face = gl.createTexture(), picture = gl.createTexture(), woven = gl.createTexture(); load(face, coinFace());
  // the phone comes later on the page, so nothing waits for its picture
  let shown = false; screen.decode().then(() => { load(picture, screen); shown = true; if (!running) frame(0); }).catch(() => {});

  // the shop's own cloth, hanging behind the gold. Typing a name weaves a new one over it, row by row
  const CW = 70, CH = 60, PX = small ? 8 : 12, loom = document.createElement("canvas"), thread = loom.getContext("2d"); loom.width = CW * PX; loom.height = CH * PX; let weaving = null;
  function weave(name, now = false) { weaving = { name, row: 0 }; if (now || reduced) { drawCloth(thread, name, { cols: CW, rows: CH, s: PX }); load(woven, loom); weaving = null; } }
  function weaveOn(dt) {
    if (!weaving) return; const to = Math.min(CH, weaving.row + Math.max(1, Math.round(dt * 75)));
    drawCloth(thread, weaving.name, { cols: CW, rows: CH, from: weaving.row, to, s: PX });
    if (to < CH) { thread.fillStyle = "#f3ead7"; thread.fillRect(0, to * PX, CW * PX, PX / 2); } // the thread being laid
    load(woven, loom); weaving.row = to; if (to >= CH) weaving = null;
  }

  const coins = [[-2.6, -1.6, 0.6], [2.2, -2.2, 0.8], [-2.2, 2.2, -1.2], [3.6, 2.4, -1.5], [-3.4, 0.6, -2.4], [1.0, 2.8, -3.2]].slice(0, small ? 4 : 6);
  // poses per beat: 0 the gold cedi on the cloth, 1 the phone and the cedi together
  const POSE = { cam: [[0.4, 0.8, 5.2], [0.3, 1.6, 13.5]], look: [[0.6, 0.6, -2.6], [0.3, -0.2, -1]], cedi: [[0.6, 0.6, -2.6], [3.2, 0.5, -2]], turn: [-0.45, -0.6], phone: [[-0.4, -9, 0.6], [-0.5, 0.05, 0.6]], phoneTurn: [0.9, 0.3], coins: [[0, -9, 0], [0, 0, 0]], cloth: [[2.1, 0.6, -5.2], [2.6, 0.6, -5.6]] };
  const pose = (k, b) => POSE[k][0].map((v, i) => mix(v, POSE[k][1][i], b));

  // pointer: the world leans toward it
  const target = { x: 0, y: 0 }, cur = { x: 0, y: 0 };
  if (!matchMedia("(hover: none)").matches) addEventListener("pointermove", (e) => { target.x = e.clientX / innerWidth - 0.5; target.y = e.clientY / innerHeight - 0.5; poke(); if (!running) frame(0); }, { passive: true });

  // the cloth starts where the words end, with a clean cut edge: from the left on wide screens, from below on phones
  let portrait = false, cut = [0, 0, 1, 1];
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight, d = SIZES[size]; if (!w || !h) return; canvas.width = Math.floor(w * d); canvas.height = Math.floor(h * d); portrait = w / h <= 1.15 || innerWidth <= 860; // the same rule as the words in index.html
    const words = canvas.closest(".pin").querySelector(".shop"), c = canvas.getBoundingClientRect(), z = (words?.parentElement.querySelector("small") || words)?.getBoundingClientRect();
    const x = words && !portrait ? Math.round((words.getBoundingClientRect().right - c.left + 30) * d) : 0; cut = [x, 0, canvas.width - x, z && portrait ? Math.max(0, Math.round((c.bottom - z.bottom - 14) * d)) : canvas.height];
  }
  const view = (eye, at) => { const z = unit(sub(eye, at)), x = unit(cross([0, 1, 0], z)), y = cross(z, x), d = (a) => -(a[0] * eye[0] + a[1] * eye[1] + a[2] * eye[2]); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, d(x), d(y), d(z), 1]); };
  // wide screens: the scene is pushed right so the words stay clear. Phones: down, below the words
  const lens = () => { const f = 1 / Math.tan((16 * Math.PI) / 180), near = 1, far = 60; return new Float32Array([f * canvas.height / canvas.width, 0, 0, 0, 0, f, 0, 0, portrait ? 0 : -0.38, portrait ? 0.34 : 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0]); };
  const draw = ({ a, n }, m, kind, color, t) => { gl.uniformMatrix4fv(U.m, false, m); gl.uniform1f(U.kind, kind); if (color) gl.uniform3fv(U.col, color); if (t) gl.bindTexture(gl.TEXTURE_2D, t); gl.bindVertexArray(a); gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_SHORT, 0); };

  let t = 0, last = 0, running = false, raf = 0;
  function frame(dt) {
    t += dt; cur.x += (target.x - cur.x) * (reduced ? 1 : 0.06); cur.y += (target.y - cur.y) * (reduced ? 1 : 0.06); weaveOn(dt);
    const b = beat(), sx = portrait ? 0.5 : 1, first = 1 - b, eye = pose("cam", b), world = mul(turnX(cur.y * 0.05), turnY(cur.x * 0.12)); if (portrait) { eye[2] *= 1.55; eye[1] *= 1.1; } // phones: pull things toward the middle and shrink them
    gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(U.cam, false, mul(lens(), view(eye, pose("look", b)))); gl.uniform3fv(U.eye, eye); gl.uniform1f(U.time, t);
    const [cx, cy, cz] = pose("cedi", b), cedi = all(world, place(cx * sx, cy + Math.sin(t * 0.7) * 0.08 - (portrait ? first * 0.9 : 0), cz), turnX(0.1 + cur.y * 0.25), turnY(mix(...POSE.turn, b) + Math.sin(t * 0.3) * 0.15 + cur.x * 0.5), place(0, 0, 0, portrait ? 0.576 * (1 - 0.3 * first) : 0.8));
    // nearest first and the cloth last, so nothing is painted that something else will cover
    if (b > 0.02) {
      const [px, py, pz] = pose("phone", b), phone = all(world, place(px * sx, py + Math.sin(t * 0.8) * 0.05, pz), turnX(0.04 + cur.y * 0.12), turnY(mix(...POSE.phoneTurn, b) + cur.x * 0.3), place(0, 0, 0, portrait ? 1.12 : 1.18));
      draw(body, phone, 0, CASE); if (shown) draw(glass, mul(phone, place(0, 0, 0.175)), 3, null, picture);
      const cg = pose("coins", b); coins.forEach(([x, y, z], i) => { const h = i * 1.3; draw(coin, all(world, place(cg[0] + x + Math.sin(t * 0.3 + h) * 0.15, cg[1] + y + Math.sin(t * 0.6 + h) * 0.25, cg[2] + z), turnY(t * 0.6 + h), turnX(-0.35 + Math.sin(t * 0.5 + h) * 0.3), turnZ(0.3)), 1, null, face); });
    }
    draw(ring, cedi, 0, GOLD); draw(bar, all(cedi, place(0.1, 0, 0), turnZ(-0.12)), 0, GOLD);
    const [hx, hy, hz] = pose("cloth", b); gl.enable(gl.SCISSOR_TEST); gl.scissor(...cut); draw(hanging, mul(world, place(hx * sx, hy, hz)), 2, null, woven); gl.disable(gl.SCISSOR_TEST);
  }
  // While the reader scrolls it draws every frame. Left alone, only the gentle drift is left, at 30 pictures a second.
  // If frames still come slowly, the pixel budget goes down one step (at most twice).
  let input = 0, slow = 0, seen = 0, visible = true;
  const poke = () => { input = performance.now(); };
  function loop(now) {
    if (!running) return; raf = requestAnimationFrame(loop); const gap = now - last, busy = now - input < 900 || weaving;
    if (!busy && gap < 30) return; last = now;
    seen++; if (gap > (busy ? 24 : 48)) slow++; if (seen >= 30) { if (slow > 12 && size < SIZES.length - 1) { size++; resize(); } seen = slow = 0; }
    frame(Math.min(gap / 1000, 0.05));
  }
  const setRunning = () => { const on = visible && !reduced && !document.hidden; if (on === running) return; running = on; if (on) { last = performance.now(); raf = requestAnimationFrame(loop); } else cancelAnimationFrame(raf); };

  weave(document.documentElement.dataset.shop || "Akontaa", true); resize(); frame(0);
  addEventListener("shopname", (e) => { weave(e.detail); if (!running) frame(0); });
  addEventListener("scroll", () => { poke(); if (!running && visible) frame(0); }, { passive: true });
  new ResizeObserver(() => { resize(); frame(0); }).observe(canvas); document.addEventListener("visibilitychange", setRunning);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; setRunning(); }).observe(canvas); setRunning();
  canvas.addEventListener("webglcontextlost", () => { visible = false; setRunning(); document.documentElement.classList.remove("live"); }); // the still picture comes back
  return true;
}
