// Regular: Startwelt. Großes Camp im Wald, dahinter (z < 19) die Erzmine aus mining.js
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { addCollider, secrets, bouncers, SIZE } from './world.js';
import { makeTextures, leafTexture, glowTexture } from './textures.js';
import { triplanar, facetRock } from './scenery.js';

export const SPAWN = { x: 0, z: 46 }, PC = { x: 0, z: 44.4 };
const V = (x, y, z) => new THREE.Vector3(x, y, z);
let T = null, size = 0;

export function buildRegular(group, Q) {
  if (size !== Q.tex) T = makeTextures(size = Q.tex);
  let seed = 41;
  const rnd = (a = 0, b = 1) => a + (b - a) * ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const dummy = new THREE.Object3D(), dense = Math.min(1.3, Q.detail + 0.2);
  const many = (geo, mat, list, shadow = true) => {
    const m = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((o, i) => { dummy.position.copy(o.p); dummy.rotation.set(...(o.r || [0, 0, 0])); dummy.scale.set(...o.s); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); if (o.c) m.setColorAt(i, o.c); });
    m.castShadow = shadow; m.receiveShadow = true; m.computeBoundingSphere(); group.add(m); return m;
  };
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; group.add(m); return m; };

  // ---------- Boden: Gras, geschwungener Weg, Dorfplatz ----------
  const grassMat = triplanar(T.grass, 0.28, 0, { color: 0xc8e0a0 }), dirt = triplanar(T.dirt, 0.65, 0, { color: 0xffe8c4 });
  add(new THREE.PlaneGeometry(SIZE * 2, SIZE - 19, 60, 30).rotateX(-Math.PI / 2), grassMat, 0, -0.01, (SIZE + 19) / 2).castShadow = false;
  const blob = (x, z, rx, rz, y) => {                       // Erdfläche mit unregelmäßigem Rand
    const g = new THREE.CircleGeometry(1, 48), p = g.attributes.position;
    for (let i = 1; i < p.count - 1; i++) { const k = 1 + rnd(-0.12, 0.12); p.setXY(i, p.getX(i) * k, p.getY(i) * k); }
    p.setXY(p.count - 1, p.getX(1), p.getY(1));
    add(g.scale(rx, rz, 1).rotateX(-Math.PI / 2), dirt, x, y, z).castShadow = false;
  };
  for (let z = 20; z < 62; z += 2) blob(Math.sin(z * 0.21) * 0.7, z, rnd(2, 2.7), 2.2, 0.004 + (z % 4) * 0.0008);
  blob(1, 47, 7, 6, 0.01); blob(10, 52, 5, 4.5, 0.012);

  // ---------- Felswand mit Mineneingang ----------
  const stone = triplanar(T.rock, 0.3, 0.55, { color: 0xb8b0a4 }), rocks = [facetRock(Q.detail < 1 ? 3 : 5, 1), facetRock(Q.detail < 1 ? 3 : 5, 4)], lists = [[], []];
  const rock = (x, y, z, sx, sy, sz) => lists[rnd() < 0.5 ? 0 : 1].push({ p: V(x, y, z), s: [sx, sy, sz], r: [rnd(-0.3, 0.3), rnd(0, 6), rnd(-0.3, 0.3)] });
  for (let x = -SIZE; x <= SIZE; x += 2.4) {
    if (Math.abs(x) < 5) continue;
    const top = 12.5 + Math.sin(x * 0.13) * 1.5 + rnd(0, 2);
    for (let y = 0.5; y < top; y += 2.2) rock(x + rnd(-0.8, 0.8), y, 18.6 - y * 0.06 + rnd(-0.5, 0.5), rnd(1.6, 2.6), rnd(1.3, 2.2), rnd(1.5, 2.2));
    for (const y of [1, 3]) addCollider(V(x - 1.2, y, 19), V(x + 1.2, y, 19), 1.4);
    if (rnd() < 0.5) rock(x + rnd(-1, 1), 0.2, 21 + rnd(-0.4, 0.6), rnd(0.4, 0.9), rnd(0.3, 0.7), rnd(0.4, 0.9));
  }
  for (let x = -4.5; x <= 4.5; x += 1.8) for (let y = 7; y < 13.5; y += 2.2) rock(x, y + rnd(-0.3, 0.6), 18.2, rnd(1.8, 2.4), rnd(1.4, 1.9), 1.8);
  for (const x of [-5.2, 5.2]) for (let y = 0.6; y < 6; y += 1.8) rock(x, y, 18.8, 1.5, 1.4, 1.5);
  rocks.forEach((g, i) => many(g, stone, lists[i]));
  const wood = triplanar(T.wood, 0.7), bark = triplanar(T.bark, 0.6, 0.25);
  const beam = (a, b, r, mat = wood, solid = true) => {
    const d = b.clone().sub(a), m = add(new THREE.CylinderGeometry(r, r, d.length(), 10), mat, 0, 0, 0);
    m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); if (solid) addCollider(a, b, r);
  };
  for (const x of [-3.6, 3.6]) { beam(V(x, 0, 20.2), V(x, 5.2, 20.2), 0.34); beam(V(x, 3.6, 20.2), V(x * 0.55, 5.1, 20.2), 0.16); }
  beam(V(-4.4, 5.3, 20.2), V(4.4, 5.3, 20.2), 0.34); addCollider(V(-3.6, 6.2, 19), V(3.6, 6.2, 19), 1);
  for (let z = 30; z > 19; z -= 0.9) add(new THREE.BoxGeometry(1.5, 0.07, 0.25), wood, 0, 0.04, z);        // Schienen
  for (const x of [-0.5, 0.5]) add(new THREE.BoxGeometry(0.08, 0.09, 11), new THREE.MeshStandardMaterial({ color: 0x777d88, metalness: 0.8, roughness: 0.35 }), x, 0.11, 25);
  const c = document.createElement('canvas'); c.width = 512; c.height = 160;
  const g = c.getContext('2d'); g.fillStyle = '#4a2c16'; g.fillRect(0, 0, 512, 160); g.strokeStyle = '#ffcf4a'; g.lineWidth = 10; g.strokeRect(10, 10, 492, 140);
  g.fillStyle = '#ffdf7a'; g.font = 'bold 92px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('⛏ MINE ⛏', 256, 84);
  const signMap = new THREE.CanvasTexture(c); signMap.colorSpace = THREE.SRGBColorSpace;
  add(new THREE.PlaneGeometry(3.4, 1.06), new THREE.MeshBasicMaterial({ map: signMap }), 0, 4.55, 20.62);

  // ---------- Wald: Stämme mit Blätterkronen ----------
  const card = () => mergeGeometries(Array.from({ length: Q.detail < 1 ? 14 : 26 }, () => {
    const p = new THREE.PlaneGeometry(1.1, 1.1); p.rotateX(rnd(-1.2, 1.2)).rotateY(rnd(0, 6.3));
    const a = rnd(0, 6.3), u = rnd(-1, 1), k = Math.sqrt(1 - u * u) * rnd(0.35, 0.9);
    return p.translate(Math.cos(a) * k, u * rnd(0.35, 0.8), Math.sin(a) * k);
  }));
  const leaves = new THREE.MeshStandardMaterial({ map: leafTexture(), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.8 });
  const trunks = [], crowns = [], tints = [0xffffff, 0xd8f0a0, 0xa8d8a0, 0xf0e080].map(h => new THREE.Color(h));
  const busy = [[-14, 36], [15, 38], [-20, 57], [20, 62], [10, 52], [-11, 50], [30, 30], [30, 38], [-32, 34], [-9, 38], [-32, 28], [8, 31], [-8, 29], [-26, 46], [24, 48]];
  for (let n = 0, i = 0; n < 150 && i < 2000; i++) {
    const x = rnd(-SIZE + 4, SIZE - 4), z = rnd(23, SIZE - 4);
    if ((Math.abs(x) < 9 && z < 66) || busy.some(p => Math.hypot(x - p[0], z - p[1]) < 7.5) || trunks.some(t => Math.hypot(x - t.p.x, z - t.p.z) < 4.2)) continue;
    n++; const h = rnd(5, 9), r = rnd(0.25, 0.5), tint = tints[n % 4];
    trunks.push({ p: V(x, h / 2 - 0.2, z), s: [r, h, r] }); addCollider(V(x, 0, z), V(x, h, z), r);
    crowns.push({ p: V(x, h + 0.6, z), s: [rnd(2.1, 3), rnd(1.9, 2.6), rnd(2.1, 3)], r: [0, rnd(0, 6), 0], c: tint });
    for (let k = 0; k < 2; k++) crowns.push({ p: V(x + rnd(-1.8, 1.8), h - rnd(0.3, 1.8), z + rnd(-1.8, 1.8)), s: [1.4, 1.2, 1.4], r: [0, rnd(0, 6), 0], c: tint });
  }
  many(new THREE.CylinderGeometry(0.7, 1.15, 1, 10), bark, trunks);
  many(card(), leaves, crowns);
  const bushes = [];
  for (let i = 0; i < 90; i++) { const x = rnd(-SIZE + 4, SIZE - 4), z = rnd(17, 20); if (Math.abs(x) > 8) bushes.push({ p: V(x, 14 + Math.sin(x * 0.13) * 1.5 + rnd(-0.5, 1), z - 1), s: [2, 1.4, 2], r: [0, rnd(0, 6), 0], c: tints[i % 4] }); }
  many(card(), leaves, bushes, false);             // Büsche oben auf der Felswand

  // ---------- Grasbüschel und Blumen ----------
  const blade = mergeGeometries(Array.from({ length: 7 }, (_, i) => new THREE.ConeGeometry(0.025, 1, 3).translate(0, 0.5, 0).rotateZ(Math.sin(i * 2.3) * 0.45).rotateX(Math.cos(i * 1.7) * 0.45)));
  const tufts = [], flowers = [], bloom = [0xffffff, 0xffd23a, 0xff6aa8, 0x8a7aff].map(h => new THREE.Color(h));
  const onPath = (x, z) => Math.hypot(x - 30, z - 30) < 9.5 || Math.hypot(x + 9, z - 38) < 3.5 || (Math.abs(x) < 3.2 && z < 62) || Math.hypot(x - 1, z - 47) < 7.5 || Math.hypot(x - 10, z - 52) < 5.5;
  for (let i = 0; i < 6000 * dense; i++) {
    const near = i % 3 !== 0, x = near ? rnd(-26, 26) : rnd(-SIZE, SIZE), z = near ? rnd(21, 75) : rnd(21, SIZE);
    if (onPath(x, z)) continue;
    const s = rnd(0.18, 0.42); tufts.push({ p: V(x, 0, z), s: [s * 1.6, s, s * 1.6], r: [0, rnd(0, 6), 0], c: new THREE.Color().setHSL(rnd(0.22, 0.3), 0.55, rnd(0.28, 0.42)) });
    if (i % 14 === 0) flowers.push({ p: V(x, s, z), s: [0.055, 0.04, 0.055], c: bloom[i % 4] });
  }
  many(blade, new THREE.MeshStandardMaterial({ roughness: 0.9 }), tufts, false);
  many(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ roughness: 0.6 }), flowers, false);

  // ---------- Camp: die Blender-Modelle deines Spiels ----------
  const loader = new GLTFLoader();
  const prop = (name, x, z, rot = 0) => loader.load(`/models/prop_${name}.glb`, ({ scene: m }) => {
    m.position.set(x, 0, z); m.rotation.y = rot; m.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); group.add(m);
  });
  for (const [x, z, rot] of [[-14, 36, Math.PI / 2], [15, 38, -Math.PI / 2], [-20, 57, 2.2], [20, 62, -2.3]]) {
    prop('hut', x, z, rot);
    const cs = Math.cos(rot), sn = Math.sin(rot), at = (a, y, b) => V(x + a * cs + b * sn, y, z - a * sn + b * cs);
    for (let y = 0.2; y < 2.3; y += 0.4) { addCollider(at(-2.1, y, -1.6), at(2.1, y, -1.6), 0.22); for (const a of [-2, 2]) addCollider(at(a, y, -1.7), at(a, y, 1.6), 0.22); }
    for (const s of [-1, 1]) for (let row = 0; row < 6; row++) addCollider(at(s * (2.45 - row * 0.43), 2.45 + row * 0.25, -2), at(s * (2.45 - row * 0.43), 2.45 + row * 0.25, 1.9), 0.18);
  }
  prop('tower', -11, 50);
  for (const a of [-1.3, 1.3]) for (const b of [-1.3, 1.3]) addCollider(V(-11 + a, 0, 50 + b), V(-11 + a, 5.6, 50 + b), 0.18);
  for (let i = 0; i < 6; i++) addCollider(V(-12.3 + i * 0.52, 3.95, 48.65), V(-12.3 + i * 0.52, 3.95, 51.35), 0.22);
  prop('campfire', 10, 52); prop('sign', 4.4, 33, -0.4); addCollider(V(4.4, 0, 33), V(4.4, 2, 33), 0.12);
  for (const [x, z] of [[-4.6, 23], [-5.8, 24.2], [5, 23.5], [11, 39], [-10.5, 38]]) { prop('barrel', x, z, x); addCollider(V(x, 0.3, z), V(x, 0.6, z), 0.43); }
  for (const [x, z] of [[5.9, 24.6], [-4.8, 25.6], [11.5, 36.5]]) { prop('crate', x, z, z); addCollider(V(x, 0.4, z), V(x, 0.4, z), 0.48); }
  for (const [x, z] of [[8, 55], [13, 54], [7.5, 49]]) { prop('stump', x, z, x); addCollider(V(x, -0.2, z), V(x, 0.15, z), 0.52); }

  // ---------- Licht: Laternen, Lagerfeuer, Lichterketten ----------
  const glow = glowTexture(), bulb = new THREE.MeshBasicMaterial({ color: 0xffd070, toneMapped: false });
  const halo = (p, color, s) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.75 })); sp.position.copy(p); sp.scale.setScalar(s); group.add(sp); };
  const bulbs = [];
  for (let z = 26; z <= 50; z += 8) {
    for (const x of [-4, 4]) { beam(V(x, 0, z), V(x, 3.4, z), 0.11, bark); halo(V(x, 3.55, z), 0xffa030, 1.5); add(new THREE.IcosahedronGeometry(0.17, 1), bulb, x, 3.55, z); }
    for (let i = 1; i < 16; i++) bulbs.push({ p: V(-4 + i / 2, 3.35 - Math.sin(i / 16 * Math.PI) * 0.45, z), s: [0.055, 0.075, 0.055], c: new THREE.Color([0xff4030, 0xffd020, 0x30c0ff, 0x60ff70][i % 4]) });
  }
  many(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ toneMapped: false }), bulbs, false);
  halo(V(10, 0.8, 52), 0xff7018, 3.5);
  const fire = new THREE.PointLight(0xff8a30, 30, 16, 1.6); fire.position.set(10, 1.4, 52); group.add(fire);

  // ---------- Teich mit Wasserfall und Brücke ----------
  const stream = (rx, ry) => {                               // fließende Wasser-Streifen
    const cv = document.createElement('canvas'); cv.width = cv.height = 256;
    const x = cv.getContext('2d'); x.fillStyle = '#2f86b8'; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(220,245,255,${rnd(0.08, 0.5)})`; x.fillRect(rnd(0, 256), rnd(0, 256), rnd(1, 4), rnd(8, 40)); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); return t;
  };
  const pondTex = stream(3, 3), fallTex = stream(2, 2);
  add(new THREE.CircleGeometry(8, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: pondTex, roughness: 0.08, metalness: 0.3, transparent: true, opacity: 0.88 }), 30, 0.05, 30).castShadow = false;
  const rim = [];
  for (let i = 0; i < 46; i++) { const a = i / 46 * Math.PI * 2; rim.push({ p: V(30 + Math.cos(a) * 8.2, 0.1, 30 + Math.sin(a) * 8.2), s: [rnd(0.4, 0.8), rnd(0.25, 0.5), rnd(0.4, 0.8)], r: [0, rnd(0, 6), 0] }); }
  many(rocks[0], stone, rim);
  const fall = add(new THREE.PlaneGeometry(3, 12.5), new THREE.MeshBasicMaterial({ map: fallTex, transparent: true, opacity: 0.82, side: THREE.DoubleSide }), 30, 6.1, 21.7); fall.castShadow = false;
  for (let i = 0; i < 6; i++) halo(V(28.8 + i * 0.5, 0.4, 22.6), 0xcfefff, 1.6);
  const arch = i => V(20.5 + i * 0.73, 0.04 + Math.sin(i / 26 * Math.PI) * 1.6, 0);
  for (let i = 0; i <= 26; i++) {                            // Bogenbrücke über den Teich
    const { x, y } = arch(i);
    add(new THREE.BoxGeometry(0.7, 0.14, 2.6), wood, x, y, 33).rotation.z = Math.cos(i / 26 * Math.PI) * 0.21;
    if (i < 26) for (let z = 31.8; z <= 34.3; z += 0.48) addCollider(arch(i).add(V(0, -0.3, z)), arch(i + 1).add(V(0, -0.3, z)), 0.3);   // glatte Lauffläche
    if (i % 4 === 1) for (const z of [31.6, 34.4]) add(new THREE.CylinderGeometry(0.08, 0.08, 1, 8), bark, x, y + 0.5, z);
  }
  // ---------- Windmühle ----------
  add(new THREE.CylinderGeometry(2.2, 3.2, 9, 12), stone, -32, 4.5, 34); add(new THREE.ConeGeometry(2.9, 2.8, 12), new THREE.MeshStandardMaterial({ color: 0x9a3a30, roughness: 0.7 }), -32, 10.4, 34);
  for (let y = 0.8; y < 9; y += 1.1) addCollider(V(-32, y, 34), V(-32, y, 34), 3.1 - y * 0.1);
  const rotor = new THREE.Group(); rotor.position.set(-32, 8, 37); group.add(rotor);
  const cloth = new THREE.MeshStandardMaterial({ color: 0xf0e6cc, roughness: 0.9, side: THREE.DoubleSide });
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group(); arm.rotation.z = i * Math.PI / 2; rotor.add(arm);
    const spar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 6, 0.18), wood), sail = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 4.4), cloth);
    spar.position.y = 3; sail.position.set(0.72, 3.6, 0); arm.add(spar, sail);
  }
  // ---------- Brunnen, Marktstände, Zäune ----------
  add(new THREE.CylinderGeometry(2, 2.2, 0.8, 20, 1, true), stone, -9, 0.4, 38); add(new THREE.TorusGeometry(2, 0.22, 8, 28).rotateX(Math.PI / 2), stone, -9, 0.82, 38);
  add(new THREE.CircleGeometry(1.95, 24).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: pondTex, roughness: 0.1 }), -9, 0.62, 38);
  add(new THREE.CylinderGeometry(0.25, 0.4, 2, 10), stone, -9, 1, 38);
  for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283, b = (i + 1) / 14 * 6.283; addCollider(V(-9 + Math.cos(a) * 2, 0.4, 38 + Math.sin(a) * 2), V(-9 + Math.cos(b) * 2, 0.4, 38 + Math.sin(b) * 2), 0.35); }
  for (const [x, z, color] of [[8, 31, 0xc8382c], [-8, 29, 0x2c6cc8]]) {
    for (const sx of [-1.4, 1.4]) for (const sz of [-0.8, 0.8]) beam(V(x + sx, 0, z + sz), V(x + sx, 2.4, z + sz), 0.09);
    for (let i = 0; i < 8; i++) add(new THREE.BoxGeometry(0.4, 0.08, 2.2), new THREE.MeshStandardMaterial({ color: i % 2 ? 0xf2ead8 : color }), x - 1.4 + i * 0.4, 2.5, z).rotation.x = 0.12;
    add(new THREE.BoxGeometry(2.8, 0.16, 1), wood, x, 1, z + 0.5); addCollider(V(x - 1.2, 0.8, z + 0.5), V(x + 1.2, 0.8, z + 0.5), 0.35);
    for (let i = 0; i < 14; i++) add(new THREE.SphereGeometry(0.11, 8, 6), new THREE.MeshStandardMaterial({ color: [0xffc800, 0xd03020, 0x60a020][i % 3] }), x - 1.1 + (i % 7) * 0.36, 1.18, z + 0.3 + (i / 7 | 0) * 0.3);
  }
  for (let z = 56; z < 74; z += 2) for (const x of [-4.4, 4.4]) { beam(V(x, 0, z), V(x, 1, z), 0.1, bark); beam(V(x, 0.75, z), V(x, 0.75, z + 2), 0.06, bark); }
  // ---------- Kristalle am Mineneingang, Sprungpilze ----------
  const gems = [];
  for (let i = 0; i < 70; i++) { const side = i % 2 ? 1 : -1, x = side * rnd(4.6, 9), z = rnd(20.3, 22); gems.push({ p: V(x, rnd(0.1, 0.5), z), s: [rnd(0.08, 0.2), rnd(0.3, 0.9), rnd(0.08, 0.2)], r: [rnd(-0.5, 0.5), rnd(0, 6), rnd(-0.5, 0.5)], c: new THREE.Color(i % 3 ? 0x40e8ff : 0xc060ff) }); }
  many(new THREE.OctahedronGeometry(1), new THREE.MeshBasicMaterial({ toneMapped: false }), gems, false);
  for (const x of [-6.5, 6.5]) halo(V(x, 0.7, 21.6), x < 0 ? 0x40c8ff : 0xb060ff, 4);
  for (const [x, z] of [[-26, 46], [24, 48]]) {
    add(new THREE.CylinderGeometry(0.45, 0.6, 1, 10), new THREE.MeshStandardMaterial({ color: 0xece0c4 }), x, 0.5, z);
    add(new THREE.SphereGeometry(1.5, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xd0261c, roughness: 0.4 }), x, 0.8, z);
    for (let i = 0; i < 9; i++) { const a = i * 2.4, e = 0.45 + (i % 3) * 0.25; add(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshStandardMaterial({ color: 0xffffff }), x + Math.cos(a) * Math.sin(e) * 1.5, 0.8 + Math.cos(e) * 1.5, z + Math.sin(a) * Math.sin(e) * 1.5); }
    const p = V(x, 0.8, z); addCollider(p, p, 1.5); bouncers.push({ p, r: 1.5 });
  }
  // ---------- Glühwürmchen und Rauch ----------
  const flies = new Float32Array(240 * 3), home = Array.from({ length: 240 }, () => V(rnd(-30, 36), rnd(0.5, 3.5), rnd(22, 72)));
  const flyGeo = new THREE.BufferGeometry(); flyGeo.setAttribute('position', new THREE.BufferAttribute(flies, 3));
  const swarm = new THREE.Points(flyGeo, new THREE.PointsMaterial({ map: glow, color: 0xd8ff70, size: 0.16, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  swarm.frustumCulled = false; group.add(swarm);
  const smoke = [[-14, 36], [15, 38], [-20, 57], [20, 62], [10, 52]].flatMap(([x, z], n) => Array.from({ length: 5 }, (_, i) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: 0x9a9a9a, transparent: true, depthWrite: false })); group.add(s); return { s, x, z, y: n === 4 ? 1 : 4, k: i / 5 };
  }));

  // ---------- ferne Berge ----------
  const hills = [];
  for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2, h = rnd(24, 48); hills.push({ p: V(Math.cos(a) * 135, h / 2 - 4, 40 + Math.sin(a) * 125), s: [rnd(22, 34), h, rnd(22, 34)], r: [0, rnd(0, 6), 0] }); }
  const peak = new THREE.ConeGeometry(1, 1, 28, 14), pp = peak.attributes.position, shade = [];
  for (let i = 0; i < pp.count; i++) {                       // zerklüftete Hänge, Schnee oben
    const x = pp.getX(i), y = pp.getY(i), z = pp.getZ(i), a = Math.atan2(z, x), up = y + 0.5;
    const k = 1 + (Math.sin(a * 5 + y * 9) * 0.16 + Math.sin(a * 11 - y * 17) * 0.09) * (1 - up);
    pp.setXYZ(i, x * k, y, z * k);
    const snow = up + Math.sin(a * 7) * 0.07 > 0.66, lit = 0.82 + Math.sin(a * 5 + y * 9) * 0.18;
    shade.push(...new THREE.Color(snow ? 0xe8f0fa : up > 0.35 ? 0x6d829e : 0x54745e).multiplyScalar(lit).toArray());
  }
  peak.setAttribute('color', new THREE.Float32BufferAttribute(shade, 3));
  many(peak, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }), hills, false);
  secrets.push(V(-11, 4.8, 50), V(15, 0.7, 38), V(-20, 0.7, 57), V(0, 0.7, 75), V(30, 2.6, 33), V(-9, 2.6, 38));

  return time => {                                           // Bewegung: Wasser, Mühle, Glühwürmchen, Rauch
    fallTex.offset.y = time * 0.9; pondTex.offset.set(time * 0.02, time * 0.05); rotor.rotation.z = -time * 0.5;
    home.forEach((h, i) => { flies[i * 3] = h.x + Math.sin(time * 0.5 + i) * 0.8; flies[i * 3 + 1] = h.y + Math.sin(time * 1.3 + i * 2) * 0.3; flies[i * 3 + 2] = h.z + Math.cos(time * 0.4 + i) * 0.8; });
    flyGeo.attributes.position.needsUpdate = true;
    fire.intensity = 26 + Math.sin(time * 11) * 4 + Math.sin(time * 23) * 3;
    for (const p of smoke) { const k = (p.k + time * 0.12) % 1; p.s.position.set(p.x + Math.sin(k * 4) * 0.5 + k, p.y + k * 4, p.z); p.s.scale.setScalar(0.5 + k * 2); p.s.material.opacity = 0.35 * (1 - k); }
  };
}
