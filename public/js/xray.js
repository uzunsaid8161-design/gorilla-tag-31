// Röntgenblick: Gorillas leuchten ein paar Sekunden durch Wände und Bäume
import * as THREE from 'three';
const pool = [];
let mat, left = 0;
function material() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 192;
  const g = c.getContext('2d'); g.fillStyle = '#3ff6ff';
  const blob = (x, y, rx, ry) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); };
  blob(64, 40, 30, 30); blob(64, 108, 40, 46); blob(20, 130, 13, 52); blob(108, 130, 13, 52);
  return new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: 0.75, depthTest: false, depthWrite: false, fog: false, toneMapped: false });
}
export const startXray = (seconds = 8) => left = seconds;
export const stopXray = () => { left = 0; pool.forEach(s => s.visible = false); };
// heads: Weltpositionen der Gorilla-Köpfe
export function updateXray(dt, scene, heads) {
  if (left <= 0) return;
  left -= dt;
  while (pool.length < heads.length) { const s = new THREE.Sprite(mat ||= material()); s.scale.set(0.9, 1.35, 1); s.renderOrder = 998; scene.add(s); pool.push(s); }
  pool.forEach((s, i) => { s.visible = left > 0 && i < heads.length; if (s.visible) { s.position.copy(heads[i]); s.position.y -= 0.35; } });
}
