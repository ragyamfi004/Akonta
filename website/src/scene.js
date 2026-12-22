// Hero 3D: a glass-and-graphite phone showing Akonta, with cedi coins drifting back to it.
// Renders only while visible, follows the pointer gently, and respects reduced motion.
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

export function roundedRect(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

// The phone's screen is drawn with the 2D canvas: the app's real home screen layout.
export function drawScreen(fontFamily) {
  const W = 620, H = 1300, c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d");
  const F = (w, s) => `${w} ${s}px ${fontFamily}`;
  const rr = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  g.fillStyle = "#0b0e0c"; g.fillRect(0, 0, W, H);
  g.fillStyle = "#eef1ec"; g.font = F(600, 26); g.fillText("9:41", 48, 66);
  g.fillStyle = "#3fd18f"; g.fillText("● Offline", W - 170, 66);
  g.fillStyle = "#eef1ec"; g.font = F(800, 44); g.fillText("Good evening, Ama", 40, 150);
  rr(40, 185, W - 80, 74, 22); g.fillStyle = "#121714"; g.fill(); g.strokeStyle = "#232a26"; g.lineWidth = 2; g.stroke();
  g.fillStyle = "#7f8a83"; g.font = F(500, 26); g.fillText("Search or add a sale", 92, 232);
  // hero card with green, gold and blue light
  rr(40, 290, W - 80, 420, 44); g.save(); g.clip();
  g.fillStyle = "#0f3a28"; g.fillRect(40, 290, W - 80, 420);
  let rad = g.createRadialGradient(W - 60, 300, 0, W - 60, 300, 330); rad.addColorStop(0, "rgba(233,183,48,.9)"); rad.addColorStop(1, "rgba(233,183,48,0)");
  g.fillStyle = rad; g.fillRect(40, 290, W - 80, 420);
  rad = g.createRadialGradient(60, 720, 0, 60, 720, 320); rad.addColorStop(0, "rgba(31,158,192,.9)"); rad.addColorStop(1, "rgba(31,158,192,0)");
  g.fillStyle = rad; g.fillRect(40, 290, W - 80, 420);
  g.restore();
  g.fillStyle = "rgba(255,255,255,.85)"; g.font = F(500, 26); g.fillText("People owe you", 76, 350);
  g.fillStyle = "#fff"; g.font = F(800, 96); g.fillText("4,860", 168, 450);
  g.font = F(700, 38); g.fillStyle = "rgba(255,255,255,.7)"; g.fillText("GH₵", 76, 448);
  g.font = F(500, 24); g.fillStyle = "rgba(255,255,255,.85)"; g.fillText("↓ GH₵1,240 came in this week", 76, 494);
  g.beginPath(); [26, 22, 25, 16, 19, 10, 13, 5, 8].forEach((v, i) => { const x = 76 + i * 58, y = 520 + v * 2.2; i ? g.lineTo(x, y) : g.moveTo(x, y); });
  g.strokeStyle = "#3fd18f"; g.lineWidth = 4; g.stroke();
  [["Late", "980", "#ff8a7d"], ["This week", "1,350", "#fff"], ["Customers", "12", "#fff"]].forEach(([k, v, col], i) => {
    const x = 76 + i * 160; rr(x, 590, 144, 92, 22); g.fillStyle = "rgba(255,255,255,.16)"; g.fill();
    g.fillStyle = "rgba(255,255,255,.85)"; g.font = F(500, 20); g.fillText(k, x + 18, 626);
    g.fillStyle = col; g.font = F(700, 30); g.fillText(v, x + 18, 664);
  });
  g.fillStyle = "#eef1ec"; g.font = F(800, 32); g.fillText("Chase today", 40, 780);
  g.fillStyle = "#3fd18f"; g.font = F(600, 22); g.fillText("See all", W - 120, 780);
  [["KM", "#ef6a5f", "#8a1d16", "9d late", "Kwame M.", "GH₵ 600"], ["EA", "#f2c94c", "#a8780c", "Tmrw", "Efua A.", "GH₵ 250"], ["YB", "#3aa7c9", "#1f4f6b", "Fri", "Yaw B.", "GH₵ 120"]].forEach(([ini, a, b, tag, nm, amt], i) => {
    const x = 40 + i * 186; const lg = g.createLinearGradient(x, 810, x + 170, 980); lg.addColorStop(0, a); lg.addColorStop(1, b);
    rr(x, 810, 170, 170, 34); g.fillStyle = lg; g.fill();
    g.fillStyle = "#fff"; g.font = F(800, 40); g.fillText(ini, x + 20, 958);
    g.fillStyle = "rgba(0,0,0,.4)"; rr(x + 170 - 104, 826, 90, 34, 17); g.fill(); g.fillStyle = "#fff"; g.font = F(600, 18); g.fillText(tag, x + 170 - 92, 849);
    g.fillStyle = "#eef1ec"; g.font = F(600, 24); g.fillText(nm, x + 2, 1020);
    g.fillStyle = "#7f8a83"; g.font = F(500, 21); g.fillText(amt, x + 2, 1052);
  });
  rr(30, 1150, W - 60, 110, 40); g.fillStyle = "#151b17"; g.fill();
  rr(W / 2 - 44, 1161, 88, 88, 28); g.fillStyle = "#3fd18f"; g.fill();
  g.fillStyle = "#08130d"; g.fillRect(W / 2 - 3, 1185, 6, 40); g.fillRect(W / 2 - 20, 1202, 40, 6);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return tex;
}

export function coinTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const g = c.getContext("2d");
  const rg = g.createRadialGradient(110, 100, 10, 128, 128, 128); rg.addColorStop(0, "#f4f1ff"); rg.addColorStop(1, "#9a93b0");
  g.fillStyle = rg; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = "rgba(60,50,90,.35)"; g.lineWidth = 6; g.beginPath(); g.arc(128, 128, 108, 0, Math.PI * 2); g.stroke();
  g.fillStyle = "rgba(55,45,85,.55)"; g.font = "800 130px system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("₵", 128, 136);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function mountHero(canvas, { fontFamily = "Geist, Inter, sans-serif", onFail } = {}) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  } catch (e) { onFail && onFail(e); return () => {}; }

  const small = matchMedia("(max-width: 760px)").matches;
  const lowEnd = (navigator.deviceMemory || 8) <= 4 || (navigator.hardwareConcurrency || 8) <= 4;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const maxDpr = lowEnd || small ? 1.5 : 2;
  renderer.setPixelRatio(Math.min(devicePixelRatio, maxDpr));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  camera.position.set(0, 0.15, 9.2);

  // purple key light from the left, cool rim from behind, soft fill
  const key = new THREE.PointLight(0x8b5cf6, 40, 20); key.position.set(-3.5, 2.5, 3); scene.add(key);
  const rim = new THREE.DirectionalLight(0xc4b5fd, 2.2); rim.position.set(3, 3, -4); scene.add(rim);
  scene.add(new THREE.AmbientLight(0xffffff, 0.12));

  const rig = new THREE.Group(); scene.add(rig);

  // phone body
  const W = 2.05, H = 4.25, D = 0.22;
  const bodyGeo = new THREE.ExtrudeGeometry(roundedRect(W, H, 0.34), { depth: D, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 6, curveSegments: 24 });
  bodyGeo.translate(0, 0, -D / 2);
  const body = new THREE.Mesh(bodyGeo, new THREE.MeshPhysicalMaterial({ color: 0x1a1824, metalness: 0.85, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.08 }));
  rig.add(body);
  // screen glass
  const screenGeo = new THREE.ShapeGeometry(roundedRect(W - 0.16, H - 0.16, 0.28), 24);
  const uv = screenGeo.attributes.uv, pos = screenGeo.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / (W - 0.16) + 0.5, pos.getY(i) / (H - 0.16) + 0.5);
  const screenTex = drawScreen(fontFamily);
  const screen = new THREE.Mesh(screenGeo, new THREE.MeshPhysicalMaterial({ map: screenTex, emissive: 0xffffff, emissiveMap: screenTex, emissiveIntensity: 0.75, roughness: 0.15, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02 }));
  screen.position.z = D / 2 + 0.065;
  rig.add(screen);

  // cedi coins drifting in an orbit around the phone: money coming back
  const coinGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.07, small ? 32 : 56);
  const faceTex = coinTexture();
  const edgeMat = new THREE.MeshStandardMaterial({ color: 0xb9b2d4, metalness: 1, roughness: 0.25 });
  const faceMat = new THREE.MeshStandardMaterial({ map: faceTex, metalness: 0.9, roughness: 0.3 });
  const coins = [];
  const count = small ? 5 : 8;
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(coinGeo, [edgeMat, faceMat, faceMat]);
    const a = (i / count) * Math.PI * 2;
    m.userData = { a, r: 1.75 + (i % 3) * 0.3, y: -1.6 + (i * 0.47) % 3.4, speed: 0.12 + (i % 4) * 0.03, spin: 0.6 + (i % 3) * 0.3 };
    m.scale.setScalar(0.75 + (i % 3) * 0.18);
    rig.add(m); coins.push(m);
  }

  // soft contact shadow under the phone
  const sh = document.createElement("canvas"); sh.width = sh.height = 128;
  const sg = sh.getContext("2d"); const grd = sg.createRadialGradient(64, 64, 0, 64, 64, 64); grd.addColorStop(0, "rgba(0,0,0,.55)"); grd.addColorStop(1, "rgba(0,0,0,0)"); sg.fillStyle = grd; sg.fillRect(0, 0, 128, 128);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.4), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sh), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = -2.75; scene.add(shadow);

  // pointer and scroll drive a gentle tilt (spring toward the target)
  const target = { x: 0, y: 0 }, cur = { x: 0, y: 0 };
  const onPointer = (e) => { target.x = (e.clientX / innerWidth - 0.5); target.y = (e.clientY / innerHeight - 0.5); if (reduced) frame(0); };
  addEventListener("pointermove", onPointer, { passive: true });

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.position.z = w / h < 0.9 ? 11.5 : 9.8;
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(() => { resize(); frame(0); }); ro.observe(canvas);

  let t = 0, last = performance.now(), running = false, raf = 0;
  function frame(dt) {
    t += dt;
    cur.x += (target.x - cur.x) * 0.06; cur.y += (target.y - cur.y) * 0.06;
    const scrollTilt = Math.min(scrollY / innerHeight, 1);
    rig.rotation.y = -0.38 + cur.x * 0.5 + Math.sin(t * 0.35) * 0.06 + scrollTilt * 0.5;
    rig.rotation.x = 0.06 + cur.y * 0.25 - scrollTilt * 0.15;
    rig.position.y = Math.sin(t * 0.8) * 0.06 + scrollTilt * 0.6;
    for (const c of coins) {
      const u = c.userData, a = u.a + t * u.speed;
      c.position.set(Math.cos(a) * u.r, u.y + Math.sin(t * 0.6 + u.a) * 0.18, Math.sin(a) * u.r * 0.55);
      c.rotation.set(Math.PI / 2 + Math.sin(t + u.a) * 0.4, t * u.spin, 0.3);
    }
    renderer.render(scene, camera);
  }
  function loop(now) {
    const dt = Math.min((now - last) / 1000, 0.05); last = now;
    frame(dt);
    if (running) raf = requestAnimationFrame(loop);
  }
  function setRunning(on) {
    on = on && !reduced && !document.hidden;
    if (on === running) return;
    running = on;
    if (on) { last = performance.now(); raf = requestAnimationFrame(loop); } else cancelAnimationFrame(raf);
  }
  let visible = true;
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; setRunning(visible); });
  io.observe(canvas);
  const onVis = () => setRunning(visible);
  document.addEventListener("visibilitychange", onVis);

  resize(); frame(0); setRunning(true);

  return function dispose() {
    setRunning(false); io.disconnect(); ro.disconnect();
    removeEventListener("pointermove", onPointer); document.removeEventListener("visibilitychange", onVis);
    scene.traverse((o) => { o.geometry && o.geometry.dispose(); const m = o.material; (Array.isArray(m) ? m : m ? [m] : []).forEach((x) => { x.map && x.map.dispose(); x.dispose(); }); });
    envTex.dispose(); renderer.dispose();
  };
}
