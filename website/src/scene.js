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
  // the phone shows the real app: dark, violet, artwork-led (same palette as app/app.css)
  const W = 620, H = 1300, c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d");
  const F = (w, s) => `${w} ${s}px ${fontFamily}`;
  const rr = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  const art = (x, y, s, r, [a, b, o], ini) => {
    g.save(); rr(x, y, s, s, r); g.clip();
    let lg = g.createLinearGradient(x, y, x + s, y + s); lg.addColorStop(0, a); lg.addColorStop(1, b); g.fillStyle = lg; g.fillRect(x, y, s, s);
    const rg = g.createRadialGradient(x + s * 0.85, y + s * 0.1, 0, x + s * 0.85, y + s * 0.1, s * 0.9); rg.addColorStop(0, o); rg.addColorStop(1, o + "00");
    g.fillStyle = rg; g.fillRect(x, y, s, s); g.restore();
    if (ini) { g.fillStyle = "#fff"; g.font = F(800, Math.round(s * 0.26)); g.fillText(ini, x + s * 0.1, y + s * 0.88); }
  };
  const KM = ["#e0a526", "#5a3a08", "#ffe08a"], EA = ["#1f8a5b", "#0a2e20", "#9fe0b8"], YB = ["#d2452f", "#4a120b", "#ffb199"];
  g.fillStyle = "#0b0906"; g.fillRect(0, 0, W, H);
  g.fillStyle = "#f7f1e6"; g.font = F(600, 26); g.fillText("9:41", 48, 66);
  g.fillStyle = "#f2c14e"; g.fillText("● Offline", W - 170, 66);
  g.fillStyle = "rgba(247,241,230,.48)"; g.font = F(700, 20); g.fillText("TUESDAY 22 DECEMBER", 40, 128);
  g.fillStyle = "#f7f1e6"; g.font = F(800, 64); g.fillText("Today", 40, 192);
  rr(40, 220, W - 80, 66, 18); g.fillStyle = "#1d1912"; g.fill();
  g.fillStyle = "rgba(247,241,230,.48)"; g.font = F(500, 25); g.fillText("Find a customer", 86, 262);
  // feature card: violet glow and a fanned stack of covers
  rr(40, 310, W - 80, 380, 36); g.save(); g.clip();
  g.fillStyle = "#1d1912"; g.fillRect(40, 310, W - 80, 380);
  let rad = g.createRadialGradient(W - 80, 320, 0, W - 80, 320, 360); rad.addColorStop(0, "rgba(227,169,43,.6)"); rad.addColorStop(1, "rgba(227,169,43,0)"); g.fillStyle = rad; g.fillRect(40, 310, W - 80, 380);
  rad = g.createRadialGradient(80, 700, 0, 80, 700, 300); rad.addColorStop(0, "rgba(31,138,91,.45)"); rad.addColorStop(1, "rgba(31,138,91,0)"); g.fillStyle = rad; g.fillRect(40, 310, W - 80, 380);
  [[EA, 0.22, 26], [YB, 0.12, 12], [KM, 0.02, 0]].forEach(([p, rot, dx]) => { g.save(); g.translate(430 + dx, 470); g.rotate(rot); art(-80, -80, 160, 26, p, p === KM ? "KM" : ""); g.restore(); });
  g.restore();
  g.fillStyle = "rgba(247,241,230,.72)"; g.font = F(700, 20); g.fillText("OWED TO YOU", 76, 370);
  g.fillStyle = "rgba(247,241,230,.72)"; g.font = F(700, 34); g.fillText("GH₵", 76, 450);
  g.fillStyle = "#fff"; g.font = F(800, 84); g.fillText("4,860", 156, 452);
  rr(76, 482, 170, 40, 20); g.fillStyle = "rgba(232,96,74,.22)"; g.fill(); g.fillStyle = "#e8604a"; g.font = F(600, 20); g.fillText("GH₵980 late", 94, 509);
  g.beginPath(); [26, 22, 25, 16, 19, 10, 13, 5, 8].forEach((v, i) => { const x = 76 + i * 34, y = 590 + v * 2; i ? g.lineTo(x, y) : g.moveTo(x, y); });
  g.strokeStyle = "#f2c14e"; g.lineWidth = 4; g.stroke();
  g.fillStyle = "rgba(247,241,230,.48)"; g.font = F(500, 20); g.fillText("GH₵1,240 came in this week", 76, 660);
  // pill actions
  [["+ New sale", 1, 190], ["Payment", 0, 150], ["Remind", 0, 140]].forEach(([t, pri, w], i, a) => {
    const x = 40 + a.slice(0, i).reduce((s, q) => s + q[2] + 14, 0);
    rr(x, 714, w, 58, 29); g.fillStyle = pri ? "#e3a92b" : "#28221a"; g.fill(); g.fillStyle = pri ? "#1a1206" : "#fff"; g.font = F(600, 23); g.fillText(t, x + 24, 751);
  });
  g.fillStyle = "#f7f1e6"; g.font = F(800, 34); g.fillText("Chase first", 40, 836);
  g.fillStyle = "#f2c14e"; g.font = F(600, 22); g.fillText("See all", W - 120, 836);
  [["Kwame Mensah", "9 days late · GH₵600", "#e8604a", KM, "KM", 1], ["Efua Asante", "Due tomorrow · GH₵250", "#f2c14e", EA, "EA", 0], ["Yaw Boateng", "Due Friday · GH₵120", "rgba(247,241,230,.48)", YB, "YB", 0]].forEach(([nm, sub, col, p, ini, late], i) => {
    const y = 866 + i * 92;
    g.fillStyle = "rgba(247,241,230,.48)"; g.font = F(600, 22); g.fillText(String(i + 1), 46, y + 46);
    art(80, y + 6, 70, 14, p, ini);
    g.fillStyle = "#f7f1e6"; g.font = F(600, 25); g.fillText(nm, 170, y + 36);
    g.fillStyle = col; g.font = F(500, 20); g.fillText(sub, 170, y + 66);
    rr(W - 160, y + 20, 120, 46, 23); g.fillStyle = late ? "#e3a92b" : "#28221a"; g.fill(); g.fillStyle = late ? "#1a1206" : "#fff"; g.font = F(600, 20); g.fillText(late ? "Remind" : "Paid", W - (late ? 136 : 122), y + 50);
    if (i < 2) { g.fillStyle = "rgba(247,241,230,.08)"; g.fillRect(170, y + 86, W - 210, 2); }
  });
  // floating tab bar
  rr(30, 1160, W - 60, 104, 36); g.fillStyle = "rgba(40,34,26,.95)"; g.fill();
  rr(W / 2 - 34, 1178, 68, 68, 22); g.fillStyle = "#e3a92b"; g.fill();
  g.fillStyle = "#1a1206"; g.fillRect(W / 2 - 3, 1196, 6, 32); g.fillRect(W / 2 - 16, 1209, 32, 6);
  [100, 190, W - 190, W - 100].forEach((x, i) => { g.beginPath(); g.arc(x, 1212, 14, 0, Math.PI * 2); g.fillStyle = i === 0 ? "#f2c14e" : "rgba(247,241,230,.35)"; g.fill(); });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return tex;
}

export function coinTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const g = c.getContext("2d");
  const rg = g.createRadialGradient(110, 100, 10, 128, 128, 128); rg.addColorStop(0, "#fff4cf"); rg.addColorStop(1, "#c9921c");
  g.fillStyle = rg; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = "rgba(90,60,10,.4)"; g.lineWidth = 6; g.beginPath(); g.arc(128, 128, 108, 0, Math.PI * 2); g.stroke();
  g.fillStyle = "rgba(74,49,8,.7)"; g.font = "800 130px system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("₵", 128, 136);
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
