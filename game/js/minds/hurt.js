// The wounded who can still walk make for the rear, slowly, round everybody who stands in order. Among the Dutch nobody helps them: to
// leave one's rank without need, and without telling the officer, was forbidden on pain of death (Boxel 1673, articles of war, 50). Of the
// French at Fleurus a witness says that many who took back wounded friends did not return (Saint-Hilaire, Mémoires, II, p. 133).
import { dragoons } from '../afoot/rules.js';
import { C, CLIPS } from '../content/clips.js';
import { F } from '../content/facts.js';
import { atan2, cos, hypot, max, min, sin, wrap } from '../core/maths.js';
import { fusil } from '../draw/kit.js';
import { stain } from '../draw/stains.js';
import { keepOut, OPEN } from '../field/obstacles.js';
import { hurts } from './lying.js';
import { round } from './way.js';

const { random } = Math; // looks only
export const HURT = {
  most: 160, // walking at once
  far: 420, // metres they go before we forget them
  led: [0.4, 0], // share of the French, of the Allies, whom a comrade leads back: see walk()
  sinks: 0.25, // share who do not get that far, and lie down
  legWalks: 0.35, // share of the hits in the leg after which a man can still limp, as in js/sim/wounds.js
};

export class Hurt {
  constructor(minds) {
    this.minds = minds;
    this.list = [];
  }

  /**
   * What becomes of a man of a unit on foot who is hit: 0 dead, 1 down and wounded, 2 limps, 3 holds his arm. ball: by a cannonball.
   * this.where: the part of him that was hit.
   */
  fate(u, ball) {
    const a = random(),
      b = random(),
      { hitHead, hitBody, hitArm } = F;
    if (ball) {
      this.where = b < 0.75 ? 'chest' : a < 0.7 ? 'leg' : 'arm';
      return b < 0.75 ? 0 : 1;
    }
    this.where = a < hitHead ? 'head' : a < hitHead + hitBody ? (random() < 0.5 ? 'chest' : 'belly') : a < hitHead + hitBody + hitArm ? 'arm' : 'leg'; // prettier-ignore
    if (a < hitHead) return 0;
    if (a < hitHead + hitBody) return b < 0.5 ? 0 : 1;
    if (u.state === 'broken' || u.state === 'melee') return 1;
    return a < hitHead + hitBody + hitArm ? 3 : b < HURT.legWalks ? 2 : 1;
  }

  /** He leaves the ranks. Returns false if there is no room for more. */
  walk(s, i, fate, row) {
    if (this.list.length >= HURT.most) return false;
    const { mind: m, u } = s,
      seed = s.seed[i],
      mate = fate === 2 && random() < HURT.led[u.side] ? this.minds.troops.strays.out(s, s.px[i], s.pz[i]) : null; // out of the ranks with him
    if (mate && s.spare) s.spare.bearers--;
    this.list.push({
      u,
      side: u.side,
      gren: !!s.gren?.[i],
      cap: s.gren?.[i] && u.side ? 16 : 0, // flag of Men.put()
      row,
      seed,
      fate,
      since: this.minds.troops.t,
      x: s.px[i],
      z: s.pz[i],
      h: s.ph[i],
      way: (m.threat ? atan2(u.x - m.threat.x, u.z - m.threat.z) : s.h + Math.PI) + (random() - 0.5) * 0.5,
      clip: C.stagger,
      t: 0,
      was: s.clip[i],
      wasT: s.ct[i],
      bl: 1,
      v: 0,
      led: mate?.seed ?? 0, // his comrade's own number
      gone: 0,
      sinks: random() < HURT.sinks ? 25 + random() * 200 : 1e9,
      near: OPEN,
      looked: -1e9,
    });
    return true;
  }

  /** Everybody's next step; then they are in 'apart' like the others. */
  move(dt) {
    const { troops, formed } = this.minds,
      { t, set } = troops,
      eye = this.minds.eye;
    this.list = this.list.filter(p => {
      if (hypot(p.x - eye.x, p.z - eye.z) > set.reach + 60 || p.gone > HURT.far) return false;
      if (p.gone < p.sinks) return true;
      const b = troops.body(p.u, p.x, p.z, p.h, p.seed, 0);
      Object.assign(b, {
        h: p.h,
        bears: 2 | p.cap,
        gren: p.gren,
        walked: true,
        clip: C.dieBack,
      });
      hurts(b, p.fate === 2 ? 'leg' : 'arm', false, t);
      return false;
    });
    for (const p of this.list) {
      if (!(dt > 0) || p.clip === C.stagger) continue;
      const d = round(formed, p.gone < 25 ? p.u : null, p.x, p.z, sin(p.way), cos(p.way), p.seed);
      p.h += wrap(atan2(d[0], d[1]) - p.h) * min(1, dt * 2);
      if (set.solid && t - p.looked > 1) {
        p.near = set.solid.near(p.x, p.z, p.h, 3, 5, 0.4);
        p.looked = t;
      }
      const v = (p.fate === 2 ? 0.55 : 0.95) * (0.85 + 0.3 * p.seed),
        go = v * dt * max(0.2, cos(wrap(atan2(d[0], d[1]) - p.h))),
        at = [p.x + sin(p.h) * go, p.z + cos(p.h) * go];
      if (p.near.solid.length) keepOut(p.near, at, 0.4, [p.x + d[0] * 12, p.z + d[1] * 12], [p.x, p.z], go);
      p.gone += go;
      [p.x, p.z] = at;
    }
  }

  crowd(apart) {
    this.first = apart.n;
    for (const p of this.list) {
      const i = apart.man(p.x, p.z, 1, 1, p.side);
      if (p.led && i !== undefined) apart.circle(i, -cos(p.h) * 0.46, sin(p.h) * 0.46, 0.25);
    }
  }

  settle(apart) {
    let k = this.first;
    for (const p of this.list) {
      const at = [apart.x[k], apart.z[k++]];
      if (p.near.solid.length) keepOut(p.near, at, 0.4);
      [p.x, p.z] = at;
    }
  }

  show(dt) {
    const { men } = this.minds.troops;
    for (const p of this.list) {
      const limps = p.led ? C.helped : p.fate === 2 ? C.limp : C.armHurt;
      p.t += dt * (p.clip === C.stagger ? 1 : p.fate === 2 ? 0.8 : 0.95);
      if (p.clip === C.stagger && p.t > 1.4)
        Object.assign(p, { was: p.clip, wasT: p.t, bl: 1, clip: limps, t: p.seed });
      if (p.clip !== C.stagger) p.t %= CLIPS.foot[p.clip].dur;
      p.bl = max(0, p.bl - dt * 4);
      men.bear(0.3 * sin(this.minds.troops.t * 0.6 + p.seed * 30) || 1e-4, 0.1, 0, 0.15);
      const q = men.put('musket', p.x, p.z, p.h, p.clip, p.t, p.was, p.wasT, p.bl, p.cap | (p.clip === C.stagger ? 0 : 2), p.row, p.seed, 0.5 + stain(p.fate === 2 ? 'leg' : 'arm', this.minds.troops.t - p.since), p.side); // prettier-ignore
      if (p.clip === C.stagger) this.minds.troops.kit.lock(q, p.gren || dragoons(p.u) || fusil(p.seed, p.side), p.x, p.z, p.h, p.clip, p.t, p.was, p.wasT, p.bl, p.row, p.seed); // prettier-ignore
      if (!p.led || p.clip === C.stagger) continue;
      const x = p.x - cos(p.h) * 0.46,
        z = p.z + sin(p.h) * 0.46;
      men.put('musket', x, z, p.h, C.helps, p.t, C.helps, p.t, 0, 4, p.row, p.led, 0.3, p.side);
    }
    men.bear();
  }
}
