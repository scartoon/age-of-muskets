// Horses that have lost their riders. They bolt from the noise, run themselves out, and then stand about the field with an empty saddle until something
// frightens them again. None of it is told of Fleurus: it follows from thousands of riders under fire. That a rider and his horse are not always
// struck together La Colonie saw himself (js/minds/README.md); how many, how far and for how long is ours. The battle never reads this.
import { C, CLIPS } from '../content/clips.js';
import { atan2, cos, hypot, max, min, sin, wrap } from '../core/maths.js';
import { keepOut, OPEN } from '../field/obstacles.js';
import { round } from '../minds/way.js';

const { random } = Math; // looks only
export const LOOSE = {
  most: 60, // on the whole field; the oldest goes first
  share: 0.35, // of the riders who fall: the horse is unhurt
  bolts: [70, 230], // metres it runs at first
  fright: 70, // metres from which troops in motion or a strike set it off again
  gallop: 7.5,
};
const between = ([a, b]) => a + (b - a) * random();

export class Loose {
  constructor(minds) {
    this.minds = minds;
    this.list = [];
    this.shown = []; // those near the eye
  }

  /** Its rider has fallen. from: where it runs away from. unseen: this happened behind the map, and it has run already. */
  add(u, x, z, h, seed, row, from, unseen) {
    const way = (from ? atan2(x - from.x, z - from.z) : u.h + Math.PI) + (random() - 0.5) * 1.6,
      p = { u, side: u.side, row, seed, x, z, h, way, left: between(LOOSE.bolts), v: 0, clip: C.hStand, t: seed * 4, was: C.hStand, wasT: 0, bl: 0, near: OPEN, looked: -1e9, calm: 0, neck: 0 }; // prettier-ignore
    if (unseen) {
      p.x += sin(way) * p.left;
      p.z += cos(way) * p.left;
      p.h = way + random() - 0.5;
      p.left = 0;
    }
    this.list.push(p);
    if (this.list.length > LOOSE.most) this.list.shift();
  }

  near_() {
    const { troops, eye } = this.minds,
      R = troops.set.reach;
    return this.list.filter(p => hypot(p.x - eye.x, p.z - eye.z) < R);
  }

  move(dt) {
    const { troops, formed } = this.minds,
      { t, set, units } = troops;
    this.shown = this.near_();
    for (const p of this.shown) {
      if (!(dt > 0)) continue;
      if (t - p.looked > 1) {
        p.looked = t;
        if (set.solid) p.near = set.solid.near(p.x, p.z, p.h, 5, 9, 0.9);
        // troops that come at it, or a strike close by, and off it goes
        const e = units.find(
            o => o.speed > 1.2 && o.state !== 'gone' && hypot(o.x - p.x, o.z - p.z) < LOOSE.fright + o.w / 2,
          ),
          s = this.minds.recent?.find(q => hypot(q.x - p.x, q.z - p.z) < LOOSE.fright / 2),
          by = s ?? e;
        if (by && p.left < 15) {
          p.left = between(LOOSE.bolts) * 0.6;
          p.way = atan2(p.x - by.x, p.z - by.z) + (random() - 0.5) * 1.2;
        }
      }
      const want = p.left > 0 ? min(LOOSE.gallop * (0.8 + 0.4 * p.seed), 0.6 + p.left * 0.12) : 0;
      p.v += max(-2.2 * dt, min(3.5 * dt, want - p.v));
      if (p.v < 0.05) continue;
      const d = round(formed, null, p.x, p.z, sin(p.way), cos(p.way), p.seed),
        to = atan2(d[0], d[1]),
        go = p.v * dt * max(0.3, cos(wrap(to - p.h)));
      p.h += max(-1.8 * dt, min(1.8 * dt, wrap(to - p.h)));
      const at = [p.x + sin(p.h) * go, p.z + cos(p.h) * go];
      if (p.near.solid.length) keepOut(p.near, at, 0.9, [p.x + d[0] * 14, p.z + d[1] * 14], [p.x, p.z], go);
      [p.x, p.z] = at;
      p.left = max(0, p.left - go);
    }
  }

  crowd(apart) {
    this.first = apart.n;
    for (const p of this.shown) apart.horse(p.x, p.z, sin(p.h), cos(p.h), 1, 1, p.side);
  }

  settle(apart) {
    let k = this.first;
    for (const p of this.shown) {
      const at = [apart.x[k], apart.z[k++]];
      if (p.near.solid.length) keepOut(p.near, at, 0.9);
      [p.x, p.z] = at;
    }
  }

  show(dt, gait) {
    const { men, t } = this.minds.troops;
    for (const p of this.shown) {
      const [clip, rate] = gait(p.v),
        set = CLIPS.horse;
      if (clip !== p.clip) Object.assign(p, { was: p.clip, wasT: p.t, bl: 1, clip, t: p.seed * set[clip].dur });
      p.t = (p.t + dt * rate) % set[p.clip].dur;
      p.bl = max(0, p.bl - dt * 3);
      men.bear(0, 0, p.v < 0.3 ? 0.35 * sin(t * 0.21 + p.seed * 40) : 0);
      men.put('loose', p.x, p.z, p.h, p.clip, p.t, p.was, p.wasT, p.bl, 0, p.row, p.seed, 0.3, p.side);
    }
    men.bear();
  }
}
