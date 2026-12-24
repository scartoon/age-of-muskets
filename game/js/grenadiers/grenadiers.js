// The grenadiers of a battalion in the closer view: which men they are, and how they throw their grenades. The battle decides when, from where
// to where and how many (B.grenades.thrown, js/grenades.js of the map), and whom they hurt; here those men fall when a grenade bursts near them.
import * as THREE from 'three';
import { C, CLIPS } from '../content/clips.js';
import { GUNS } from '../content/weapons.js';
import { atan2, cos, hypot, max, min, round, sin } from '../core/maths.js';
import { dragoons } from '../afoot/rules.js';
import { handmade, KIT } from '../draw/kit.js';
import { bursts, FLIGHT } from './bursts.js';
import { TOSS } from './clips.js';
import { inHand, outfit, SIZE } from './shapes.js';

const { PI, random } = Math; // looks only
export const COMPANY = 1 / 13; // of the battalion, at its right end: one company of thirteen
export const TOSSED = {
  bursts: 0.7, // share that bursts in time, as in the battle
  hurts: 0.38, // men who fall for each that bursts, as in the battle: what comes at once is kept until then
  lies: 60, // seconds that one lies there which did not burst
  most: 160,
};
const G = 9.81,
  WORKS = ['slings', 'lights', 'tosses', 'unslings'].map(n => C[n]),
  ENDS = WORKS.map((_, k) => WORKS.slice(0, k + 1).reduce((sum, c) => sum + CLIPS.foot[c].dur, 0)),
  LETS = ENDS[1] + TOSS.lets * CLIPS.foot[C.tosses].dur;

export class Grenadiers {
  constructor(troops) {
    this.troops = troops;
    const { men } = troops;
    this.outfit = men.tool(handmade(outfit()), 1500);
    this.hand = men.tool(handmade(inHand()), 200);
    const m = (this.mesh = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(SIZE, 1),
      new THREE.MeshLambertMaterial({ color: '#17181a' }),
      TOSSED.most,
    ));
    m.frustumCulled = false;
    m.castShadow = true;
    men.scene.add(m);
    this.o = new THREE.Object3D();
    this.clear();
  }
  clear() {
    this.air = [];
    this.told = 0;
    this.mesh.count = 0;
  }

  /** Marks the men of the company, when a unit comes into view. */
  muster(s, n) {
    if (!s.foot || dragoons(s.u) || s.u.men0 < 150) return;
    const first = s.files - max(1, round(s.files * COMPANY));
    s.gren = Uint8Array.from({ length: n }, (_, i) => (i % s.files >= first ? 1 : 0));
  }

  /** Before the units take their step: has anybody been told to throw? */
  watch(thrown) {
    const { near, t } = this.troops;
    for (const q of thrown ?? []) {
      if (q.t <= this.told) continue;
      this.told = q.t;
      if (t - q.t > 4) continue;
      let s, foe;
      for (const o of near.values())
        if (o.u.id === q.unit) s = o;
        else if (o.u.id === q.foe) foe = o;
      if (!s?.gren || s.camp) continue;
      const side = i => (s.px[i] - q.x) * (q.z - q.tz) + (s.pz[i] - q.z) * (q.tx - q.x),
        men = [...s.grid].filter(i => i >= 0 && s.gren[i]).slice(0, q.n); // the front ranks
      men.sort((a, b) => side(a) - side(b));
      s.tosses ??= new Map();
      for (const [k, g] of bursts(q).entries()) if (k < men.length) s.tosses.set(men[k], { t: g.t - LETS, g, foe });
      if (foe) {
        foe.blasts = (foe.blasts ?? 0) + round(men.length * TOSSED.bursts * TOSSED.hurts);
        foe.blastsBy = q.t + 9;
      }
    }
  }

  /** So many men of s are taken by the battle. How many of them wait for a grenade to burst? */
  keeps(s, lost) {
    const k = min(lost, s.blasts ?? 0);
    if (k) {
      s.blasts -= k;
      s.doomed = (s.doomed ?? 0) + k;
    }
    return k;
  }
  /** Those whom no grenade has found fall with the last. */
  late(s) {
    if (this.troops.t < s.blastsBy) return;
    s.blasts = 0;
    for (; s.doomed > 0; s.doomed--) this.troops.fall(s);
  }

  /** Does he stand still because he has a grenade to throw? */
  busy(s, i) {
    return !!s.tosses?.size && s.tosses.has(i);
  }

  /** One man's part of it. */
  acts(s, i) {
    const job = s.tosses?.size && s.tosses.get(i);
    if (!job) return false;
    const { t } = this.troops,
      T = t - job.t,
      k = ENDS.findIndex(e => T < e);
    if (k < 0 || s.u.state === 'broken' || (s.u.state === 'melee' && !job.gone)) return void s.tosses.delete(i);
    const clip = WORKS[max(0, k)];
    const aim = atan2(job.g.x - s.px[i], job.g.z - s.pz[i]);
    this.troops.play(s, i, clip, 0, 1, false, max(0, T - (ENDS[k - 1] ?? 0)));
    s.ph[i] += Math.atan2(sin(aim - s.ph[i]), cos(aim - s.ph[i])) * 0.12;
    if (T >= LETS && !job.gone) {
      job.gone = true;
      this.lets(s, i, job);
    }
    return true;
  }

  /** It leaves his hand; where it goes and when it bursts is in bursts.js, for the sound too. */
  lets(s, i, { g, foe }) {
    if (this.air.length >= TOSSED.most) return;
    const { height } = this.troops,
      a0 = s.ph[i],
      x = s.px[i] - cos(a0) * 0.2 + sin(a0) * 0.45,
      z = s.pz[i] + sin(a0) * 0.2 + cos(a0) * 0.45,
      y = height(x, z) + 1.88,
      l = hypot(g.x - x, g.z - z);
    this.air.push({ x, y, z, a: atan2(g.x - x, g.z - z), v: l / FLIGHT, up: (height(g.x, g.z) - y) / FLIGHT + (G * FLIGHT) / 2, t: g.t, l, rolls: 0.3 + random(), bursts: g.burst ? g.tb - g.t : 0, foe, puff: 0, spin: random() * 9 }); // prettier-ignore
  }

  /** Where one is now, T seconds after it left the hand: [x, y, z]. It bounces once or twice and rolls on a little. */
  at(q, T) {
    const { height } = this.troops,
      on = T - FLIGHT,
      l = on < 0 ? q.v * T : q.l + q.rolls * (1 - Math.exp(-on * 1.8)),
      x = q.x + sin(q.a) * l,
      z = q.z + cos(q.a) * l;
    if (on < 0) return [x, max(height(x, z) + SIZE, q.y + q.up * T - (G * T * T) / 2), z];
    const hop = on < 0.42 ? 2.05 * on - (G * on * on) / 2 : on < 0.6 ? 0.88 * (on - 0.42) - (G * (on - 0.42) ** 2) / 2 : 0; // prettier-ignore
    return [x, height(x, z) + SIZE + max(0, hop), z];
  }

  /** After the men are drawn. */
  show(dt) {
    const { troops, o } = this,
      { t, smoke } = troops;
    let n = 0;
    this.air = this.air.filter(q => {
      const T = t - q.t,
        p = this.at(q, T);
      if (q.bursts && T >= q.bursts) return void this.burst(q, p);
      if (T > TOSSED.lies || T < 0) return false;
      if (dt > 0 && T < FLIGHT + 2.5 && t >= q.puff) {
        q.puff = t + (T < FLIGHT ? 0.03 : 0.12);
        smoke.puff(...p, q.a, t, 4, 0.003, 0.5, 0.6); // the thin thread of its fuse
      }
      o.position.set(...p);
      o.rotation.set(q.spin + min(T, FLIGHT + 1) * 9, q.a, 0);
      o.updateMatrix();
      this.mesh.setMatrixAt(n++, o.matrix);
      return true;
    });
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  burst(q, [x, y, z]) {
    const { troops } = this,
      { t, smoke, set, minds } = troops,
      area = min(90, GUNS.french[0].muzzle * 5);
    smoke.fire.burst([x, y + 0.1, z], t);
    for (let k = 0; k < 3; k++) smoke.puff(x, y + 0.35, z, random() * 2 * PI, t, 0, area / 3, 0, 0.7);
    set.earth?.(x, z, t);
    set.onBurst?.(x, y, z, t);
    minds.happen('ball', x, z);
    const s = q.foe;
    if (!s || !(s.doomed > 0) || troops.near.get(s.u) !== s) return;
    // one or two of those who stand nearest
    const k = min(s.doomed, random() < 0.3 ? 2 : 1);
    for (let j = 0; j < k; j++) {
      const at = troops.manAt(s, { x, z }, 11);
      if (at < 0) return;
      s.doomed--;
      troops.fall(s, at, { x, z });
    }
  }

  /** After Men.put(), which returns q: what he carries, close by. */
  put(q, s, i, row) {
    if (!(q < KIT.reach ** 2)) return;
    const { men } = this.troops,
      y = men.height(s.px[i], s.pz[i]),
      draw = l => men.pose(l, 'musket', s.px[i], y, s.pz[i], s.ph[i], s.clip[i], s.ct[i], s.pc[i], s.pt[i], s.bl[i], 0, row, s.seed[i], 0.2, 1); // prettier-ignore
    draw(this.outfit);
    const f = s.ct[i] / CLIPS.foot[s.clip[i]].dur;
    if ((s.clip[i] === C.lights && f > TOSS.takes) || (s.clip[i] === C.tosses && f < TOSS.lets)) draw(this.hand);
  }
}
/** Is this man of the fallen or of those who walk one of them? For words.js. */
export const isGrenadier = w => !!(w.s?.gren?.[w.i] || w.p?.gren);
