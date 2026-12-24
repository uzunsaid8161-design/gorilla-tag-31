// Jeder Gorilla sieht anders aus: Fell, Rücken, Gesicht, Augen, Statur, Kopfform, Merkmale
import * as THREE from 'three';

//        Fell      Rücken    Gesicht   Größe  Schultern  KopfBreite KopfHöhe  Schopf  Narbe  Mütze
const LIST = [
  [0x17151a, 0x8d9299, 0x241f22, 1.35, 1.25, 1.08, 1.12, 1, 0, 0],   // alter Silberrücken
  [0x2e1b10, 0x3a2416, 0x3b2b25, 1.05, 1.00, 1.00, 1.00, 0, 0, 1],   // dunkelbraun
  [0x0c0b0d, 0x141216, 0x17141a, 1.20, 1.15, 1.12, 0.95, 0, 1, 0],   // schwarzer Kämpfer
  [0x5a2a14, 0x6b3a20, 0x4a342c, 0.90, 0.90, 0.95, 1.05, 1, 0, 0],   // rotbraun, jung
  [0x4b4a4d, 0x77767a, 0x2c282a, 1.12, 1.05, 0.95, 1.15, 0, 0, 0],   // grau
  [0x231a16, 0x57534f, 0x2a201e, 1.28, 1.20, 1.15, 1.00, 0, 1, 1],   // massig
  [0x6d5138, 0x84684c, 0x5a453a, 0.82, 0.86, 1.02, 0.92, 0, 0, 1],   // klein und hell
  [0x141016, 0x4a4650, 0x3a2a2a, 1.00, 0.95, 0.90, 1.10, 1, 0, 0],   // schlank
  [0x3a2418, 0x9a8c7c, 0x2b1d18, 1.18, 1.10, 1.05, 1.05, 0, 0, 0],   // braun mit hellem Rücken
  [0x262126, 0x2f2a30, 0x6a5048, 0.95, 1.00, 1.08, 0.94, 1, 0, 0]    // helles Gesicht
];
export const sizeOf = i => LIST[i % LIST.length][3];
const cone = new THREE.ConeGeometry(1, 1, 7), bar = new THREE.BoxGeometry(1, 1, 1);
const ball = new THREE.SphereGeometry(1, 16, 12);
const white = new THREE.MeshBasicMaterial({ color: 0xfffaf0 }), pupil = new THREE.MeshBasicMaterial({ color: 0x3a2008 }), blush = new THREE.MeshStandardMaterial({ color: 0xff8a9a, roughness: 0.8 });
const scarMat = new THREE.MeshStandardMaterial({ color: 0xb08a80, roughness: 0.6 });
export function individual(g, i) {
  const [fur, back, face, size, wide, hx, hy, crest, scar, hat] = LIST[i % LIST.length];
  g.fur.color.setHex(fur); g.joint.color.setHex(fur); g.back.color.setHex(back); g.skin.color.setHex(face);
  for (const m of [g.fur, g.joint, g.back]) m.color.multiplyScalar(1.7);   // heller, damit man Formen erkennt
  g.skin.color.multiplyScalar(2.6);                       // Gesicht und Brust heben sich vom Fell ab
  for (const m of [g.fur, g.joint, g.back, g.skin]) { m.emissive.copy(m.color); m.emissiveIntensity = 0.45; }   // auch nachts erkennbar
  g.white.color.setHex(0xd9b98a);                      // warme Augen mit dunkler Iris
  g.head.scale.set(size * hx, size * hy, size); g.body.scale.set(size * wide, size, size * (0.9 + wide * 0.1));
  const add = (geo, m, p, s, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(...p); o.scale.set(...s); o.rotation.z = rz; g.head.add(o); };
  if (crest) for (let k = 0; k < 5; k++) add(cone, g.fur, [0, 0.19 - k * 0.012, -0.06 + k * 0.045], [0.03, 0.1 - k * 0.01, 0.045]);
  if (scar) add(bar, scarMat, [0.07, 0.035, -0.19], [0.012, 0.12, 0.012], 0.5);
  if (!hat && g.hatGroup) g.head.remove(g.hatGroup);
  if (size < 1.1) {
    g.head.scale.multiplyScalar(1.22); g.body.scale.multiplyScalar(0.9);
    for (const s of [-1, 1]) {
      add(ball, white, [s * 0.065, 0.035, -0.195], [0.05, 0.056, 0.035]);
      add(ball, pupil, [s * 0.062, 0.03, -0.226], [0.032, 0.038, 0.012]);
      add(ball, white, [s * 0.05, 0.048, -0.239], [0.01, 0.01, 0.005]);
      add(ball, blush, [s * 0.11, -0.04, -0.175], [0.03, 0.018, 0.012]);
    }
    add(cone, g.fur, [0, 0.22, -0.04], [0.035, 0.11, 0.035], 0.35);     // Haarbüschel
  }
}
