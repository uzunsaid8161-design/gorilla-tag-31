// Grusel ohne Blut: glühende Augen, Kopfzucken, Knurren, Schritte, Blackout vor dem Jumpscare
import * as THREE from 'three';
import { sound } from './audio.js';

let glowMat, dark = 0, pending = null, growlIn = 3, stepIn = 0;
function glow() {
  if (glowMat) return glowMat;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, '#fff'); r.addColorStop(0.2, '#f22'); r.addColorStop(1, '#f000');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  // ohne Nebel: die Augen leuchten schon von weitem aus der Dunkelheit
  return glowMat = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false });
}
export function creepy(dt, time, bots, eye) {
  let nearest = 99;
  bots.forEach((n, i) => {
    if (!n.isMonster || n.disguised || n.dead || !n.g.root.visible) return;
    if (!n.g.redEyes) {
      n.g.redEyes = [-1, 1].map(s => { const e = new THREE.Sprite(glow()); e.position.set(s * 0.07, 0.035, -0.235); e.scale.setScalar(0.11); n.g.head.add(e); return e; });
    }
    const d = n.head.distanceTo(eye); nearest = Math.min(nearest, d);
    const jerk = Math.max(0, Math.sin(time * 1.3 + i * 2.1)) ** 24;          // plötzliches Kopfzucken
    n.g.head.rotateZ(Math.sin(time * 45) * jerk * 0.5 + Math.sin(time * 0.7 + i) * 0.18);
    n.g.redEyes.forEach(e => e.scale.setScalar(d < 6 ? 0.16 : 0.11));
  });
  if (nearest < 14 && (growlIn -= dt) <= 0) { sound('growl', 0.25 + (14 - nearest) / 20); growlIn = 2.5 + Math.random() * 4; }
  if (nearest < 7 && (stepIn -= dt) <= 0) { sound('slap', (7 - nearest) / 14); stepIn = 0.25 + nearest * 0.06; }
}
// erst alles schwarz und still, dann schlägt der Schreck zu
export function blackout(then) { if (!pending) { pending = then; dark = 0.45; } }
export function updateBlackout(dt, renderer) {
  if (!pending) return;
  renderer.toneMappingExposure = 0.02;
  if ((dark -= dt) <= 0) { const f = pending; pending = null; f(); }
}
