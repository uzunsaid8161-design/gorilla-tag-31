// Käsezieh-Effekt: Körper mit zwei Händen packen und auseinanderziehen
import * as THREE from 'three';
import { sound } from './audio.js';
import { strands } from './dismember.js';

const UP = new THREE.Vector3(0, 1, 0);
export function createPull(scene, gore, cutter) {
  let cur = null;
  const axis = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), mid = new THREE.Vector3();
  // hands = [Index oben, Index unten]; null = automatisch (Flachbild)
  function start(n, hands, pa, pb) {
    if (cur) return false;
    const top = cutter.part(n, true), bottom = cutter.part(n, false), shown = n.g.root.children.map(o => o.visible);
    for (const o of n.g.root.children) o.visible = false;
    n.pulled = true; n.carried = null;
    cur = { n, hands, top, bottom, shown, s: strands(scene, 14), from: pa.clone(), to: pb.clone(), d0: pa.distanceTo(pb), t: 0, drip: 0 };
    sound('grunt');
    return true;
  }
  function end() {
    cur.s.remove(); cur.n.pulled = false; cur = null;
  }
  function cancel() {      // losgelassen: schnappt zurück
    if (!cur) return;
    const { n, shown, top, bottom } = cur;
    cutter.remove({ obj: top }); cutter.remove({ obj: bottom });
    n.g.root.children.forEach((o, i) => o.visible = shown[i] ?? true);
    n.stun = 3; n.seen = null; n.goal = null; n.foot = null; n.wait = 1.5;
    n.pos?.set(n.head.x, n.head.y, n.head.z);
    end();
  }
  // gibt true zurück, wenn der Körper gerade zerrissen ist
  function update(dt, time, hands) {
    if (!cur) return false;
    const c = cur; c.t += dt;
    if (c.hands) {
      if (c.hands.some(i => !hands[i].grip)) { cancel(); return false; }
      a.copy(hands[c.hands[0]].p); b.copy(hands[c.hands[1]].p);
    } else {
      const k = Math.min(1, c.t / 1.4) * 0.65;
      mid.addVectors(c.from, c.to).multiplyScalar(0.5);
      a.subVectors(c.from, mid).multiplyScalar(1 + k * 8).add(mid); b.subVectors(c.to, mid).multiplyScalar(1 + k * 8).add(mid);
    }
    const d = a.distanceTo(b), need = Math.max(1.05, c.d0 + 0.8), pull = Math.max(0, Math.min(1, (d - c.d0) / (need - c.d0)));
    axis.subVectors(a, b).normalize(); mid.addVectors(a, b).multiplyScalar(0.5);
    const gap = Math.max(0.02, d - 0.4) / 2;
    c.top.position.copy(mid).addScaledVector(axis, gap); c.bottom.position.copy(mid).addScaledVector(axis, -gap);
    for (const o of [c.top, c.bottom]) {
      o.quaternion.setFromUnitVectors(UP, axis);
      o.scale.set(1 - pull * 0.3, 1 + pull * 0.45, 1 - pull * 0.3);          // Körper wird lang und dünn
    }
    c.s.set(c.top.position, c.bottom.position, pull * 0.92, time);
    if ((c.drip -= dt) <= 0 && pull > 0.35) { c.drip = 0.3 - pull * 0.2; gore.burst(mid, 0.05); sound('slap', 0.15 + pull * 0.3); }
    if (pull < 1) return false;
    // Riss: Hälften bleiben in den Händen, Fäden hängen noch kurz nach
    [c.top, c.bottom].forEach((o, i) => {
      o.scale.setScalar(1);
      const p = cutter.piece(o, axis.clone().multiplyScalar(i ? -2 : 2).setY(2), i ? 2 : -3, 0.2);
      p.holder = c.hands ? c.hands[i] : -1;
      gore.fountain(o);
    });
    gore.burst(mid, 1.8); sound('bounce'); sound('coin');
    const n = c.n; n.dead = 6; n.holder = -1; n.vel.set(0, 0, 0);
    end();
    return true;
  }
  return { start, update, cancel, ends: [a, b], get bot() { return cur?.n; }, clear: cancel };
}
