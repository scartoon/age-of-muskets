// Behind the line: where the surgeons work. The French wounded were taken back while the fight went on, to houses and covered places (Relation, 1690,
// p. 209), and the wounded asked everywhere for surgeons (pp. 208-209). How far back the place is, how many lie there and how they are
// tended is ours. It is only something to see: it fills with an army's losses, and is given up when the enemy comes near.
import { C, CLIPS } from '../content/clips.js';
import { atan2, cos, floor, hypot, max, min, sin } from '../core/maths.js';
import { LOOKROW } from '../draw/looks.js';
import { keepOut } from '../field/obstacles.js';

export const REAR = {
  back: 330, // metres behind the middle of the foot
  men: 45, // losses of the army for each man who lies here
  most: 56,
  near: 260, // metres: an enemy in order nearer than this, and they leave
  surgeons: 6, // at the most
};
const own = (i, k) => {
  const v = sin(i * 127.1 + k * 311.7) * 43758.5453;
  return v - floor(v);
};
const formed = u => u.state !== 'gone' && u.state !== 'broken' && u.men > 0;

export class Rear {
  constructor(troops) {
    this.troops = troops;
    this.clear();
  }
  clear() {
    this.at = [null, null]; // for each army: { x, z, h, looks, near }
    this.looked = -1e9;
    this.shown = []; // for slip.js
    this.people = new Map();
  }
  /** The same man has the same entry every time, so that one can go on pointing at him. */
  note(key, x, z, more) {
    if (!this.people.has(key)) this.people.set(key, {});
    this.shown.push(Object.assign(this.people.get(key), { x, z }, more));
  }

  /** The place is chosen when there are wounded for it, and then stays. */
  look(units, t) {
    if (Math.abs(t - this.looked) < 3) return;
    this.looked = t;
    for (const side of [0, 1]) {
      const all = units.filter(u => u.side === side && u.type !== 'gun'),
        lost = all.reduce((n, u) => n + u.men0 - u.men - (u.strays || 0), 0),
        n = min(REAR.most, floor(lost / REAR.men)),
        foe = at =>
          units.some(u => u.side !== side && formed(u) && hypot(u.x - at.x, u.z - at.z) < REAR.near + u.w / 2);
      let at = this.at[side];
      if (at && foe(at)) at = this.at[side] = null;
      if (n < 3) continue;
      if (!at) {
        const up = all.filter(u => u.type === 'foot' && formed(u));
        if (!up.length) continue;
        const k = 1 / up.length,
          h = atan2(up.reduce((s, u) => s + sin(u.h), 0), up.reduce((s, u) => s + cos(u.h), 0)), // prettier-ignore
          x = up.reduce((s, u) => s + u.x, 0) * k - sin(h) * REAR.back,
          z = up.reduce((s, u) => s + u.z, 0) * k - cos(h) * REAR.back;
        // not on ground where a unit stands
        for (const [a, b] of [[0, 0], [120, 0], [-120, 0], [0, 140], [240, 80], [-240, 80]]) {
          const p = { x: x + cos(h) * a - sin(h) * b, z: z - sin(h) * a - cos(h) * b, h };
          if (foe(p) || units.some(u => formed(u) && hypot(u.x - p.x, u.z - p.z) < u.w / 2 + 35)) continue;
          at = this.at[side] = p;
          break;
        } // prettier-ignore
        if (!at) continue;
        const { solid } = this.troops.set;
        at.near = solid?.near(at.x, at.z, h, 20, 16, 1);
        at.looks = up.map(u => LOOKROW[u.look] ?? 0);
      }
      at.n = n;
    }
  }

  /** In rows of eight, with a path between two rows for the surgeons. */
  spot(at, i) {
    const r = floor(i / 8),
      a = ((i % 8) - 3.5) * 2.1 + (own(i, 1) - 0.5) * 0.9,
      b = r * 3.4 + (own(i, 2) - 0.5) * 0.8,
      p = [at.x + cos(at.h) * a - sin(at.h) * b, at.z - sin(at.h) * a - cos(at.h) * b];
    if (at.near?.solid.length) keepOut(at.near, p, 1);
    return p;
  }

  show(units, t, eye) {
    this.look(units, t);
    this.shown.length = 0;
    const { men, set } = this.troops;
    this.at.forEach((at, side) => {
      if (!at || hypot(at.x - eye.x, at.z - eye.z) > set.reach) return;
      const loop = (name, seed, rate = 1) => ((t * rate + seed * 40) % CLIPS.foot[C[name]].dur + 1e-4) % CLIPS.foot[C[name]].dur, // prettier-ignore
        put = (figure, x, z, h, name, time, row, seed, flags) =>
          men.put(figure, x, z, h, C[name], time, C[name], time, 0, flags, row, seed, 0.5, side);
      for (let i = 0; i < at.n; i++) {
        const [x, z] = this.spot(at, i),
          seed = own(i, 3) * 0.99 + 0.005,
          row = at.looks[floor(own(i, 4) * at.looks.length)],
          h = at.h + (own(i, 5) - 0.5) * 0.7;
        const sits = own(i, 6) < 0.34;
        this.note(`${side} ${i}`, x, z, { kind: 'tended', side, seed, lies: !sits, now: sits ? 'He sits and waits for a surgeon' : 'He lies among the other wounded' }); // prettier-ignore
        if (sits) put('musket', x, z, h, 'sits', loop('sits', seed, 0.8), row, seed, 2);
        else put('musket', x, z, h, 'lieHurt', loop('lieHurt', seed, 0.35 + 0.3 * seed), row, seed, 2);
      }
      const n = max(1, min(REAR.surgeons, Math.ceil(at.n / 7))),
        row = LOOKROW.surgeon ?? 0;
      for (let k = 0; k < n; k++) {
        // each goes on to another man after a minute or two
        const i = floor(own(k, floor(t / 80 + own(k, 8))) * at.n),
          [x, z] = this.spot(at, i),
          seed = own(k, 9) * 0.99 + 0.005,
          h = at.h + (own(i, 5) - 0.5) * 0.7 + Math.PI / 2;
        this.note(`${side} s${k}`, x - sin(h) * 0.85, z - cos(h) * 0.85, { kind: 'surgeon', side, seed, now: 'He is on his knees beside a wounded man and looks after him' }); // prettier-ignore
        put('person', x - sin(h) * 0.85, z - cos(h) * 0.85, h, 'tends', loop('tends', seed), row, seed, 4);
      }
    });
  }
}
