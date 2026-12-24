import { startXray, stopXray, updateXray } from './xray.js';
import { creepy, blackout, updateBlackout } from './creepy.js';
import * as THREE from 'three';
import { height, secrets, collide, setMap, MAP } from './world.js';
import { buildRegular, SPAWN } from './regular.js';
import { buildMap, MAPS } from './maps.js';
import { buildScenery } from './scenery.js';
import { createSky } from './sky.js';
import { createPost } from './post.js';
import { quality } from './quality.js';
import { Gorilla, COLORS, HATS } from './gorilla.js';
import { Locomotion } from './physics.js';
import { VRMenu } from './vrmenu.js';
import { buildComputer } from './computer.js';
import { createMining } from './mining.js';
import { buildXmas, canOpen, openDoor } from './xmas.js';
import { makeMonster } from './monster.js';
import { buildBackrooms } from './backrooms.js';
import { SKINS } from './lobby.js';
import { jumpscare, updateScare, headRip, updateBlood } from './scare.js';
import { heartbeat, initAudio, setVolume, sound } from './audio.js';

const $ = s => document.querySelector(s), V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const load = (k, d) => { try { return { ...d, ...JSON.parse(localStorage.getItem(k)) }; } catch { return d; } };
const save = () => { try { localStorage.setItem('bt-set', JSON.stringify(cfg)); localStorage.setItem('bt-me', JSON.stringify(me)); } catch {} };
const cfg = load('bt-set', { music: 0.4, sfx: 0.7, turn: 'snap', arm: 1.2, res: 1, shadows: true, gfx: 'auto', tod: 'cycle' });
const GQ = quality(cfg.gfx);
let deviceKey = localStorage.getItem('bt-key');
if (!deviceKey) localStorage.setItem('bt-key', deviceKey = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join(''));
const me = load('bt-me', { name: '', bananas: 0, color: 0, hat: 0, owned: ['c0', 'c1', 'c2', 'h0'], found: [], doors: [], skin: 0 });

// ---------- Szene ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, GQ.name === 'low' ? 1 : GQ.name === 'ultra' ? 2 : 1.5)); renderer.setSize(innerWidth, innerHeight);
renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor');
renderer.shadowMap.enabled = true; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
let worldGroup = new THREE.Group(), animateWorld = buildScenery(worldGroup, GQ), bananas = [];
scene.add(worldGroup);
const updateSky = createSky(scene, renderer, GQ);
const animateXmas = buildXmas(scene, GQ.name === 'low');
const TIMES = { cycle: null, morning: 0.29, noon: 0.45, evening: 0.73, night: 0.95 };
const rig = new THREE.Group(), camera = new THREE.PerspectiveCamera(80, innerWidth / innerHeight, 0.05, 420);
rig.add(camera); scene.add(rig);
addEventListener('resize', () => { if (renderer.xr.isPresenting) return; camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

const bananaMat = new THREE.MeshStandardMaterial({ color: 0xffc800, metalness: 0.9, roughness: 0.22, emissive: 0xff9000, emissiveIntensity: 0.5 }), bananaGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.09, 6).rotateX(Math.PI / 2);
const post = GQ.post ? createPost(renderer, scene, camera, GQ) : null;
function addBananas() {
  const base = Object.keys(MAPS).indexOf(MAP) * 100;
  bananas = secrets.map((p, i) => { const m = new THREE.Mesh(bananaGeo, bananaMat); m.position.copy(p); m.userData.id = base + i; m.visible = !me.found.includes(base + i); worldGroup.add(m); return m; });
}
// Map zur Laufzeit wechseln (funktioniert auch während VR)
let gameMap = 'forest';                       // Map für die Spielrunden
const mineMap = () => MAP === 'deep' || MAP === 'regular';
function loadMap(id, stay = false) {
  if (id === MAP || !MAPS[id]) return;
  scene.remove(worldGroup);
  worldGroup.traverse(o => {
    o.geometry?.dispose(); o.isInstancedMesh && o.dispose();
    for (const mat of [o.material || []].flat()) {
      for (const v of Object.values(mat)) v?.isTexture && v.dispose();
      for (const t of mat.userData.tex || []) t.dispose();
      for (const u of Object.values(mat.uniforms || {})) u.value?.isTexture && u.value.dispose();
      mat.dispose();
    }
  });
  setMap(id); worldGroup = new THREE.Group(); scene.add(worldGroup);
  if (id !== 'regular') gameMap = id;
  animateWorld = id === 'regular' ? (mining.build(worldGroup, true), buildRegular(worldGroup, GQ)) : id === 'deep' ? (mining.build(worldGroup), () => {}) : id === 'forest' ? buildScenery(worldGroup, GQ) : id === 'backrooms' ? buildBackrooms(worldGroup, GQ) : buildMap(worldGroup, GQ, id, () => { sound('tag'); pulse(1, 500); spawn(); });
  addBananas(); monster = false; out = false; outT = 0; self.look = ''; animateXmas.meOut = false; animateXmas.setMap(id); if (!stay && id !== 'regular' && !room && botMode === 'off') queueMicrotask(goLobby); spawn(); queueMicrotask(refresh); renderer.shadowMap.needsUpdate = true; mapButtons(); computer.place();
  renderer.compileAsync(scene, camera);      // Shader vorab im Hintergrund vorbereiten
}
function chooseMap(id) {
  if (room && room.phase !== 'wait') { $('#msg').textContent = 'Map-Wechsel erst nach der Runde.'; return; }
  room ? send({ t: 'map', map: id }) : loadMap(id);
}
const mapImages = Object.fromEntries(Object.keys(MAPS).map(id => { const i = new Image(); i.src = `/img/${id}.jpg`; i.onload = () => menu.open && drawVR(); return [id, i]; }));
function mapButtons() {
  $('#maps').replaceChildren(...Object.entries(MAPS).map(([id, name]) => {
    const b = button('', () => chooseMap(id), id === MAP ? 'on' : ''), s = document.createElement('span');
    s.textContent = name; b.append(mapImages[id].cloneNode(), s); return b;
  }));
}

const loco = new Locomotion(), menu = new VRMenu(scene);
let self = new Gorilla(scene, '', true); self.figure = -1;
loco.onSlap = (_, speed) => { if (speed > 0.6) { sound('slap', Math.min(1, speed / 4)); pulse(0.4, 30); } };
loco.onBounce = () => { sound('bounce'); pulse(0.8, 80); };
function pulse(i, ms) { for (const s of renderer.xr.getSession()?.inputSources || []) s.gamepad?.hapticActuators?.[0]?.pulse(i, ms)?.catch(() => {}); }
let out = false, outT = 0, lastLeft = -1;      // out: erwischt, wartet in der Lobby
function spawn() {
  if (out) { rig.position.copy(animateXmas.lobbySpawn); rig.rotation.set(0, 0, 0); loco.reset(); if (!renderer.xr.isPresenting) camera.position.set(0, 0.8, 0); return; }
  const reg = MAP === 'regular', x = reg ? SPAWN.x : (Math.random() - 0.5) * 8, z = reg ? SPAWN.z : (Math.random() - 0.5) * 8;
  rig.position.set(x, height(x, z) + 0.1, z); rig.rotation.set(0, 0, 0); loco.reset();
  if (!renderer.xr.isPresenting) camera.position.set(0, 0.8, 0);
}
spawn();
addBananas();

let ws, myId = 0, room = null, queue = [], lastScore = 0;
let botMode = 'off', monster = false, actWas = null;
const bloodRed = new THREE.Color(0xa00008);
const computer = buildComputer(scene, {
  get: () => ({ name: me.name, color: me.color, room: room?.room, turn: { snap: 'in Schritten', smooth: 'fließend', off: 'aus' }[cfg.turn] }),
  setName: n => { me.name = n; $('#name').value = n; save(); send({ t: 'look', key: deviceKey, name: n, color: me.color, hat: me.hat, skin: me.skin }); },
  setColor: ([r, g, b]) => { me.color = 1000 + r * 100 + g * 10 + b; save(); send({ t: 'look', key: deviceKey, color: me.color, hat: me.hat, skin: me.skin }); },
  join: code => join(code),
  setTurn: t => { cfg.turn = t; applySettings(); },
  press: () => { sound('slap', 0.5); pulse(0.3, 25); },
  setMap: id => chooseMap(id), setBots: v => setBots(v), info: () => ({ map: MAP, bots: botMode })
});
computer.place();
const mining = createMining(scene, me, { save, sound, pulse, changed: () => queueMicrotask(refresh) });

// ---------- Netzwerk ----------
const others = new Map();
const send = m => ws?.readyState === 1 && ws.send(JSON.stringify(m));
function connect() {
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`);
  ws.onopen = () => { $('#msg').textContent = 'Mit Server verbunden.'; queue.splice(0).forEach(send); send({ t: 'list' }); };
  ws.onclose = () => { $('#msg').textContent = 'Verbindung verloren – neuer Versuch…'; leftRoom(); setTimeout(connect, 2000); };
  ws.onmessage = e => handle(JSON.parse(e.data));
}
function leftRoom() { others.forEach(o => o.g.dispose()); others.clear(); room = null; myId = 0; refresh(); }
function join(code) {
  me.name = $('#name').value.trim(); save(); initAudio(); clearTimeout(nextRound); leftRoom();
  const m = { t: 'join', key: deviceKey, name: me.name, room: code, map: MAP, priv: $('#priv').checked, color: me.color, hat: me.hat, skin: me.skin };
  ws.readyState === 1 ? send(m) : queue.push(m);
}
function handle(m) {
  if (m.t === 'joined') { out = false; outT = 0; animateXmas.meOut = false; myId = m.id; lastScore = 0; $('#msg').textContent = `Lobby ${m.room} beigetreten.`; spawn(); }
  else if (m.t === 'error') $('#msg').textContent = m.msg;
  else if (m.t === 'list') {
    $('#rooms').replaceChildren(...m.rooms.map(r => button(`${r.code} · ${r.n}/${r.max} · ${r.phase === 'wait' ? 'wartet' : 'läuft'}`, () => join(r.code))));
    if (!m.rooms.length) $('#rooms').textContent = 'Noch keine – erstelle eine!';
  } else if (m.t === 'state' && myId) {
    room = m;
    loadMap(m.map);
    for (const p of m.players) {
      if (p.id === myId) {
        if (p.score > lastScore) { me.bananas += p.score - lastScore; save(); }
        lastScore = p.score; continue;
      }
      let o = others.get(p.id);
      if (!o) others.set(p.id, o = { g: new Gorilla(scene, p.name), cur: null, to: null, handY: [0, 0] });
      if (o.info && o.info.name !== p.name) { o.g.dispose(); o.g = new Gorilla(scene, p.name); o.monster = false; }
      o.info = p;
      if (o.monster && (!p.inf || o.skin !== p.skin)) { o.g.dispose(); o.g = new Gorilla(scene, p.name); o.monster = false; }
      if (!o.monster) o.g.setLook(p.color, p.hat, p.inf);
      if (p.inf && !o.monster) { makeMonster(o.g, p.skin); o.monster = true; o.skin = p.skin; for (const q of [o.g.head, o.g.body, ...o.g.hands]) q.scale.setScalar(1.3); }
    }
    refresh(); computer.draw();
  } else if (m.t === 'gone') { others.get(m.id)?.g.dispose(); others.delete(m.id); }
  else if (m.t === 'poses') {
    for (const [id, a] of m.p) {
      const o = others.get(id); if (!o) continue;
      o.to = [0, 7, 14].map(i => ({ p: V().fromArray(a, i), q: Q().fromArray(a, i + 3).normalize() }));
      o.cur ||= o.to.map(t => ({ p: t.p.clone(), q: t.q.clone() }));
    }
  } else if (m.t === 'event') {
    if (m.k === 'tag') {
      const o = others.get(m.id);
      if (o) { animateXmas.netRip(o.g, m.part); o.hideT = 2; }      // kurz weg, dann als Monster zurück
      else if (m.id === myId) headRip(camera); sound('tag', m.id === myId || m.by === myId ? 1 : 0.4); if (m.id === myId || m.by === myId) pulse(1, 300); }
    else sound(m.k);
  }
}

// ---------- UI ----------
function button(text, fn, cls) { const b = document.createElement('button'); b.textContent = text; b.onclick = fn; if (cls) b.className = cls; return b; }
const mine = () => room?.players.find(p => p.id === myId);
const fmt = t => `${t / 60 | 0}:${String(t % 60).padStart(2, '0')}`;
const ranking = () => room ? [...room.players].sort((a, b) => b.score - a.score) : [];
function statusLine() {
  if (result) return result;
  const clockText = !room && matchT > 0 ? `⏱ ${fmt(Math.ceil(matchT))} · ` : '';
  return clockText + modeLine();
}
function modeLine() {
  if (out && !room && botMode === 'off') return '🚪 Lobby: Spring hoch und berühre eine Tafel · Monster-Raum links';
  if (botMode === 'infect' && !monster) return `🧟 Monster ${animateXmas.bots.filter(n => n.isMonster).length} · Überlebende ${(animateXmas.left ?? 0) + 1}`;
  if (botMode === 'shift' && !room) {
    const n = animateXmas.left ?? 0;
    return out ? `💀 Du bist in der Lobby · ${n} leben noch` : monster ? `👹 Du bist der Shapeshifter · noch ${n}` : `Shapeshifter ist unter euch! ${n} Gorillas leben`;
  }
  if (botTime > 0) return `${MODES[botMode]}: noch ${Math.ceil(botTime)} s${botMode === 'hunt' ? ` · ${score} Köpfe` : ' · nicht erwischen lassen!'}`;
  if (monster) return botMode === 'infect' ? `👹 MONSTER – noch ${animateXmas.left ?? 0}: Kopf abreißen oder halbieren (F / H)` : '👹 DU BIST EIN MONSTER';
  if (botMode !== 'off' && !room) return `${MODES[botMode]}: LAUF WEG!`;
  if (!room) return 'Freies Erkunden – tritt einer Lobby bei';
  const p = mine(), time = room.phase === 'wait' ? `${room.players.length} Spieler` : fmt(room.time);
  return `${room.room} · ${time} · ${room.phase === 'play' ? (p?.inf ? '🧟 FANGE SIE!' : '🏃 FLIEH!') : room.msg}`;
}
function refresh() {
  const rank = ranking().map((p, i) => `${i + 1}. ${p.inf ? '🧟' : '🦍'} ${p.name}  ${p.score}`);
  $('#status').textContent = (mineMap() ? mining.info() + '\n' : '') + statusLine() + (room?.phase === 'play' ? `\n${room.msg}` : '');
  $('#board').textContent = rank.join('\n');
  $('#roomInfo').textContent = room ? `In Lobby ${room.room}: ${room.players.map(p => p.name).join(', ')}` : 'Nicht in einer Lobby.';
  $('#startBtn').disabled = !(room?.phase === 'wait' && room.players.length >= 2);
  $('#leaveBtn').disabled = !room;
  $('#bananas').textContent = me.bananas;
  menu.drawHud([...(mineMap() ? [mining.info()] : []), statusLine(), room?.msg && room.phase === 'play' ? room.msg : '', ...rank.slice(0, 4)]);
  if (menu.open) drawVR();
}
function item(kind, i) {
  const list = kind === 'c' ? COLORS : HATS, price = list[i].at(-1), id = kind + i, key = kind === 'c' ? 'color' : 'hat';
  const owned = me.owned.includes(id);
  return {
    label: `${list[i][0]} ${me[key] === i ? '✔' : owned ? '' : price === 999 ? '🎄' : `🔩${price}`}`, on: me[key] === i,
    action() {
      if (!me.owned.includes(id)) { if (price === 999 || me.bananas < price) return; me.bananas -= price; me.owned.push(id); sound('coin'); }
      me[key] = i; save(); send({ t: 'look', key: deviceKey, color: me.color, hat: me.hat, skin: me.skin }); shop(); refresh();
    }
  };
}
const items = () => [...COLORS.map((_, i) => item('c', i)), ...HATS.map((_, i) => item('h', i))];
function shop() {
  $('#items').replaceChildren(...items().map(it => button(it.label, it.action, it.on ? 'on' : '')));
  $('#bananas').textContent = me.bananas;
}
function door(n) {
  const text = openDoor(me, n); if (!text) return;
  save(); sound('coin'); calendar(); shop(); refresh(); $('#gift').textContent = text;
}
function calendar() {
  const order = [7, 19, 3, 12, 24, 1, 15, 9, 22, 5, 17, 11, 2, 20, 14, 6, 23, 10, 18, 4, 16, 8, 21, 13];
  $('#doors').replaceChildren(...order.map(n => {
    const open = me.doors.includes(n), b = button(open ? '🎁' : n, () => door(n), open ? 'open' : canOpen(n) ? 'ready' : '');
    b.disabled = open || !canOpen(n); return b;
  }));
}
const nextDoor = () => Array.from({ length: 24 }, (_, i) => i + 1).find(n => !me.doors.includes(n) && canOpen(n));
let vrPage = 'main';
function drawVR() {
  const go = p => () => { vrPage = p; drawVR(); }, set = (k, v) => () => { cfg[k] = v; applySettings(); drawVR(); };
  const back = { label: '← Zurück', action: go('main') };
  if (vrPage === 'shop') return menu.draw(`Shop · 🔩 ${me.bananas}`, [...items(), back]);
  if (vrPage === 'set') return menu.draw('Einstellungen', [
    { label: `Musik ${Math.round(cfg.music * 100)}%`, action: set('music', (Math.round(cfg.music * 5) + 1) % 6 / 5) },
    { label: `Effekte ${Math.round(cfg.sfx * 100)}%`, action: set('sfx', (Math.round(cfg.sfx * 5) + 1) % 6 / 5) },
    { label: `Drehen: ${cfg.turn}`, action: set('turn', { snap: 'smooth', smooth: 'off', off: 'snap' }[cfg.turn]) },
    { label: `Arme ×${(+cfg.arm).toFixed(1)}`, action: set('arm', cfg.arm >= 1.55 ? 0.9 : +cfg.arm + 0.1) },
    { label: `Schatten: ${cfg.shadows ? 'an' : 'aus'}`, action: set('shadows', !cfg.shadows) },
    { label: `Zeit: ${{ cycle: 'Wechsel', morning: 'Morgen', noon: 'Mittag', evening: 'Abend', night: 'Nacht' }[cfg.tod]}`, action: set('tod', { cycle: 'morning', morning: 'noon', noon: 'evening', evening: 'night', night: 'cycle' }[cfg.tod]) }, back]);
  menu.draw(`BANANA TAG\n${statusLine()}${ranking().length ? '\n' + ranking().slice(0, 3).map(p => `${p.name} ${p.score}`).join('  ·  ') : ''}`, [
    ...Object.entries(MAPS).map(([id, name]) => ({ label: name, img: mapImages[id], on: id === MAP, action: () => { chooseMap(id); drawVR(); } })),
    { label: '▶  Schnellspiel', primary: true, action: () => join('') },
    { label: 'Runde starten', on: room?.phase === 'wait' && room.players.length >= 2, action: () => send({ t: 'start' }) },
    { label: `Bots: ${MODES[botMode]}`, action: () => { setBots({ off: 'infect', infect: 'shift', shift: 'hunt', hunt: 'survive', survive: 'one', one: 'off' }[botMode]); drawVR(); } },
    { label: 'Shop', action: go('shop') }, { label: 'Einstellungen', action: go('set') }, { label: 'Zum Start', action: () => { if (botMode === 'off' && !room) goHome(); else spawn(); } },
    { label: '🏠 Wahl-Lobby', action: () => { if (!room) { setBots('off'); goLobby(); menu.show(false); } } },
    { label: nextDoor() ? `🎄 Türchen ${nextDoor()}` : '🎄 Alles offen', action: () => { if (nextDoor()) door(nextDoor()); drawVR(); } },
    { label: 'Lobby verlassen', action: () => { send({ t: 'leave' }); leftRoom(); } },
    { label: 'VR beenden', action: () => renderer.xr.getSession()?.end() },
    { label: '✕ Schließen', action: () => menu.show(false) }]);
}
let shadowsOn = true;
function applySettings() {
  setVolume(+cfg.sfx, +cfg.music);
  if (shadowsOn !== !!cfg.shadows) { shadowsOn = !!cfg.shadows; scene.traverse(o => { if (o.isDirectionalLight && o.shadow.camera.far === 220) o.castShadow = shadowsOn; }); }
  renderer.shadowMap.needsUpdate = true;
  save();
  document.querySelectorAll('[data-set]').forEach(el => el[el.type === 'checkbox' ? 'checked' : 'value'] = cfg[el.dataset.set]);
}
document.querySelectorAll('[data-set]').forEach(el => el.oninput = () => {
  const k = el.dataset.set; cfg[k] = el.type === 'checkbox' ? el.checked : ['turn', 'gfx', 'tod'].includes(k) ? el.value : +el.value; applySettings();
  if (k === 'gfx') location.reload();                        // Welt wird mit neuer Stufe aufgebaut
});
document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => {
  document.querySelectorAll('[data-tab]').forEach(x => x.classList.toggle('on', x === b));
  document.querySelectorAll('#menu section').forEach(s => s.hidden = s.id !== b.dataset.tab);
  if (b.dataset.tab === 'lobby') send({ t: 'list' });
  if (b.dataset.tab === 'shop') shop();
  if (b.dataset.tab === 'advent') calendar();
});
setInterval(() => { if (!$('#lobby').hidden && !$('#menu').hidden) send({ t: 'list' }); }, 3000);
const showMenu = on => { $('#menu').hidden = !on; $('#hud').hidden = on; if (on) document.exitPointerLock?.(); };
$('#name').value = me.name;
$('#playBtn').onclick = () => { initAudio(); showMenu(false); renderer.domElement.requestPointerLock?.()?.catch?.(() => {}); };
$('#joinBtn').onclick = () => join($('#code').value.trim());
$('#lobbyBtn').onclick = () => { if (room) { $('#msg').textContent = 'Erst die Online-Lobby verlassen.'; return; } initAudio(); setBots('off'); goLobby(); showMenu(false); };
$('#startBtn').onclick = () => { send({ t: 'start' }); showMenu(false); };
$('#leaveBtn').onclick = () => { send({ t: 'leave' }); leftRoom(); };
$('#menuBtn').onclick = () => showMenu(true);

addEventListener('mousedown', () => { if (!document.pointerLockElement) return; computer.click(camera); if (mineMap()) mining.click(camera); });

// ---------- VR ----------
const xrOK = await navigator.xr?.isSessionSupported('immersive-vr').catch(() => false);
$('#vrBtn').textContent = xrOK ? '🥽 VR starten' : isSecureContext ? 'Kein VR-Headset gefunden' : 'VR benötigt HTTPS';
$('#vrBtn').disabled = !xrOK;
$('#vrBtn').onclick = async () => {
  initAudio(); me.name = $('#name').value.trim(); save();
  renderer.xr.setFramebufferScaleFactor(+cfg.res);
  try {
    const s = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'], optionalFeatures: ['hand-tracking', 'bounded-floor'] });
    await renderer.xr.setSession(s);
    renderer.xr.setFoveation(1); s.updateTargetFrameRate?.(72)?.catch(() => {});
    showMenu(false); $('#hud').hidden = true; camera.position.set(0, 0, 0); loco.reset();
    s.addEventListener('end', () => { menu.show(false); menu.hud.mesh.visible = false; camera.position.set(0, 0.8, 0); camera.rotation.set(0, 0, 0); loco.reset(); showMenu(true); });
  } catch (e) { $('#msg').textContent = 'VR-Start fehlgeschlagen: ' + e.message; }
};

const controllers = [0, 1].map(i => { const c = { ray: renderer.xr.getController(i), grip: renderer.xr.getControllerGrip(i), hand: renderer.xr.getHand(i), src: null, prev: {} }; rig.add(c.ray, c.grip, c.hand); c.ray.addEventListener('connected', e => c.src = e.data); c.ray.addEventListener('disconnected', () => c.src = null); return c; });
const sides = () => ['left', 'right'].map(h => controllers.find(c => c.src?.handedness === h));

// Liest Controller bzw. Handtracking: Weltposition, Orientierung, Greifen, Tasten
function readHand(c) {
  const t = { p: V(), q: Q(), grip: false, valid: false, menu: false, click: false, stick: 0 };
  if (!c) return t;
  if (c.src.hand) {
    const j = c.hand.joints, wrist = j?.['wrist'], mid = j?.['middle-finger-metacarpal'];
    if (!wrist || !c.hand.visible) return t;
    (mid || wrist).getWorldPosition(t.p); wrist.getWorldQuaternion(t.q); t.valid = true;
    const w = wrist.getWorldPosition(V()), tip = n => j[n]?.getWorldPosition(V());
    const curled = ['middle', 'ring', 'pinky'].filter(f => (tip(`${f}-finger-tip`)?.distanceTo(w) ?? 1) < 0.095).length;
    const pinch = tip('index-finger-tip')?.distanceTo(tip('thumb-tip') || w) < 0.025;
    t.grip = curled >= 2;
    t.click = pinch && !c.prev.pinch; c.prev.pinch = pinch;
    const palmUp = V().set(0, -1, 0).applyQuaternion(t.q).y > 0.8;          // Handfläche hoch + Pinch = Menü
    t.menu = t.click && palmUp && c.src.handedness === 'left';
  } else {
    c.grip.getWorldPosition(t.p); c.grip.getWorldQuaternion(t.q); t.valid = c.grip.visible;
    const pad = c.src.gamepad, b = i => !!pad?.buttons[i]?.pressed;
    t.grip = b(1); t.click = b(0) && !c.prev.trig; t.menu = b(5) && !c.prev.menu; t.hi = b(4) && !c.prev.hi;
    c.prev = { trig: b(0), menu: b(5), hi: b(4) }; t.stick = pad?.axes[2] || 0;
  }
  return t;
}
function turn(angle, head) {
  const up = V().set(0, 1, 0);
  rig.position.sub(head).applyAxisAngle(up, angle).add(head); rig.rotation.y += angle;
  loco.vel.applyAxisAngle(up, angle); loco.hands.forEach(h => h.ready = h.touching = false); loco.hist = [];
  rig.updateMatrixWorld(true);
}
let stickUsed = false, fWas = false, hi = false, botError = null, use = false;
addEventListener('keydown', e => { if (e.repeat || !$('#menu').hidden) return; if (e.code === 'KeyE') use = true; if (e.code === 'KeyT') animateXmas.grabKey = true; });
addEventListener('keydown', e => { if (e.code === 'KeyG' && !e.repeat && $('#menu').hidden) hi = true; });
const grips = [false, false], fingers = [[0, 0], [0, 0]];
let beat = 0;
let nextRound = 0, clearResult = 0;
function setBots(v) { if (v !== 'off' && MAP === 'regular' && !room) loadMap(gameMap, true); clearTimeout(nextRound); clearTimeout(clearResult); const wasOut = out; out = false; outT = 0; botMode = v; monster = false; score = 0; result = ''; botTime = v === 'hunt' || v === 'survive' ? 240 : 0; matchT = v === 'off' ? 0 : 240; shownSec = -1; stopXray(); animateXmas.setMode(v); if (v === 'off' && !room) goLobby(); else if (wasOut) spawn(); document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === v)); refresh(); }
const MODES = { off: 'Friedlich', infect: 'Infektion', shift: 'Shapeshifter', hunt: 'Kopfjagd', survive: 'Überleben', one: '1 Monster' };
let botTime = 0, score = 0, result = '';
let matchT = 0, shownSec = -1;
const countEl = Object.assign(document.createElement('div'), { id: 'count' }); document.body.append(countEl);
// Countdown und Röntgenblick (Bot-Runde oder Online-Runde)
function matchClock(dt, running) {
  const online = room?.phase === 'play';
  if (matchT > 0 && running && !room) matchT -= dt;
  const t = online ? room.time : !room && matchT > 0 ? Math.ceil(matchT) : -1;
  if (t !== shownSec) {
    shownSec = t;
    countEl.textContent = t >= 0 ? `⏱ ${fmt(t)}` : '';
    countEl.classList.toggle('last', t >= 0 && t <= 10);
    if (t === 180 || t === 120 || t === 60) { startXray(8); sound('tag'); }
    if (t > 0 && t <= 10) sound('coin', 0.5);
    refresh();
  }
  if (!room && botMode === 'infect' && matchT < 0) { matchT = 0; endRound('Zeit um: Die Überlebenden gewinnen!'); }
  if (!room && botMode === 'one' && matchT < 0) { matchT = 0; endRound('Zeit um: Überlebt!'); }
  const heads = online ? [...others.values()].filter(o => o.cur && !o.info?.inf).map(o => o.cur[0].p)
    : animateXmas.bots.filter(n => !n.isMonster && !n.disguised && !n.dead && n.out === undefined && n.pos).map(n => n.head);
  updateXray(dt, scene, heads);
}
// Monster-Figur: gilt, wenn du selbst zum Monster wirst
function chooseSkin(i) {
  me.skin = i; save(); animateXmas.selectSkin(i);
  send({ t: 'look', key: deviceKey, color: me.color, hat: me.hat, skin: i });
  result = `Deine Monster-Figur: ${SKINS[i]}`; refresh(); clearTimeout(clearResult); clearResult = setTimeout(() => { result = ''; refresh(); }, 4000);
}
// Zurück in die Regular-Welt
function goHome() {
  out = false; outT = 0; animateXmas.meOut = false;
  if (MAP === 'regular') spawn(); else loadMap('regular');
  refresh();
}
// In die Wahl-Lobby (nur ohne Online-Runde)
function goLobby() {
  if (room) return;
  out = true; outT = 0; monster = false; self.look = ''; animateXmas.meOut = true; animateXmas.openLobby(); spawn(); refresh();
}
function endRound(text) { setBots('off'); goLobby(); result = text; refresh(); clearResult = setTimeout(() => { result = ''; refresh(); }, 6000); }
document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => setBots(b.dataset.mode));

// ---------- Flachbild-Steuerung ----------
const keys = {}; let yaw = 0, pitch = 0;
addEventListener('keydown', e => { keys[e.code] = true; if (e.code === 'Escape') showMenu(true); });
addEventListener('keyup', e => keys[e.code] = false);
addEventListener('mousemove', e => { if (document.pointerLockElement) { yaw -= e.movementX * 0.0025; pitch = THREE.MathUtils.clamp(pitch - e.movementY * 0.0025, -1.4, 1.4); } });
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && !renderer.xr.isPresenting) { showMenu(true); for (const k in keys) keys[k] = false; } });
renderer.domElement.onclick = () => { if ($('#menu').hidden) renderer.domElement.requestPointerLock?.()?.catch?.(() => {}); };
function desktop(dt, head) {
  camera.rotation.set(pitch, yaw, 0, 'YXZ');
  const f = V().set(-Math.sin(yaw), 0, -Math.cos(yaw)), r = V().set(-f.z, 0, f.x), m = V();
  if (keys.KeyW) m.add(f); if (keys.KeyS) m.sub(f); if (keys.KeyD) m.add(r); if (keys.KeyA) m.sub(r);
  m.normalize().multiplyScalar(4.2);
  const k = Math.min(1, dt * (loco.grounded ? 10 : 2));
  if (loco.grounded || m.lengthSq()) { loco.vel.x += (m.x - loco.vel.x) * k; loco.vel.z += (m.z - loco.vel.z) * k; }
  if (keys.Space && loco.grounded) { loco.vel.y = 4.8; sound('slap'); }
  // Klettern: Fläche vor oder unter dem Spieler greifen
  const probe = head.clone().addScaledVector(f, 0.35); probe.y -= 0.3;
  if (keys.ShiftLeft && collidesAt(probe)) loco.vel.set(m.x * 0.3, keys.KeyS ? -2.5 : keys.KeyW || keys.Space ? 2.8 : 0.16, m.z * 0.3);
  loco.grounded = false;
  loco.vel.y -= 9.81 * dt;
  loco.moveBody(rig, head, loco.vel.clone().multiplyScalar(dt));
  loco.swim(dt, head, []);   // PC: im Teich treiben, mit WASD schwimmen
  loco.bounce(head);
}
const tmpN = V(), collidesAt = p => !!collide(p, 0.3, tmpN);

// ---------- Hauptschleife ----------
const clock = new THREE.Timer();
let netT = 0, tagT = 0;
// Online-Fangen: Kopf packen und wegziehen, oder Körper mit beiden Händen auseinanderziehen. PC: F / H
const netHeld = [null, null], netWas = [false, false];
let netKeys = [false, false];
function netCatch(xr) {
  const on = room?.phase === 'play' && mine()?.inf;
  const prey = on ? [...others].filter(([, o]) => o.cur && !o.info?.inf && !(o.hideT > 0)) : [];
  const chest = o => o.cur[0].p.clone().setY(o.cur[0].p.y - 0.35);
  const rip = (id, part) => { if (tagT <= 0) { send({ t: 'tag', id, part }); tagT = 0.5; pulse(0, 250); pulse(1, 250); } netHeld.fill(null); };
  pose.forEach((h, i) => {
    const grip = xr && grips[i], pressed = grip && !netWas[i]; netWas[i] = grip;
    if (!grip) netHeld[i] = null;
    if (pressed) for (const [id, o] of prey) {
      if (h.p.distanceTo(o.cur[0].p) < 0.4) netHeld[i] = { id, part: 'head', at: h.p.clone() };
      else if (h.p.distanceTo(chest(o)) < 0.45) netHeld[i] = { id, part: 'half' };
    }
    const g = netHeld[i]; if (!g || !prey.some(([id]) => id === g.id)) return;
    if (g.part === 'head') { if (h.p.distanceTo(g.at) > 0.45) rip(g.id, 'head'); }
    else if (netHeld[1 - i]?.id === g.id && netHeld[1 - i].part === 'half' && h.p.distanceTo(pose[1 - i].p) > 0.85) rip(g.id, 'half');
  });
  const now = [!!keys.KeyF, !!keys.KeyH], key = now[0] && !netKeys[0] ? 'head' : now[1] && !netKeys[1] ? 'half' : null; netKeys = now;
  if (!xr && key && $('#menu').hidden) {
    const dir = camera.getWorldDirection(V());
    const hit = prey.find(([, o]) => o.cur[0].p.distanceTo(head) < 1.6 && o.cur[0].p.clone().sub(head).normalize().dot(dir) > 0.85);
    if (hit) rip(hit[0], key);
  }
}
const head = V(), headQ = Q(), pose = [0, 1].map(() => ({ p: V(), q: Q() }));
renderer.setAnimationLoop(time => {
  clock.update(time);
  const dt = Math.min(clock.getDelta(), 1 / 30) || 1 / 72, xr = renderer.xr.isPresenting;
  rig.updateMatrixWorld(true);
  if (xr) renderer.xr.updateCamera(camera);
  camera.getWorldPosition(head); camera.getWorldQuaternion(headQ);

  if (xr) {
    const src = sides(), input = src.map(readHand);
    const stick = input[1].stick;
    if (cfg.turn === 'smooth' && Math.abs(stick) > 0.2) turn(-stick * 2 * dt, head);
    if (cfg.turn === 'snap') { if (Math.abs(stick) > 0.7 && !stickUsed) { turn(-Math.sign(stick) * Math.PI / 4, head); stickUsed = true; } else if (Math.abs(stick) < 0.3) stickUsed = false; }
    if ((input[0].menu || input[1].menu) && (menu.open || botMode !== 'off' || computer.near(head))) { vrPage = 'main'; menu.show(!menu.open, head, headQ); if (menu.open) drawVR(); }
    if (menu.open && src[1]) menu.point(src[1].ray.getWorldPosition(V()), V().set(0, 0, -1).applyQuaternion(src[1].ray.getWorldQuaternion(Q())), input[1].click);
    input.forEach((t, i) => grips[i] = t.valid && t.grip && !menu.open);
    if (!menu.open && input.some(t => t.hi)) use = true;
    loco.update(dt, rig, head, input, +cfg.arm * (monster || mine()?.inf ? 1.3 : 1));
    input.forEach((t, i) => {
      const h = loco.hands[i];
      if (t.valid && h.ready) { pose[i].p.copy(h.pos); pose[i].q.copy(t.q); }
      else { pose[i].p.set(i ? 0.3 : -0.3, -0.55, -0.15).applyQuaternion(headQ).add(head); pose[i].q.copy(headQ); }
    });
    // HUD am linken Handgelenk
    const hud = menu.hud.mesh; hud.visible = input[0].valid && !menu.open; hud.scale.setScalar(0.7);
    hud.position.copy(pose[0].p).y += 0.18; hud.lookAt(head);
  } else {
    if ($('#menu').hidden) desktop(dt, head); else loco.vel.set(0, 0, 0);
    pose.forEach((h, i) => {
      const reach = keys[`Key${i ? 'E' : 'Q'}`] || monster || (room?.phase === 'play' && mine()?.inf) ? -0.65 : -0.42;
      h.p.set(i ? 0.28 : -0.28, -0.32 + Math.sin(time / 150 + i * 3) * 0.04 * Math.min(1, Math.hypot(loco.vel.x, loco.vel.z)), reach).applyQuaternion(headQ).add(head); h.q.copy(headQ);
    });
  }
  if (head.y < -10) spawn();
  rig.updateMatrixWorld(true);
  // Als Monster trägst du deine Figur (ohne Kopf, sonst verdeckt er die Sicht)
  const skin = monster || mine()?.inf ? me.skin : -1;
  if (skin !== self.figure) {
    self.dispose(); self = new Gorilla(scene, '', true); self.figure = skin;
    if (skin >= 0) {
      const own = self.hands.map(h => [...h.children]); makeMonster(self, skin); self.head.visible = false;
      if (self.legs) self.hands.forEach((h, i) => { h.clear(); h.add(...own[i]); h.visible = true; });   // Spinne: Affenhände behalten
    }
  }
  if (skin < 0) self.setLook(me.color, me.hat, false);
  self.update(head, headQ, pose);
  let n = 0;
  for (const src of renderer.xr.getSession()?.inputSources || []) if (src.gamepad) {
    const i = src.handedness === 'right' ? 1 : 0; fingers[i] = [src.gamepad.buttons[0]?.value || 0, src.gamepad.buttons[1]?.value || 0]; n++;
  }
  for (let i = 0; i < 2; i++) self.curl(i, ...(n ? fingers[i] : [0, 0]));
  if (xr ? !menu.open : $('#menu').hidden) computer.touch(dt, pose);
  mining.update(MAP === 'deep' || (MAP === 'regular' && head.z < 21 && !out), dt, head, headQ, pose, grips, xr, rig, loco);

  // Andere Spieler interpolieren und Fangen prüfen
  const k = 1 - Math.exp(-dt * 18); tagT -= dt;
  for (const [id, o] of others) {
    o.hideT -= dt; o.g.root.visible = !!o.cur && !(o.hideT > 0); if (!o.cur) continue;
    o.cur.forEach((c, i) => { c.p.lerp(o.to[i].p, k); c.q.slerp(o.to[i].q, k); });
    o.g.update(o.cur[0].p, o.cur[0].q, o.cur.slice(1));
    [1, 2].forEach((i, s) => {   // Schlaggeräusche der anderen, abstandsabhängig
      const y = o.cur[i].p.y, dy = (y - o.handY[s]) / dt;
      if (dy > -0.1 && o.vy?.[s] < -1.2) sound('slap', 0.5 - head.distanceTo(o.cur[i].p) / 30);
      (o.vy ||= [0, 0])[s] = dy; o.handY[s] = y;
    });
  }
  netCatch(xr);
  // Goldene Bolts
  bananas.forEach(b => {
    if (!b.visible) return;
    b.rotation.y += dt * 2;
    const i = b.userData.id;
    if (b.position.distanceTo(head) < 0.8 || pose.some(h => h.p.distanceTo(b.position) < 0.35)) { b.visible = false; me.found.push(i); me.bananas += 50; save(); sound('coin'); refresh(); }
  });
  netT += dt;
  if (myId && netT > 0.05) { netT = 0; send({ t: 'pose', p: [{ p: head, q: headQ }, ...pose].flatMap(h => [...h.p.toArray(), ...h.q.toArray()].map(v => +v.toFixed(3))) }); }
  const eye = camera.getWorldPosition(V());
  updateSky(eye, TIMES[cfg.tod]); animateWorld(time / 1000, eye, dt);
  const look = { forest: [null, 18, 135], mine: [0.765, 6, 48], frost: [0.36, 24, 130], swamp: [0.74, 4, 46], deep: [0.95, 10, 60], backrooms: [0.5, 10, 55], regular: [null, 30, 150] }[MAP];
  if (look[0] && cfg.tod === 'cycle') updateSky(eye, look[0]);
  scene.fog.near = look[1]; scene.fog.far = look[2]; if (MAP === 'backrooms') scene.fog.color.set(0x8f8040);
  if (out) { scene.fog.near = 200; scene.fog.far = 400; }   // kein Map-Nebel in der Lobby
   renderer.toneMappingExposure = MAP === 'frost' ? 0.78 : 1.05; const f = !xr && $('#menu').hidden && !!keys.KeyF;
  const aim = f && !fWas ? camera.getWorldDirection(V()) : null; fWas = f;
  animateXmas.forward = camera.getWorldDirection(V()); animateXmas.vr = xr;
  const act = !xr && $('#menu').hidden ? (keys.KeyR ? 'arm' : keys.KeyH ? 'half' : null) : null;   // R = Arm, H = halbieren
  if (act && act !== actWas) animateXmas.action = act;
  actWas = act;
  animateXmas.infected = monster || !!mine()?.inf;
  animateXmas.noKill = room?.phase === 'play' || mineMap();
  let kills = 0;
  try { kills = animateXmas(time / 1000, dt, eye, pose.map((h, i) => ({ p: h.p, grip: xr && grips[i] })), aim, hi, use); }
  catch (e) { if (!botError) console.error('Bot-Fehler', botError = e); }      // Spiel läuft weiter
  hi = use = false;
  if (animateXmas.swap !== undefined) {      // Shapeshifter: das Spiel bestimmt, ob du das Monster bist
    monster = animateXmas.swap; animateXmas.swap = undefined; self.look = ''; sound(monster ? 'growl' : 'tag'); pulse(1, 500); refresh();
  }
  if (animateXmas.buzz) pulse(0.9, 200);
  if (animateXmas.ripped) { animateXmas.ripped = false; pulse(1, 250); refresh(); }
  animateXmas.bloody = Math.max(0, (animateXmas.bloody || 0) - dt);      // blutige Hände
  self.handMat.color.setHex(0x4a3a36).lerp(bloodRed, Math.min(1, animateXmas.bloody / 10));
  const attacker = animateXmas.reveal || (animateXmas.caught && !monster ? animateXmas.by : null);
  if (attacker) { const face = attacker.g.head.clone(); blackout(() => jumpscare(camera, face)); pulse(1, 900); if (animateXmas.caught) headRip(camera); }
  updateScare(dt); updateBlood(dt);
  if (botTime > 0 && (xr || $('#menu').hidden)) {
    const before = Math.ceil(botTime); botTime -= dt; score += kills;
    if (animateXmas.caught) endRound(`Erwischt! ${botMode === 'hunt' ? `${score} Köpfe` : 'Versuch es nochmal.'}`);
    else if (botTime <= 0) endRound(botMode === 'hunt' ? `Zeit um: ${score} Köpfe!` : 'Überlebt! Gut gemacht.');
    else if (Math.ceil(botTime) !== before || kills) refresh();
  } else if (animateXmas.caught && !monster && botMode === 'shift') {
    if (!animateXmas.meOut) { animateXmas.meOut = true; outT = 1.5; }     // erst der Schreck, dann in die Lobby
  } else if (animateXmas.caught && !monster && botMode === 'one') { endRound('Erwischt! Das Monster gewinnt.');
  } else if (animateXmas.caught && !monster && !botTime) { monster = true; sound('tag'); pulse(1, 500); refresh(); }
  if (outT > 0 && (outT -= dt) <= 0) { out = true; spawn(); refresh(); }
  if (out && !room) {                                    // Modus wählen durch Draufspringen
    const choice = animateXmas.lobby(dt, head, loco.vel.y);
    if (choice?.startsWith('skin:')) { pulse(1, 200); chooseSkin(+choice.slice(5)); }
    if (botMode === 'off') {
      if (animateXmas.touchBoard(pose, head, loco.vel.y)) pulse(1, 250);
      const winner = animateXmas.takeVote(); if (winner) { pulse(1, 400); setBots(winner); }
    }
  }
  if (botMode === 'shift') {
    if (animateXmas.left !== lastLeft) { lastLeft = animateXmas.left; refresh(); }
    if (animateXmas.over && !result) {
      endRound(animateXmas.over === 'shifter' ? 'Der Shapeshifter hat alle erwischt!' : 'Die Gorillas haben überlebt!');
    }
  }
  if (animateXmas.bites) { pulse(1, 300); refresh(); }
  if (botMode === 'infect' && monster && animateXmas.left === 0) {   // alle gefangen: neue Runde
    endRound('Alle sind jetzt Monster!');
  }
  const big = monster || !!mine()?.inf;
  self.hands.forEach(h => h.scale.setScalar(big ? 1.5 : 1));
  self.arms.forEach(a => a.slice(0, 2).forEach(b => b.scale.x = b.scale.z = big ? 0.13 : 0.1));
  if (kills) { me.bananas += kills * 5; save(); pulse(1, 150); refresh(); }
  // Grusel: dunkel, flackernd, Herzschlag je näher das Monster ist
  const fear = botMode === 'off' || monster ? 0 : Math.max(0, 1 - (animateXmas.danger ?? 99) / 14);
  renderer.toneMappingExposure = botMode === 'off' || out ? (MAP === 'frost' ? 0.78 : 1.05) : 0.55 - fear * 0.15 + (Math.random() < fear * 0.08 ? 0.35 : 0);
  if (fear > 0 && (beat -= dt) <= 0) { heartbeat(0.3 + fear); beat = 1.1 - fear * 0.75; }
  matchClock(dt, xr || $('#menu').hidden); creepy(dt, time / 1000, animateXmas.bots, eye); updateBlackout(dt, renderer);
  if (post && !xr) post.render(); else renderer.render(scene, camera);
});

animateXmas.selectSkin(me.skin || 0); mapButtons(); applySettings(); goHome(); computer.place(); connect(); refresh(); shop(); calendar();
setTimeout(() => $('#loading').classList.add('done'), 4500);
setTimeout(() => $('#loading').remove(), 5300);
window.game = { bots: animateXmas.bots, renderer, cfg, rig, loco, head, others, get room() { return room; } };   // Debug
