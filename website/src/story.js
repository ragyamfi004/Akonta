// Akonta hero: one 3D world that the camera moves through as you scroll.
// Beat 0: the glass cedi.  Beat 1: phone + customer cards + cedi + landscape, balanced.  Beat 2: the profit landscape and its best price.
// Each object has one pose per beat; scroll progress blends between them. Renders only while the hero is on screen.
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { roundedRect, drawScreen, coinTexture } from "./scene.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const smooth = (t) => t * t * (3 - 2 * t);
// scroll progress 0..1 -> position between beats 0..2, holding still for a while on each beat
export function beatPos(p) {
  const hold = 0.16, seg = (1 - 3 * hold) / 2;
  if (p < hold) return 0;
  if (p < hold + seg) return smooth((p - hold) / seg);
  if (p < 2 * hold + seg) return 1;
  if (p < 2 * hold + 2 * seg) return 1 + smooth((p - 2 * hold - seg) / seg);
  return 2;
}
// pick the two keyframes around beat position b (one keyframe per beat) and how far between them we are
const pick = (b, k) => { const i = Math.max(0, Math.min(k.length - 2, Math.floor(b))); return [k[i], k[i + 1], Math.max(0, Math.min(1, b - i))]; };
const num = (b, k) => { const [x, y, t] = pick(b, k); return x + (y - x) * t; };
const vec = (b, k, out) => { const [x, y, t] = pick(b, k); return out.copy(x).lerp(y, t); };

// the profit landscape: a hill whose top is the best price
const hill = (x, z) => 2.0 * Math.exp(-(x * x / 6 + (z + 1) ** 2 / 4)) + 0.6 * Math.exp(-((x + 4) ** 2 + (z - 2) ** 2) / 3) + 0.08 * Math.sin(x * 1.7) * Math.cos(z * 1.3);
const FLOOR = -3.4;

const PEOPLE = [["Kwame M.", "GH₵600", "9 days late", "#ef6a5f"], ["Efua A.", "GH₵250", "Pays tomorrow", "#e9b730"], ["Yaw B.", "GH₵120", "Due Friday", "#3aa7c9"], ["Abena O.", "GH₵1,300", "On track", "#3fd18f"]];

function cardTexture([name, amount, status, col], font) {
  const c = document.createElement("canvas"); c.width = 600; c.height = 220; const g = c.getContext("2d");
  g.fillStyle = "rgba(22,20,32,.94)"; g.beginPath(); g.roundRect(2, 2, 596, 216, 40); g.fill();
  g.strokeStyle = "rgba(255,255,255,.16)"; g.lineWidth = 3; g.stroke();
  g.fillStyle = col; g.beginPath(); g.arc(82, 110, 44, 0, 7); g.fill();
  g.fillStyle = "#fff"; g.font = `800 34px ${font}`; g.textAlign = "center"; g.fillText(name.split(" ").map((w) => w[0]).join(""), 82, 122);
  g.textAlign = "left"; g.font = `700 38px ${font}`; g.fillText(name, 150, 96);
  g.font = `600 28px ${font}`; g.fillStyle = col; g.fillText(status, 150, 146);
  g.fillStyle = "#fff"; g.textAlign = "right"; g.font = `700 38px ${font}`; g.fillText(amount, 566, 122);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export function mountStory(canvas, { fontFamily = "Geist, Inter, sans-serif", beat, onFrame, onFail } = {}) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: devicePixelRatio < 2, alpha: true, powerPreference: "high-performance" }); }
  catch (e) { onFail && onFail(e); return () => {}; }

  const small = matchMedia("(max-width: 760px)").matches;
  const lowEnd = (navigator.deviceMemory || 8) <= 4 || (navigator.hardwareConcurrency || 8) <= 4;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // pixel budget: 1.5x at most (1x on modest machines); drops further by itself if frames run slow
  const DPR_STEPS = [Math.min(devicePixelRatio, lowEnd ? 1 : 1.5), 1, 0.8].filter((d, i, a) => i === 0 || d < a[0]);
  let dprIdx = 0; renderer.setPixelRatio(DPR_STEPS[0]);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; scene.environment = envTex; pmrem.dispose();
  scene.fog = new THREE.Fog(0x07060b, 14, 30);
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 200);
  const world = new THREE.Group(); scene.add(world); // the pointer tilts this a little

  // lights
  const key = new THREE.PointLight(0x8b5cf6, 70, 30); key.position.set(-4, 3, 5); scene.add(key);
  const sun = new THREE.DirectionalLight(0xffffff, 1.3); sun.position.set(3, 5, 3); scene.add(sun);

  // violet light bars far behind: the glass bends them
  const barMats = [];
  for (const [x, c] of [[-3, 0x7c5cff], [-0.8, 0xc4b5fd], [1.6, 0x4c2fd1], [3.6, 0x9b82ff]]) {
    const m = new THREE.MeshBasicMaterial({ color: c, transparent: true, fog: false }); barMats.push(m);
    const bar = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 16), m); bar.position.set(x, 2, -9); bar.rotation.z = 0.35; world.add(bar);
  }

  // landscape: coloured surface + faint wire grid on top
  const segX = small || lowEnd ? 70 : 110, segZ = Math.round(segX * 0.66);
  const geo = new THREE.PlaneGeometry(22, 14, segX, segZ); geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, cols = [], lo = new THREE.Color(0x0e0a1d), mid = new THREE.Color(0x5b3fd6), hi = new THREE.Color(0xe7ddff);
  for (let i = 0; i < pos.count; i++) {
    const y = hill(pos.getX(i), pos.getZ(i)); pos.setY(i, y + FLOOR);
    const t = Math.max(0, Math.min(1, y / 2.1));
    cols.push(...(t < 0.5 ? lo.clone().lerp(mid, t * 2) : mid.clone().lerp(hi, (t - 0.5) * 2)).toArray());
  }
  geo.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3)); geo.computeVertexNormals();
  world.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.2 })));
  const wg = new THREE.PlaneGeometry(22, 14, 66, 42); wg.rotateX(-Math.PI / 2);
  const wp = wg.attributes.position; for (let i = 0; i < wp.count; i++) wp.setY(i, hill(wp.getX(i), wp.getZ(i)) + FLOOR + 0.02);
  const wire = new THREE.LineSegments(new THREE.WireframeGeometry(wg), new THREE.LineBasicMaterial({ color: 0x9b82ff, transparent: true, opacity: 0.2 }));
  world.add(wire); wg.dispose();
  // the best-price light on the peak
  const peak = V(0, hill(0, -1) + FLOOR + 0.2, -1);
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffffff })); orb.position.copy(peak); world.add(orb);
  const haloMat = new THREE.MeshBasicMaterial({ color: 0xa78bfa, transparent: true, opacity: 0.25, depthWrite: false });
  const halo = new THREE.Mesh(new THREE.SphereGeometry(0.38, 20, 14), haloMat); halo.position.copy(peak); world.add(halo);
  const peakLight = new THREE.PointLight(0xc4b5fd, 25, 8); peakLight.position.copy(peak).add(V(0, 0.6, 0)); world.add(peakLight);

  // glass cedi
  // glass look without "transmission", which re-draws the whole scene a second time every frame
  const glass = new THREE.MeshStandardMaterial({ color: 0xcdbcff, roughness: 0.08, metalness: 0.35, transparent: true, opacity: 0.3, envMapIntensity: 2.4, emissive: 0x2a1670, emissiveIntensity: 0.45, depthWrite: false });
  const s = new THREE.Shape(); s.absarc(0, 0, 2, 0.75, Math.PI * 2 - 0.75, false); s.absarc(0, 0, 1.25, Math.PI * 2 - 0.75, 0.75, true);
  const cg = new THREE.ExtrudeGeometry(s, { depth: 0.7, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.1, bevelSegments: small ? 3 : 5, curveSegments: small ? 36 : 56 }); cg.center();
  const cedi = new THREE.Group(); cedi.add(new THREE.Mesh(cg, glass));
  const stroke = new THREE.Mesh(new THREE.BoxGeometry(0.26, 5, 0.5), glass); stroke.rotation.z = -0.12; stroke.position.x = 0.1; cedi.add(stroke);
  world.add(cedi);

  // phone showing the app
  const phone = new THREE.Group(), W = 2.05, H = 4.25, D = 0.22;
  const pg = new THREE.ExtrudeGeometry(roundedRect(W, H, 0.34), { depth: D, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 6, curveSegments: 24 }); pg.translate(0, 0, -D / 2);
  phone.add(new THREE.Mesh(pg, new THREE.MeshStandardMaterial({ color: 0x1a1824, metalness: 0.85, roughness: 0.25 })));
  const sg = new THREE.ShapeGeometry(roundedRect(W - 0.16, H - 0.16, 0.28), 24), uv = sg.attributes.uv, sp = sg.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, sp.getX(i) / (W - 0.16) + 0.5, sp.getY(i) / (H - 0.16) + 0.5);
  const screenTex = drawScreen(fontFamily);
  const scr = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ map: screenTex, emissive: 0xffffff, emissiveMap: screenTex, emissiveIntensity: 0.75, roughness: 0.15 }));
  scr.position.z = D / 2 + 0.065; phone.add(scr); world.add(phone);

  // customer cards flying along a violet path from the phone
  const cards = new THREE.Group(); world.add(cards);
  const curve = new THREE.CatmullRomCurve3([V(-0.2, 0.4, 0.4), V(1.6, 1.6, 0.2), V(3.4, 1.2, -0.8), V(4.2, -0.4, -1.8), V(3.0, -1.8, -2.6)]);
  const pathMats = [new THREE.MeshBasicMaterial({ color: 0xb69cff, transparent: true }), new THREE.MeshBasicMaterial({ color: 0x7c5cff, transparent: true, opacity: 0.18 })];
  cards.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 100, 0.018, 5), pathMats[0]));
  cards.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 100, 0.07, 6), pathMats[1]));
  const cardMeshes = PEOPLE.map((p, i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.88), new THREE.MeshBasicMaterial({ map: cardTexture(p, fontFamily), transparent: true, depthWrite: false }));
    m.userData = { u: 0.2 + i * 0.22, scale: 1 - i * 0.07, ry: -0.4 - i * 0.15 };
    cards.add(m); return m;
  });
  // red glow behind the late customer's card
  const gc = document.createElement("canvas"); gc.width = 256; gc.height = 128; const gx = gc.getContext("2d");
  const gr = gx.createRadialGradient(128, 64, 0, 128, 64, 128); gr.addColorStop(0, "rgba(239,106,95,1)"); gr.addColorStop(1, "rgba(239,106,95,0)");
  gx.setTransform(1, 0, 0, 0.5, 0, 32); gx.fillStyle = gr; gx.fillRect(0, 0, 256, 256);
  const lateGlow = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.8), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(gc), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  cards.add(lateGlow);

  // coins drifting through the scene
  const coinGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.07, small ? 24 : 36), ft = coinTexture();
  const edge = new THREE.MeshStandardMaterial({ color: 0xb9b2d4, metalness: 1, roughness: 0.25 }), face = new THREE.MeshStandardMaterial({ map: ft, metalness: 0.9, roughness: 0.3 });
  const coinSpots = [[-2.6, -1.6, 0.6], [2.2, -2.2, 0.8], [-2.2, 2.2, -1.2], [3.6, 2.4, -1.5], [-3.4, 0.6, -2.4], [1.0, 2.8, -3.2]].slice(0, small ? 4 : 6);
  const coinGroup = new THREE.Group(); world.add(coinGroup);
  const coins = coinSpots.map(([x, y, z], i) => { const m = new THREE.Mesh(coinGeo, [edge, face, face]); m.userData = { x, y, z, ph: i * 1.3 }; coinGroup.add(m); return m; });

  // poses per beat. Hero: 0 glass cedi, 1 all together, 2 landscape.
  // Then down the page: 3 "Why" (phone alone), 4 features (phone + cards), 5 the maths (low orbit over the landscape), 6 the last call (the cedi again).
  const P = {
    cam: [V(0.4, 0.8, 5.2), V(0.3, 1.6, 13.5), V(0, 4.2, 9.5), V(-1, 2.5, 12), V(0.3, 1.2, 12.5), V(7, 0.6, 7.5), V(0, 0.6, 7.5)],
    look: [V(0.6, 0.6, -2.6), V(0.3, -0.2, -1), V(0, -2.4, -1), V(1.5, -0.5, -1), V(0.5, 0, -1), V(0, -2.6, -1), V(0, 0.6, -2.6)],
    cedi: [V(0.6, 0.6, -2.6), V(3.0, 0.9, -1.6), V(3.4, 7.5, -2.6), V(3.4, 7.5, -2.6), V(3.6, 1.6, -4), V(-1.5, 2.4, -6), V(0.4, 0.6, -2.6)],
    cediS: [0.86, 0.62, 0.5, 0.5, 0.5, 0.6, 0.8], cediRy: [-0.45, -0.6, -0.9, -0.9, -0.6, 0.4, -0.3],
    phone: [V(-2.3, -7.5, 0.6), V(-2.3, 0.35, 0.6), V(-3.2, 7.5, 0.2), V(3.0, 0.1, 0.3), V(0.9, 0.6, 0.4), V(-3.2, 8, 0.2), V(-3.5, -8, 0.2)],
    phoneRy: [0.9, 0.28, 0.1, -0.45, 0.2, 0.1, 0.1],
    cards: [V(-1.3, -6, 0.2), V(-1.3, 0.25, 0.2), V(-1.3, 7, -0.5), V(-1.3, 7, -0.5), V(1.6, 0.45, 0.0), V(-1.3, 8, -0.5), V(-1.3, -8, -0.5)],
    cardsS: [0.3, 0.78, 0.6, 0.6, 0.62, 0.6, 0.6], cardsOn: [0, 1, 0, 0, 1, 0, 0],
    coins: [V(0, -9, 0), V(0, 0, 0), V(0, 0, 0), V(0, 0, 0), V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)],
    bars: [1, 0.35, 0.3, 0.3, 0.35, 0.2, 1], fogNear: [14, 14, 30, 20, 14, 30, 14],
  };
  const tmp = V(0, 0, 0), look = V(0, 0, 0);

  // pointer: the world leans toward it (spring toward target)
  const target = { x: 0, y: 0 }, cur = { x: 0, y: 0 };
  const onPointer = (e) => { target.x = e.clientX / innerWidth - 0.5; target.y = e.clientY / innerHeight - 0.5; if (!running) frame(0); };
  if (!matchMedia("(hover: none)").matches) addEventListener("pointermove", onPointer, { passive: true });

  let portrait = false;
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; portrait = w / h < 0.9;
    // desktop: push the scene right so the words on the left stay clear; phone: push it down below the words
    if (portrait) camera.setViewOffset(w, h, 0, -h * 0.17, w, h); else camera.setViewOffset(w, h, -w * 0.19, 0, w, h);
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(() => { resize(); frame(0); }); ro.observe(canvas);

  let t = 0, last = performance.now(), running = false, raf = 0, forceBeat = null;
  function frame(dt) {
    t += dt;
    cur.x += (target.x - cur.x) * (reduced ? 1 : 0.06); cur.y += (target.y - cur.y) * (reduced ? 1 : 0.06);
    const b = forceBeat ?? beat();
    const zoom = portrait ? 1.55 : 1, sx = portrait ? 0.5 : 1, sk = portrait ? 0.72 : 1; // phones: pull things toward the middle and shrink them

    vec(b, P.cam, camera.position); camera.position.z *= zoom; camera.position.y *= portrait ? 1.1 : 1;
    vec(b, P.look, look); camera.lookAt(look);
    world.rotation.y = cur.x * 0.12; world.rotation.x = cur.y * 0.05;

    vec(b, P.cedi, cedi.position); cedi.position.x *= sx; cedi.position.y += Math.sin(t * 0.7) * 0.08;
    const first = Math.max(0, 1 - b); // phones: the opening cedi sits smaller and lower, under the buttons
    cedi.scale.setScalar(num(b, P.cediS) * sk * (portrait ? 1 - 0.3 * first : 1)); if (portrait) cedi.position.y -= first * 0.9;
    cedi.rotation.set(0.1 + cur.y * 0.25, num(b, P.cediRy) + Math.sin(t * 0.3) * 0.15 + cur.x * 0.5, 0);

    vec(b, P.phone, phone.position); phone.position.x *= sx; phone.position.y += Math.sin(t * 0.8) * 0.05;
    phone.rotation.set(0.04 + cur.y * 0.12, num(b, P.phoneRy) + cur.x * 0.3, 0); phone.scale.setScalar(0.82 * sk);

    vec(b, P.cards, cards.position); cards.position.x *= sx; cards.scale.setScalar(num(b, P.cardsS) * sk);
    const cardsOn = Math.max(0, num(b, P.cardsOn) * 1.4 - 0.4); // only fully there on their beats
    pathMats[0].opacity = cardsOn; pathMats[1].opacity = 0.18 * cardsOn;
    cardMeshes.forEach((m, i) => {
      const u = m.userData, flow = u.u + Math.sin(t * 0.4 + i) * 0.012;
      m.position.copy(curve.getPoint(Math.min(0.98, flow))); m.position.y += Math.sin(t * 1.1 + i) * 0.04;
      m.rotation.y = u.ry; m.scale.setScalar(u.scale); m.material.opacity = Math.min(1, cardsOn * 1.5 - i * 0.08);
    });
    lateGlow.position.copy(cardMeshes[0].position).add(V(0, 0, -0.05)); lateGlow.rotation.y = cardMeshes[0].rotation.y;
    lateGlow.material.opacity = cardsOn * (0.45 + 0.3 * Math.sin(t * 3.2));

    const barO = num(b, P.bars); barMats.forEach((m) => (m.opacity = barO));
    scene.fog.near = num(b, P.fogNear);
    const pulse = 1 + Math.sin(t * 2.4) * 0.12; halo.scale.setScalar(pulse); haloMat.opacity = 0.18 + 0.1 * Math.sin(t * 2.4);
    peakLight.intensity = 20 + 10 * Math.max(0, 1 - Math.abs(b - 2));

    vec(b, P.coins, coinGroup.position);
    for (const c of coins) {
      const u = c.userData;
      c.position.set(u.x + Math.sin(t * 0.3 + u.ph) * 0.15, u.y + Math.sin(t * 0.6 + u.ph) * 0.25, u.z);
      c.rotation.set(1.1 + Math.sin(t * 0.5 + u.ph) * 0.3, t * 0.6 + u.ph, 0.3);
    }
    renderer.render(scene, camera);

    // where the best-price label should sit on screen
    if (onFrame) {
      const v = peak.clone().add(V(0, 0.6, 0)).applyMatrix4(world.matrixWorld).project(camera);
      onFrame({ beat: b, label: { x: (v.x + 1) / 2, y: (1 - v.y) / 2 } });
    }
  }
  // When nobody scrolls or moves the mouse for 1.5 s, only the gentle drift is left, so draw every other frame.
  // If frames still come slowly, lower the pixel budget one step (at most twice).
  let lastInput = performance.now(), skip = false, slow = 0, seen = 0;
  const poke = () => (lastInput = performance.now());
  addEventListener("scroll", poke, { passive: true }); addEventListener("pointermove", poke, { passive: true });
  function loop(now) {
    if (running) raf = requestAnimationFrame(loop);
    const gap = now - last, idle = now - lastInput > 1500;
    if (idle && (skip = !skip)) return;
    if (!idle) { seen++; if (gap > 24) slow++; }
    if (seen >= 30) {
      if (slow > 12 && dprIdx < DPR_STEPS.length - 1) { renderer.setPixelRatio(DPR_STEPS[++dprIdx]); resize(); }
      seen = slow = 0;
    }
    frame(Math.min(gap / 1000, 0.05)); last = now;
  }
  function setRunning(on) {
    on = on && !reduced && !document.hidden; if (on === running) return; running = on;
    if (on) { last = performance.now(); raf = requestAnimationFrame(loop); } else cancelAnimationFrame(raf);
  }
  let visible = true;
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; setRunning(visible); }); io.observe(canvas);
  const onVis = () => setRunning(visible); document.addEventListener("visibilitychange", onVis);
  const onScroll = () => { if (!running && visible) frame(0); }; addEventListener("scroll", onScroll, { passive: true }); // reduced motion: still follows scroll, no drift

  // Warm-up before the first scroll: the browser prepares every shader and picture only when it first draws them,
  // which made the first seconds of scrolling stutter. Draw every pose once now, with nothing hidden, so it's all ready.
  resize();
  const culled = [];
  scene.traverse((o) => {
    if (o.frustumCulled) { culled.push(o); o.frustumCulled = false; }
    const m = o.material; (Array.isArray(m) ? m : m ? [m] : []).forEach((x) => { for (const k of ["map", "emissiveMap"]) if (x[k]) renderer.initTexture(x[k]); });
  });
  renderer.compile(scene, camera);
  for (let i = 0; i <= 6; i += 0.5) { forceBeat = i; frame(0); }
  forceBeat = null; culled.forEach((o) => (o.frustumCulled = true));
  frame(0); setRunning(true);
  return { render: () => frame(0), dispose() {
    setRunning(false); io.disconnect(); ro.disconnect();
    removeEventListener("pointermove", onPointer); removeEventListener("scroll", onScroll); removeEventListener("scroll", poke); removeEventListener("pointermove", poke); document.removeEventListener("visibilitychange", onVis);
    scene.traverse((o) => { o.geometry && o.geometry.dispose(); const m = o.material; (Array.isArray(m) ? m : m ? [m] : []).forEach((x) => { x.map && x.map.dispose(); x.dispose(); }); });
    envTex.dispose(); renderer.dispose();
  } };
}
