// Backrooms: endlos wirkende gelbe Büroräume. Licht ist in Texturen/Vertexfarben eingebacken (günstig auch auf der Quest).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { addCollider, secrets, SIZE } from './world.js';

const H = 3.4, C = 6, HALF = 42;    // Deckenhöhe, Rasterweite, halbe Fläche
const V = (x, y, z) => new THREE.Vector3(x, y, z);
function tex(w, h, draw, rx = 1, ry = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; return t;
}

export function buildBackrooms(group, Q) {
  let seed = 4711; const rnd = (a = 0, b = 1) => a + (b - a) * ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const speckle = (g, w, h, n, colors, len = 2) => { for (let i = 0; i < n; i++) { g.fillStyle = colors[i % colors.length]; g.fillRect(rnd(0, w), rnd(0, h), rnd(1, len), rnd(1, len)); } };
  const stain = (g, x, y, r, c) => { const s = g.createRadialGradient(x, y, 0, x, y, r); s.addColorStop(0, c); s.addColorStop(0.75, c); s.addColorStop(1, '#0000'); g.fillStyle = s; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };

  const paper = tex(512, 512, (g, w, h) => {                       // vergilbte Tapete mit Streifen und Rauten
    g.fillStyle = '#c4b45c'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 64) {
      g.fillStyle = '#b5a44e'; g.fillRect(x, 0, 10, h); g.fillStyle = '#d0c270'; g.fillRect(x + 12, 0, 3, h);
      g.strokeStyle = '#ab9a46'; g.lineWidth = 3;
      for (let y = 0; y < h; y += 32) { g.beginPath(); g.moveTo(x + 36, y + 6); g.lineTo(x + 44, y + 16); g.lineTo(x + 36, y + 26); g.lineTo(x + 28, y + 16); g.closePath(); g.stroke(); }
    }
    speckle(g, w, h, 6000, ['#0000000c', '#ffffff10']);
    for (let i = 0; i < 5; i++) stain(g, rnd(60, 450), rnd(360, 520), rnd(20, 60), '#5a47141c');
  });
  const carpet = tex(512, 512, (g, w, h) => {
    g.fillStyle = '#8d7c3e'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 26000, ['#6f612e', '#a5934c', '#7d6d35', '#96854a'], 4);
    for (let i = 0; i < 4; i++) stain(g, rnd(90, 420), rnd(90, 420), rnd(30, 80), '#3b30101a');
  }, 24, 24);
  const tiles = tex(256, 256, (g, w, h) => {                       // Rasterdecke
    g.fillStyle = '#cfc8a2'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 3500, ['#a9a27e', '#ded8b6', '#bdb68f']);
    g.fillStyle = '#8f8966'; for (const p of [0, 128]) { g.fillRect(p, 0, 4, h); g.fillRect(0, p, w, 4); }
  }, HALF * 2 / 1.5, HALF * 2 / 1.5);

  // Lampen und dazu passende Lichtkarte für Boden und Decke
  const lights = [];
  for (let x = -HALF + C / 2; x < HALF; x += C) for (let z = -HALF + C / 2; z < HALF; z += C) lights.push({ x, z, on: rnd() > 0.1 });
  const lightmap = (base, glow, radius) => {
    const t = tex(1024, 1024, (g, w) => {
      g.fillStyle = base; g.fillRect(0, 0, w, w); g.globalCompositeOperation = 'lighter';
      const k = w / (HALF * 2);
      for (const l of lights) if (l.on) { const x = (l.x + HALF) * k, y = (l.z + HALF) * k, s = g.createRadialGradient(x, y, 0, x, y, radius * k); s.addColorStop(0, glow); s.addColorStop(1, '#000'); g.fillStyle = s; g.fillRect(x - radius * k, y - radius * k, radius * k * 2, radius * k * 2); }
    });
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
  };
  const basic = o => new THREE.MeshBasicMaterial(o);
  const plane = (mat, y, down) => {
    const geo = new THREE.PlaneGeometry(HALF * 2, HALF * 2).rotateX(down ? Math.PI / 2 : -Math.PI / 2);
    if (down) { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i)); }
    const m = new THREE.Mesh(geo, mat); m.position.y = y; group.add(m);
  };
  plane(basic({ map: carpet, lightMap: lightmap('#7a7a72', '#8a8676', 5), lightMapIntensity: Math.PI }), 0.005, false);
  plane(basic({ map: tiles, lightMap: lightmap('#85857c', '#6a675a', 4), lightMapIntensity: Math.PI }), H, true);

  // Wände: oben und unten dunkler (eingebackene Ecken-Schatten), Seiten leicht unterschiedlich hell
  function wallGeo(w, d) {
    const g = new THREE.BoxGeometry(w, H, d, 1, 8, 1), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, c = [];
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) + H / 2, side = Math.abs(n.getX(i)) > 0.5 ? 0.86 : 1, ao = Math.min(1, 0.55 + y * 0.9) * Math.min(1, 0.7 + (H - y) * 0.6);
      c.push(ao * side, ao * side, ao * side);
      uv.setXY(i, (Math.abs(n.getX(i)) > 0.5 ? p.getZ(i) : p.getX(i)) / 2.4, y / 2.4);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g;
  }
  const walls = [];                                     // {x, z, w, d}
  const wall = (x, z, w, d) => walls.push({ x, z, w, d });
  for (let i = -HALF; i <= HALF; i += C) for (let j = -HALF; j < HALF; j += C) for (const along of [true, false]) {
    const x = along ? j + C / 2 : i, z = along ? i : j + C / 2, edge = Math.abs(i) === HALF;
    if (!edge && (Math.hypot(x, z + 3) < 7.5 || rnd() > 0.56)) continue;
    const len = edge ? C : [4.4, 4.4, 3, 1.6][rnd(0, 4) | 0];
    wall(x, z, along ? len : 0.3, along ? 0.3 : len);
  }
  for (let x = -HALF + C / 2; x < HALF; x += C) for (let z = -HALF + C / 2; z < HALF; z += C)
    if (Math.hypot(x, z + 3) > 9 && rnd() < 0.16) wall(x + 1.4, z + 1.4, 0.7, 0.7);          // Säulen
  const wallMat = basic({ map: paper, vertexColors: true }), baseMat = basic({ color: 0x6b5d28 });
  const unit = new THREE.BoxGeometry(1, 1, 1), dummy = new THREE.Object3D();
  const instanced = (geo, mat, list) => {
    const m = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach(([x, y, z, sx = 1, sy = 1, sz = 1, ry = 0], i) => { dummy.position.set(x, y, z); dummy.scale.set(sx, sy, sz); dummy.rotation.set(0, ry, 0); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); });
    m.computeBoundingSphere(); group.add(m); return m;
  };
  const sizes = {};
  for (const w of walls) (sizes[w.w + 'x' + w.d] ||= []).push(w);
  for (const list of Object.values(sizes)) instanced(wallGeo(list[0].w, list[0].d), wallMat, list.map(w => [w.x, H / 2, w.z]));
  instanced(unit, baseMat, walls.map(w => [w.x, 0.07, w.z, w.w + 0.05, 0.14, w.d + 0.05]));
  for (const w of walls) {                              // Kollision: waagrechte Kapseln übereinander
    const along = w.w >= w.d, r = Math.min(w.w, w.d) / 2 + 0.03, half = Math.max(0, Math.max(w.w, w.d) / 2 - r);
    for (let y = 0.2; y < H; y += 0.3) addCollider(V(w.x - (along ? half : 0), y, w.z - (along ? 0 : half)), V(w.x + (along ? half : 0), y, w.z + (along ? 0 : half)), r);
  }
  for (let z = -HALF; z <= HALF; z += 0.5) addCollider(V(-HALF, H + 0.3, z), V(HALF, H + 0.3, z), 0.3);   // Decke
  const lim = Math.min(HALF, SIZE);
  for (let y = 0.2; y < H; y += 0.3) for (const s of [-1, 1]) { addCollider(V(-lim, y, s * lim), V(lim, y, s * lim), 0.3); addCollider(V(s * lim, y, -lim), V(s * lim, y, lim), 0.3); }

  // Leuchtflächen (manche flackern, manche sind kaputt)
  const panel = new THREE.PlaneGeometry(1.2, 1.2).rotateX(Math.PI / 2);
  const lit = basic({ color: 0xfffbe0, toneMapped: false }), flick = basic({ color: 0xfffbe0, toneMapped: false }), dead = basic({ color: 0x55523c });
  const flickers = lights.filter(l => l.on && Math.hypot(l.x, l.z) > 8 && rnd() < 0.07);
  instanced(panel, lit, lights.filter(l => l.on && !flickers.includes(l)).map(l => [l.x, H - 0.02, l.z]));
  if (flickers.length) instanced(panel, flick, flickers.map(l => [l.x, H - 0.02, l.z]));
  instanced(panel, dead, lights.filter(l => !l.on).map(l => [l.x, H - 0.02, l.z]));

  // Blender-Requisiten
  const props = { br_chair: [], br_boxes: [], br_door: [], br_outlet: [], br_vent: [], br_sign: [], br_light: lights.map(l => [l.x, H - 0.05, l.z]) };
  for (const w of walls) {
    const along = w.w >= w.d, len = Math.max(w.w, w.d), side = rnd() < 0.5 ? 1 : -1, t = Math.min(w.w, w.d) / 2;
    if (len < 1.5) continue;
    const at = (off, y, slide) => [along ? w.x + slide : w.x + side * (t + off), y, along ? w.z + side * (t + off) : w.z + slide, 1, 1, 1, along ? (side > 0 ? 0 : Math.PI) : side * Math.PI / 2];
    const slide = rnd(-0.3, 0.3) * len, roll = rnd();
    if (roll < 0.4) props.br_outlet.push(at(0.008, 0.38, slide));
    else if (roll < 0.47) props.br_vent.push(at(0.02, rnd() < 0.5 ? 2.85 : 0.45, slide));
    else if (roll < 0.53 && len > 2.5) props.br_door.push(at(0.03, 0, 0));
    if (rnd() < 0.09) props.br_boxes.push(at(0.4, 0, -slide));
    else if (rnd() < 0.08) { const c = at(rnd(0.6, 1.4), 0, -slide); c[6] = rnd(0, 6.3); props.br_chair.push(c); }
  }
  for (let i = 0; i < 7; i++) props.br_sign.push([rnd(-30, 30), 0, rnd(-30, 30), 1, 1, 1, rnd(0, 6.3)]);
  props.br_chair.push([3.2, 0, -6.5, 1, 1, 1, 0.6]); props.br_boxes.push([-5, 0, -8, 1, 1, 1, 0.3]);
  for (const k of ['br_chair', 'br_boxes']) for (const [x, , z] of props[k]) addCollider(V(x, 0.25, z), V(x, 0.45, z), 0.3);
  const propMat = basic({ vertexColors: true }), loader = new GLTFLoader();
  for (const [name, list] of Object.entries(props)) if (list.length) loader.load(`/models/${name}.glb`, gltf => {
    if (!group.parent) return;                        // Map wurde inzwischen gewechselt
    gltf.scene.traverse(o => o.isMesh && instanced(o.geometry, propMat, list));
  });

  // Licht für Gorillas und Monster, gesummte Stimmung
  group.add(new THREE.HemisphereLight(0xfff4c0, 0x5a4a20, 0.9));
  for (let i = 0; i < 12; i++) { const x = rnd(-34, 34), z = rnd(-34, 34); secrets.push(V(x, 1.2, z)); }
  return (t) => {
    const on = Math.sin(t * 23) + Math.sin(t * 7.3) + Math.sin(t * 2.1) > -1.1;
    flick.color.setHex(on ? 0xfffbe0 : 0x6a664a);
  };
}
