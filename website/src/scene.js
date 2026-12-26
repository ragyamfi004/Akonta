// Shapes and pictures the 3D scene in story.js is made from.
import * as THREE from "three";

export function roundedRect(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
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
