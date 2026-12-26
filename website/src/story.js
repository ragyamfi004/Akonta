// Akonta hero: one 3D world that the camera moves through as you scroll.
// Beat 0: the gold cedi.  Beat 1: the phone, large, with the cedi behind it. (The profit landscape was taken out: it made phones lag.)
// Each object has one pose per beat; scroll progress blends between them. Renders only while the hero is on screen.
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { roundedRect, coinTexture } from "./scene.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const smooth = (t) => t * t * (3 - 2 * t);
// scroll progress 0..1 -> position between beats 0..1, holding still for a while on each beat
export function beatPos(p) {
  const hold = 0.25;
  if (p < hold) return 0;
  if (p < 1 - hold) return smooth((p - hold) / (1 - 2 * hold));
  return 1;
}
// pick the two keyframes around beat position b (one keyframe per beat) and how far between them we are
const pick = (b, k) => { const i = Math.max(0, Math.min(k.length - 2, Math.floor(b))); return [k[i], k[i + 1], Math.max(0, Math.min(1, b - i))]; };
const num = (b, k) => { const [x, y, t] = pick(b, k); return x + (y - x) * t; };
const vec = (b, k, out) => { const [x, y, t] = pick(b, k); return out.copy(x).lerp(y, t); };

export function mountStory(canvas, { screen, beat, onFrame, onFail } = {}) {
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
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 200);
  const world = new THREE.Group(); scene.add(world); // the pointer tilts this a little

  // lights
  const key = new THREE.PointLight(0xe3a92b, 26, 30); key.position.set(-4, 3, 5); scene.add(key);
  const sun = new THREE.DirectionalLight(0xffffff, 0.9); sun.position.set(3, 5, 3); scene.add(sun);

  // the cedi, in solid gold
  const gold = new THREE.MeshStandardMaterial({ color: 0xe3a92b, roughness: 0.3, metalness: 1, envMapIntensity: 1.5 });
  const s = new THREE.Shape(); s.absarc(0, 0, 2, 0.75, Math.PI * 2 - 0.75, false); s.absarc(0, 0, 1.25, Math.PI * 2 - 0.75, 0.75, true);
  const cg = new THREE.ExtrudeGeometry(s, { depth: 0.7, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.1, bevelSegments: small ? 3 : 5, curveSegments: small ? 36 : 56 }); cg.center();
  const cedi = new THREE.Group(); cedi.add(new THREE.Mesh(cg, gold));
  const stroke = new THREE.Mesh(new THREE.BoxGeometry(0.3, 5, 0.94), gold); stroke.rotation.z = -0.12; stroke.position.x = 0.1; cedi.add(stroke);
  world.add(cedi);

  // phone showing a real picture of the app
  const phone = new THREE.Group(), W = 2.05, H = 4.25, D = 0.22;
  const pg = new THREE.ExtrudeGeometry(roundedRect(W, H, 0.34), { depth: D, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 6, curveSegments: 24 }); pg.translate(0, 0, -D / 2);
  phone.add(new THREE.Mesh(pg, new THREE.MeshStandardMaterial({ color: 0x1d1912, metalness: 0.85, roughness: 0.25 })));
  const sg = new THREE.ShapeGeometry(roundedRect(W - 0.16, H - 0.16, 0.28), 24), uv = sg.attributes.uv, sp = sg.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, sp.getX(i) / (W - 0.16) + 0.5, sp.getY(i) / (H - 0.16) + 0.5);
  const screenTex = new THREE.Texture(screen); screenTex.colorSpace = THREE.SRGBColorSpace; screenTex.anisotropy = 4; screenTex.needsUpdate = true;
  const scr = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false }));
  scr.position.z = D / 2 + 0.065; phone.add(scr); world.add(phone);

  // coins drifting through the scene
  const coinGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.07, small ? 24 : 36), ft = coinTexture();
  const edge = new THREE.MeshStandardMaterial({ color: 0xc9a24a, metalness: 1, roughness: 0.25 }), face = new THREE.MeshStandardMaterial({ map: ft, metalness: 0.9, roughness: 0.3 });
  const coinSpots = [[-2.6, -1.6, 0.6], [2.2, -2.2, 0.8], [-2.2, 2.2, -1.2], [3.6, 2.4, -1.5], [-3.4, 0.6, -2.4], [1.0, 2.8, -3.2]].slice(0, small ? 4 : 6);
  const coinGroup = new THREE.Group(); world.add(coinGroup);
  const coins = coinSpots.map(([x, y, z], i) => { const m = new THREE.Mesh(coinGeo, [edge, face, face]); m.userData = { x, y, z, ph: i * 1.3 }; coinGroup.add(m); return m; });

  // poses per beat: 0 the gold cedi, 1 the phone and the cedi together
  const P = {
    cam: [V(0.4, 0.8, 5.2), V(0.3, 1.6, 13.5)], look: [V(0.6, 0.6, -2.6), V(0.3, -0.2, -1)],
    cedi: [V(0.6, 0.6, -2.6), V(3.2, 0.5, -2)], cediS: [0.8, 0.8], cediRy: [-0.45, -0.6],
    phone: [V(-0.4, -9, 0.6), V(-0.5, 0.05, 0.6)], phoneRy: [0.9, 0.3],
    coins: [V(0, -9, 0), V(0, 0, 0)],
  };
  const look = V(0, 0, 0);

  // pointer: the world leans toward it (spring toward target)
  const target = { x: 0, y: 0 }, cur = { x: 0, y: 0 };
  const onPointer = (e) => { target.x = e.clientX / innerWidth - 0.5; target.y = e.clientY / innerHeight - 0.5; if (!running) frame(0); };
  if (!matchMedia("(hover: none)").matches) addEventListener("pointermove", onPointer, { passive: true });

  let portrait = false;
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; portrait = w / h <= 1.15 || innerWidth <= 860; // the same rule as the words in index.html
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
    phone.rotation.set(0.04 + cur.y * 0.12, num(b, P.phoneRy) + cur.x * 0.3, 0); phone.scale.setScalar(portrait ? 1.12 : 1.18);

    vec(b, P.coins, coinGroup.position);
    for (const c of coins) {
      const u = c.userData;
      c.position.set(u.x + Math.sin(t * 0.3 + u.ph) * 0.15, u.y + Math.sin(t * 0.6 + u.ph) * 0.25, u.z);
      c.rotation.set(1.1 + Math.sin(t * 0.5 + u.ph) * 0.3, t * 0.6 + u.ph, 0.3);
    }
    renderer.render(scene, camera);

    if (onFrame) onFrame({ beat: b });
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
    const m = o.material; (Array.isArray(m) ? m : m ? [m] : []).forEach((x) => { if (x.map) renderer.initTexture(x.map); });
  });
  renderer.compile(scene, camera);
  for (let i = 0; i <= 1; i += 0.5) { forceBeat = i; frame(0); }
  forceBeat = null; culled.forEach((o) => (o.frustumCulled = true));
  frame(0); setRunning(true);
  return { render: () => frame(0), dispose() {
    setRunning(false); io.disconnect(); ro.disconnect();
    removeEventListener("pointermove", onPointer); removeEventListener("scroll", onScroll); removeEventListener("scroll", poke); removeEventListener("pointermove", poke); document.removeEventListener("visibilitychange", onVis);
    scene.traverse((o) => { o.geometry && o.geometry.dispose(); const m = o.material; (Array.isArray(m) ? m : m ? [m] : []).forEach((x) => { x.map && x.map.dispose(); x.dispose(); }); });
    envTex.dispose(); renderer.dispose();
  } };
}
