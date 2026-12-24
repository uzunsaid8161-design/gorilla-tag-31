// Bots untereinander: quatschen, High Five, zusammen tanzen, Fangen spielen
import * as THREE from 'three';
import { height } from './world.js';
import { emote } from './emotes.js';

const UP = new THREE.Vector3(0, 1, 0);
const TYPES = ['chat', 'five', 'dance', 'tag', 'tag'];
const DIST = (a, b) => Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z);

export function stopSocial(n) {
  const s = n.social; if (!s) return;
  for (const o of [s.a, s.b]) if (o.social === s) { o.social = null; o.goal = null; o.partnerRest = 1 + Math.random() * 4; }
}
// vor walk(): Partner suchen und Laufziel setzen. free(o) = Bot darf gerade mitmachen
export function planSocial(n, npcs, dt, free, stopOther) {
  if (!n.pos) return;
  let s = n.social;
  if (!s) {
    if ((n.partnerRest = (n.partnerRest ?? 2 + Math.random() * 6) - dt) > 0) return;
    const o = npcs.filter(o => o !== n && !o.social && o.pos && !(o.partnerRest > 2) && free(o) && DIST(n, o) < 30).sort((a, b) => DIST(n, a) - DIST(n, b))[0];
    if (!o) { n.partnerRest = 2; return; }
    stopOther(n); stopOther(o);
    s = n.social = o.social = { a: n, b: o, type: TYPES[Math.random() * TYPES.length | 0], t: 0, walk: 0, there: false, it: n, safe: 0, lines: 0, clock: 0 };
  }
  const other = s.a === n ? s.b : s.a;
  if (!other.pos || other.social !== s || !free(other)) return stopSocial(n);
  const d = DIST(n, other), first = n === s.a;      // Zeit zählt nur einmal pro Paar
  if (!s.there) {
    if (first && (s.walk += dt) > 25) return stopSocial(n);
    if (d < 1.7) s.there = true;
    else { n.wait = 0; n.goal = { x: other.pos.x, z: other.pos.z, t: 5, speed: 1.8 }; return; }
  }
  if (first) { s.t += dt; s.safe -= dt; s.clock -= dt; }
  if (s.t > (s.type === 'tag' ? 16 : 7)) return stopSocial(n);
  if (s.type !== 'tag') { n.goal = null; n.wait = 0.3; return; }
  // Fangen: der Fänger verfolgt, der andere rennt weg, bei Berührung wird gewechselt
  if (s.it === n) {
    if (s.safe > 0) { n.goal = null; n.wait = 0.2; return; }      // kurz stehen, Vorsprung geben
    if (d < 1.4) { s.it = other; s.safe = 1.2; return; }
    n.wait = 0; n.goal = { x: other.pos.x, z: other.pos.z, t: 2, speed: 2.7 };
  } else {
    let a = Math.atan2(n.pos.z - other.pos.z, n.pos.x - other.pos.x);
    if (Math.hypot(n.pos.x, n.pos.z) > 28) a = Math.atan2(-n.pos.z, -n.pos.x) + 0.9;   // nicht an den Rand drängen lassen
    n.wait = 0; n.goal = { x: n.pos.x + Math.cos(a) * 5, z: n.pos.z + Math.sin(a) * 5, t: 2, speed: 2.4 };
  }
}
// nach walk(): zueinander drehen und Gesten. Gibt ggf. die Art des Spruchs zurück
export function poseSocial(n) {
  const s = n.social; if (!s?.there || s.type === 'tag') return null;
  const other = s.a === n ? s.b : s.a;
  const dx = other.pos.x - n.pos.x, dz = other.pos.z - n.pos.z, d = Math.hypot(dx, dz) || 1;
  n.yaw = Math.atan2(-dx, -dz); n.q.setFromAxisAngle(UP, n.yaw);
  if (s.type === 'dance') { if (!n.emote) emote(n, 'dance'); }
  if (s.type === 'five' && s.t > 0.8 && s.t < 2.4) {      // beide Hände treffen sich in der Mitte
    const x = (n.pos.x + other.pos.x) / 2, z = (n.pos.z + other.pos.z) / 2;
    n.hands[1].p.set(x, height(x, z) + 0.95 * (s.a.size + s.b.size) / 2, z);
  }
  // abwechselnd reden
  if (s.clock <= 0 && s.lines < 3 && n === (s.lines % 2 ? s.b : s.a)) return s.type === 'five' ? (s.lines ? 'thanks' : 'five') : s.lines % 2 ? 'answer' : 'idle';
  return null;
}
export function spoke(n) { const s = n.social; if (s) { s.lines++; s.clock = 2.8; } }
