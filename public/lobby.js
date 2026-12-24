// Lobby hoch über der Map: ein geschlossener Raum. Auf ein Viereck springen = Modus oder Monster-Figur wählen.
import * as THREE from 'three';
import { addCollider, colliders } from './world.js';
import { sound } from './audio.js';
import { Gorilla } from './gorilla.js';
import { makeMonster } from './monster.js';

const Y = 45, R = 8, H = 5.6, PZ = -1.2;
// Extraraum für die Monster-Auswahl links neben der Lobby, Tür in der Mitte der linken Wand.
// Er wird als "hinten" (z = -R bis BACK) beschrieben und um 90° nach links gedreht: (x, z) -> (z, -x)
const BACK = -18, DOOR = 1.75, DOOR_H = 3.4, MZ = -13.6, SZ = -16;
export const SKINS = ['Bleich', 'Geschenk', 'Laterne', 'Spinne', 'Golem'];
export const BOARDS = [['infect', '#37c84a', 'INFEKTION'], ['shift', '#a04dff', 'SHAPESHIFTER'], ['one', '#ff3b30', '1 MONSTER'], ['hunt', '#ffb020', 'KOPFJAGD'], ['survive', '#32ade6', 'ÜBERLEBEN']]
  .map(([id, color, title], i) => ({ id, color, title, x: (i - 2) * 2.9 }));
const PADS = [
  ...SKINS.map((name, i) => ({ id: 'skin:' + i, skin: i, x: MZ, z: -(i - 2) * 2.7, half: 0.8, color: 0xffb020, title: name }))
];
function canvas(w, h, draw, rx, ry) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (rx) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); }
  return t;
}
function sign(title, sub, color, w) {
  const map = canvas(512, 192, g => {
    g.fillStyle = '#101824'; g.beginPath(); g.roundRect(4, 4, 504, 184, 28); g.fill(); g.strokeStyle = color; g.lineWidth = 10; g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.font = 'bold 62px sans-serif'; g.fillText(title, 256, sub ? 74 : 96, 470);
    g.fillStyle = '#fff'; g.font = '32px sans-serif'; if (sub) g.fillText(sub, 256, 138, 470);
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.375), new THREE.MeshBasicMaterial({ map, transparent: true, fog: false, toneMapped: false }));
}
export function createLobby(scene) {
  const group = new THREE.Group(); group.visible = false; scene.add(group);
  const annex = new THREE.Group(); annex.rotation.y = Math.PI / 2; group.add(annex);
  const basic = o => new THREE.MeshBasicMaterial({ fog: false, ...o });
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const box = (m, x, y, z, sx, sy, sz, to = group) => { const o = new THREE.Mesh(unit, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); to.add(o); return o; };
  const plane = (m, w, h, x, y, z, rx = 0, ry = 0, to = group) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.set(x, y, z); o.rotation.set(rx, ry, 0); to.add(o); return o; };
  const planks = (colors, n) => (g, w, h) => {
    for (let i = 0; i < n; i++) { g.fillStyle = colors[i % colors.length]; g.fillRect(i * w / n, 0, w / n - 2, h); g.strokeStyle = '#0002'; for (let k = 0; k < 9; k++) { const x = i * w / n + Math.random() * w / n; g.beginPath(); g.moveTo(x, Math.random() * h); g.bezierCurveTo(x + 6, h * 0.4, x - 6, h * 0.7, x, h); g.stroke(); } }
  };
  const shadeWall = (g, w, h) => {     // unten Holzvertäfelung, oben warmes Blau, weiche Ecken
    g.fillStyle = '#263a5c'; g.fillRect(0, 0, w, h * 0.68);
    for (let x = 32; x < w; x += 96) for (let y = 24; y < h * 0.62; y += 72) { g.fillStyle = '#ffffff0d'; g.beginPath(); g.arc(x + (y % 144 ? 48 : 0), y, 7, 0, 7); g.fill(); }
    g.save(); g.translate(0, h * 0.68); planks(['#6b4326', '#76492a', '#603c22'], 24)(g, w, h * 0.32); g.restore();
    g.fillStyle = '#c99a4a'; g.fillRect(0, h * 0.66, w, 12);
    const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#0008'); s.addColorStop(0.2, '#0000'); s.addColorStop(0.9, '#0000'); s.addColorStop(1, '#0007'); g.fillStyle = s; g.fillRect(0, 0, w, h);
    const e = g.createLinearGradient(0, 0, w, 0); e.addColorStop(0, '#0009'); e.addColorStop(0.12, '#0000'); e.addColorStop(0.88, '#0000'); e.addColorStop(1, '#0009'); g.fillStyle = e; g.fillRect(0, 0, w, h);
  };
  const wallMat = basic({ map: canvas(1024, 512, shadeWall) });
  for (const i of [0, 2, 3]) { const a = i * Math.PI / 2; plane(wallMat, R * 2, H, -Math.sin(a) * R, Y + H / 2, -Math.cos(a) * R, 0, a); }
  plane(basic({ map: canvas(512, 512, planks(['#7b5231', '#8a5d38', '#6e482b', '#825733'], 8), 3, 3) }), R * 2, R * 2, 0, Y, 0, -Math.PI / 2);
  plane(basic({ map: canvas(512, 512, planks(['#2b2f3c', '#303544'], 8), 2, 2) }), R * 2, R * 2, 0, Y + H, 0, Math.PI / 2);
  plane(basic({ color: 0x8c2432 }), 3.4, 3.4, 0, Y + 0.008, 4.2, -Math.PI / 2);            // Teppich
  // Trennwand mit Tür und der Monsterraum
  const side = R - DOOR, depth = -R - BACK, mid = (BACK - R) / 2, both = basic({ map: wallMat.map, side: THREE.DoubleSide });
  for (const d of [-1, 1]) plane(both, side, H, d * (DOOR + side / 2), Y + H / 2, -R, 0, 0, annex);
  plane(basic({ color: 0x263a5c, side: THREE.DoubleSide }), DOOR * 2, H - DOOR_H, 0, Y + DOOR_H + (H - DOOR_H) / 2, -R, 0, 0, annex);
  const violet = basic({ map: wallMat.map, color: 0xd9a8ff });
  plane(violet, R * 2, H, 0, Y + H / 2, BACK, 0, 0, annex);
  for (const d of [-1, 1]) plane(violet, depth, H, d * R, Y + H / 2, mid, 0, -d * Math.PI / 2, annex);
  plane(basic({ map: canvas(512, 512, planks(['#2d2233', '#352840', '#281e30'], 8), 3, 2) }), R * 2, depth, 0, Y, mid, -Math.PI / 2, 0, annex);
  plane(basic({ map: canvas(512, 512, planks(['#1d1a2a', '#232033'], 8), 2, 1) }), R * 2, depth, 0, Y + H, mid, Math.PI / 2, 0, annex);
  plane(basic({ color: 0x8c2432 }), DOOR * 2 - 0.3, 4.6, 0, Y + 0.008, -R - 1.4, -Math.PI / 2, 0, annex);
  const beam = basic({ color: 0x4a2f1b }), warm = basic({ color: 0xffe6a8, toneMapped: false });
  for (let k = -6; k <= 6; k += 4) box(beam, 0, Y + H - 0.14, k, R * 2, 0.28, 0.32);
  for (const x of [-R + 0.15, R - 0.15]) for (const z of [-R + 0.15, R - 0.15]) box(beam, x, Y + H / 2, z, 0.34, H, 0.34);
  for (const x of [-4, 4]) for (const z of [-4, 0, 4]) { box(beam, x, Y + H - 0.32, z, 0.9, 0.08, 0.5); box(warm, x, Y + H - 0.38, z, 0.74, 0.05, 0.36); }
  for (const d of [-1, 1]) box(beam, d * (DOOR + 0.12), Y + DOOR_H / 2, -R, 0.26, DOOR_H, 0.45, annex);
  box(beam, 0, Y + DOOR_H + 0.13, -R, DOOR * 2 + 0.5, 0.26, 0.45, annex);
  for (const x of [-5.4, -2.7, 0, 2.7, 5.4]) box(warm, x, Y + H - 0.05, SZ, 0.9, 0.05, 0.9, annex);     // Licht über den Figuren
  for (const z of [-10.5, -14.5]) box(beam, 0, Y + H - 0.14, z, R * 2, 0.28, 0.32, annex);
  for (const x of [-4, 4]) { const l = new THREE.PointLight(0xfff0dc, 30, 9, 1.4); l.position.set(x, Y + 3.2, SZ + 2.4); annex.add(l); }   // Licht auf die Figuren
  const bulb = new THREE.SphereGeometry(0.07, 8, 6), colors = [0xff3b30, 0xffd60a, 0x32ade6, 0xff66c4].map(c => basic({ color: c, toneMapped: false }));
  for (let side = 0; side < 4; side++) for (let i = 1; i < 32; i++) {      // Lichterketten
    const t = -R + i * (2 * R / 32), m = new THREE.Mesh(bulb, colors[i % 4]), e = side % 2 ? -R + 0.1 : R - 0.1;
    m.position.set(side < 2 ? t : e, Y + H - 0.45 - Math.abs(Math.sin(i / 8 * Math.PI)) * 0.35, side < 2 ? e : t); group.add(m);
  }
  const door = sign('MONSTER-RAUM', 'Hier durch: Figur wählen', '#ffb020', 3); door.position.set(0, Y + 3.95, -R + 0.25); annex.add(door);
  const title = sign('WÄHLE DEIN MONSTER', 'Spring auf das Feld davor', '#ffb020', 6); title.position.set(0, Y + 4.4, BACK + 0.05); annex.add(title);
  const arrow = sign('⬅ MONSTER-RAUM', 'Tür links: Figur wählen', '#ffb020', 3); arrow.position.set(-5.5, Y + 4.5, -R + 0.05); group.add(arrow);   // Wegweiser vorne links
  // Gemütliche Einrichtung: Sofas, Pflanzen, Bananen-Pokal, Anleitung
  const paint = c => basic({ color: c }), ball = new THREE.SphereGeometry(1, 12, 8);
  const blob = (m, x, y, z, sx, sy, sz) => { const o = new THREE.Mesh(ball, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); group.add(o); return o; };
  for (const z of [-2.5, 3]) {
    box(paint(0x2f6f7a), 7.3, Y + 0.3, z, 1.1, 0.45, 3); box(paint(0x285e68), 7.8, Y + 0.85, z, 0.35, 0.9, 3);
    for (const d of [-1.5, 1.5]) box(paint(0x285e68), 7.3, Y + 0.55, z + d, 1.2, 0.6, 0.3);
    for (const d of [-0.6, 0.6]) blob(paint(0xe8a030), 7.5, Y + 0.75, z + d, 0.18, 0.28, 0.35);
  }
  for (const [x, z] of [[-7, -7], [7, -7], [-7, 7], [7, 7]]) {
    box(paint(0x9a5a30), x, Y + 0.3, z, 0.7, 0.6, 0.7);
    for (let i = 0; i < 9; i++) blob(paint(i % 2 ? 0x3f8a3a : 0x2f6e30), x + Math.sin(i * 2.4) * 0.3, Y + 0.8 + i * 0.12, z + Math.cos(i * 2.4) * 0.3, 0.3, 0.16, 0.3);
  }
  box(paint(0xc99a4a), 0, Y + 0.45, 4.2, 0.8, 0.9, 0.8);
  const trophy = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.1, 10, 20, 2.4), basic({ color: 0xffd60a, toneMapped: false })); trophy.position.set(0, Y + 1.45, 4.2); group.add(trophy);
  for (const [i, t, sub] of [[0, 'BANANA TAG', 'Willkommen in der Lobby!'], [1, 'SO GEHT’S', 'Vorne hochspringen und Tafel berühren']]) {
    const info = sign(t, sub, i ? '#32ade6' : '#ffd60a', 5); info.position.set(i ? R - 0.1 : 0, Y + 3.6, i ? 0 : R - 0.1); info.rotation.y = i ? -Math.PI / 2 : Math.PI; group.add(info);
  }
  // Wahltafeln: hängen an der vorderen Wand, hochspringen und mit der Hand berühren
  const boards = BOARDS.map(b => {
    const c = document.createElement('canvas'); c.width = 320; c.height = 256;
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 2), basic({ map, toneMapped: false })); mesh.position.set(b.x, Y + 3.05, -R + 0.14); group.add(mesh);
    box(beam, b.x, Y + 3.05, -R + 0.06, 2.66, 2.16, 0.08);
    return { ...b, c, map, shown: '' };
  });
  function tally(votes, mine, info) {
    for (const b of boards) {
      const n = votes[b.id] || 0, key = `${n},${mine === b.id},${info}`; if (key === b.shown) continue; b.shown = key;
      const g = b.c.getContext('2d'); g.fillStyle = mine === b.id ? '#24405f' : '#101824'; g.fillRect(0, 0, 320, 256);
      g.strokeStyle = b.color; g.lineWidth = 14; g.strokeRect(7, 7, 306, 242); g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = b.color; g.font = 'bold 40px sans-serif'; g.fillText(b.title, 160, 48, 290);
      g.fillStyle = '#fff'; g.font = 'bold 96px sans-serif'; g.fillText(String(n), 160, 134);
      g.font = '24px sans-serif'; g.fillText(info || 'Spring hoch und berühren', 160, 218, 290); b.map.needsUpdate = true;
    }
  }
  tally({}, null, '');
  // welche Tafel berührt der Spieler gerade?
  function touch(hands, head, vy, vr) {
    const b = boards.find(b => vr
      ? hands.some(h => Math.abs(h.p.x - b.x) < 1.3 && h.p.y > Y + 2.05 && h.p.y < Y + 4.1 && h.p.z < -R + 0.6 && h.p.z > -R - 0.5)
      : Math.abs(head.x - b.x) < 1.3 && head.z < -R + 1.8 && head.y > Y + 1.65 && head.y < Y + 4);   // PC: mit Leertaste vor der Tafel springen
    return b?.id;
  }
  group.add(new THREE.HemisphereLight(0xfff0d0, 0x403028, 0).translateY(Y));
  const pads = PADS.map(p => {
    const hex = '#' + p.color.toString(16).padStart(6, '0'), mat = basic({ color: p.color, toneMapped: false, transparent: true, opacity: 0.7 });
    box(beam, p.x, Y + 0.012, p.z, p.half * 2 + 0.2, 0.024, p.half * 2 + 0.2);
    box(mat, p.x, Y + 0.03, p.z, p.half * 2, 0.03, p.half * 2);
    const s = sign(p.title, p.sub, hex, p.skin === undefined ? 2.8 : 1.5);
    if (p.skin === undefined) { s.position.set(p.x, Y + 3.8, p.z - 0.4); group.add(s); }
    else { s.position.set((p.skin - 2) * 2.7, Y + 2.15, SZ + 0.2); annex.add(s); }
    return { ...p, mat };
  });
  const V = (x, y, z) => new THREE.Vector3(x, y, z), L = (x, y, z) => V(z, y, -x);   // L: Punkt im Monsterraum
  // Figuren auf Sockeln; erst beim ersten Betreten gebaut
  let statues = null, chosen = 0;
  function buildStatues() {
    const stone = basic({ color: 0x59606e }), gold = basic({ color: 0xc99a4a });
    statues = SKINS.map((_, i) => {
      const x = (i - 2) * 2.7, z = SZ, g = new Gorilla(scene, '', true);
      g.floor = Y + 0.45; makeMonster(g, i); group.add(g.root);
      box(stone, x, Y + 0.22, z, 1.5, 0.44, 1.2, annex); box(gold, x, Y + 0.45, z, 1.6, 0.04, 1.3, annex);
      const head = L(x, Y + 1.5, z), q = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI * 1.5);
      const hands = [0, 1].map(k => ({ p: L(x + (k ? -0.48 : 0.48), Y + 0.75, z + 0.3), q }));
      return { g, head, q, hands };
    });
  }
  let marker = null, base = null, armed = false, clock = 0;
  function ensure() {             // nach einem Map-Wechsel sind die Kollider weg
    if (!statues) buildStatues();
    group.visible = true; base = null; armed = false;
    if (marker && colliders.includes(marker)) return;
    const wall = (a, b, r) => addCollider(a, b, r);
    for (let z = -R; z <= R; z += 0.5) { wall(V(-R, Y - 0.5, z), V(R, Y - 0.5, z), 0.5); wall(V(-R, Y + H + 0.4, z), V(R, Y + H + 0.4, z), 0.4); }
    for (let z = BACK; z <= -R; z += 0.5) { wall(L(-R, Y - 0.5, z), L(R, Y - 0.5, z), 0.5); wall(L(-R, Y + H + 0.4, z), L(R, Y + H + 0.4, z), 0.4); }
    marker = colliders.at(-1);
    for (let h = 0.3; h < H; h += 0.5) {
      wall(V(-R, Y + h, R + 0.25), V(R, Y + h, R + 0.25), 0.35); wall(V(-R, Y + h, -R - 0.25), V(R, Y + h, -R - 0.25), 0.35);
      wall(V(R + 0.25, Y + h, -R), V(R + 0.25, Y + h, R), 0.35);
      wall(L(-R, Y + h, BACK - 0.25), L(R, Y + h, BACK - 0.25), 0.35);
      for (const d of [-1, 1]) {
        wall(L(d * (R + 0.25), Y + h, BACK), L(d * (R + 0.25), Y + h, -R), 0.35);
        wall(L(d * (DOOR + 0.2), Y + h, -R), L(d * R, Y + h, -R), 0.2);                  // Trennwand
      }
      if (h > DOOR_H) wall(L(-DOOR, Y + h, -R), L(DOOR, Y + h, -R), 0.2);
    }
    for (let i = 0; i < 5; i++) for (const h of [0.1, 0.35, 1, 1.5]) wall(L((i - 2) * 2.7 - 0.25, Y + h, SZ), L((i - 2) * 2.7 + 0.25, Y + h, SZ), 0.55);   // ganzer Sockel
  }
  // Sprung erkennen: hochkommen oder fallen über einem Viereck, dann landen. Gibt Modus oder 'skin:n' zurück.
  function update(dt, at, vy) {
    clock += dt;
    for (const s of statues) s.g.update(s.head, s.q, s.hands);
    const pad = Math.abs(at.y - Y - 1.3) < 3 ? pads.find(p => Math.abs(at.x - p.x) < p.half && Math.abs(at.z - p.z) < p.half) : undefined;
    for (const p of pads) p.mat.opacity = p === pad ? 1 : p.skin === chosen ? 0.95 : p.skin === undefined ? 0.6 + Math.sin(clock * 3 + p.x) * 0.15 : 0.3;
    if (!pad) { armed = false; base = at.y; return null; }
    base ??= at.y;
    if (vy < -1.2 || at.y - base > 0.2) armed = true;
    else if (armed && vy > -0.3 && at.y - base < 0.08) { armed = false; sound('coin'); return pad.id; }
    if (!armed) base += (at.y - base) * Math.min(1, dt * 3);
    return null;
  }
  const slot = i => V(6.8, Y, -5 + i * 1.2);        // Wartende stehen rechts, links ist die Tür
  return { ensure, update, slot, tally, touch, floor: Y, front: -R, select: i => chosen = i, hide: () => group.visible = false, show: v => group.visible = v, spawn: V(0, Y + 0.05, 4.2) };
}
