// Men who leave their unit unhurt. The battle counts them (u.gone = { bearers, plunder }, js/strays.js of the map) and takes them off u.men;
// here one sees them go. Of the French foot those who carry or lead a wounded friend to the rear step out of the last rank (care.js,
// minds/hurt.js), and most do not come back; horsemen ride off to plunder, or to the rear. Sources: README.md. The battle never reads this.
import { C, CLIPS } from '../content/clips.js';
import { atan2, cos, floor, hypot, max, min, sin, wrap } from '../core/maths.js';
import { STIRRUP } from '../afoot/clips.js';
import { dress } from '../afoot/rules.js';
import { keepOut, OPEN } from '../field/obstacles.js';
import { round } from '../minds/way.js';
import { beside, CARE, FRIGHT } from './care.js';

const { PI, random } = Math; // looks only
export const STRAY = {
  most: 40, // riders gone astray near the eye at once
  sees: 240, // metres to a dead man worth the way
  trot: 3.2, // metres a second
  walk: 1.3,
  far: 420, // metres that one who makes for the rear goes before we forget him
  idle: 6, // men who should be with the wounded, more than there are wounded to carry, before one goes by himself
};
const between = ([a, b]) => a + (b - a) * random();

export class Strays {
  constructor(troops) {
    this.troops = troops;
    this.clear();
  }
  clear() {
    this.list = [];
    this.shown = []; // for who.js
  }

  // ---------- out of the ranks ----------
  /** Once a picture for a unit in view: how many have left it since? s.spare: those who still stand in the ranks here. */
  count(s, dt) {
    const { bearers = 0, plunder = 0 } = s.u.gone ?? {},
      was = (s.gone_ ??= { bearers, plunder }),
      spare = (s.spare ??= { bearers: 0, plunder: 0 });
    spare.bearers += bearers - was.bearers;
    spare.plunder += plunder - was.plunder;
    Object.assign(was, { bearers, plunder });
    if (!(dt > 0) || s.camp || s.u.state === 'melee' || s.u.state === 'broken') return;
    const why = spare.plunder > 0 ? 'plunder' : spare.bearers > (s.foot ? STRAY.idle : 0) ? 'bearers' : '';
    if (!why || random() > dt * 0.5 || this.list.length >= STRAY.most) return;
    const m = this.out(s, s.x, s.z);
    if (!m) return;
    spare[why]--;
    this.add(m, why);
  }

  /** The man of the last rank who stands nearest to x, z steps out: { s, i, seed, x, z, h, clip, t }, or null. The people and pikemen stay. */
  out(s, x, z) {
    const { grid, files } = s;
    let at = -1,
      near = 1e9;
    for (let f = 0; f < files; f++) {
      let q = -1;
      for (let p = f; p < grid.length; p += files) if (grid[p] >= 0) q = p;
      if (q < files) continue; // a file of one man keeps him
      const i = grid[q],
        d = hypot(s.px[i] - x, s.pz[i] - z);
      if (d < near && !s.pike?.[i] && !s.gren?.[i] && !(s.guns?.work[i] >= 0)) [near, at] = [d, q];
    }
    if (at < 0) return null;
    const i = grid[at];
    grid[at] = -1;
    return { s, i, u: s.u, seed: s.seed[i], x: s.px[i], z: s.pz[i], h: s.ph[i], clip: s.clip[i], t: s.ct[i] };
  }

  /** He is back, and stands behind the shortest file near him. */
  back({ s, i }, { x, z, h }) {
    if (this.troops.near.get(s.u) !== s || s.camp || s.grid.includes(i)) return;
    const { grid, files } = s;
    let at = -1,
      least = 1e9;
    for (let q = files; q < grid.length; q++) {
      if (grid[q] >= 0 || grid[q - files] < 0) continue;
      const j = grid[q - files],
        d = hypot(s.px[j] - x, s.pz[j] - z);
      if (d < least) [least, at] = [d, q];
    }
    if (at < 0) return;
    grid[at] = i;
    s.px[i] = s.ox[i] = x;
    s.pz[i] = s.oz[i] = z;
    s.ph[i] = h;
    s.v[i] = 0;
    this.troops.play(s, i, C.stand, 0, 1, true);
  }

  // ---------- those who go by themselves ----------
  add(m, why) {
    const { u } = m,
      rides = !m.s.foot,
      p = { ...m, side: u.side, row: dress(u), why, rides, horse: rides, was: m.clip, wasT: m.t, bl: 1, v: 0, near: OPEN, looked: -1e9, gone: 0, visits: floor(between(CARE.visits)), at: 'leaves', left: 0 }; // prettier-ignore
    p.clip = rides ? C.hWalk : C.slungWalk;
    p.way = this.rear(p) + (random() - 0.5) * 0.6;
    this.list.push(p);
    if (why === 'plunder') this.onward(p);
  }

  /** Away from the enemy. */
  rear({ u, x, z }) {
    let foe = null,
      near = 1200;
    for (const o of this.troops.units) {
      if (o.side === u.side || o.type === 'gun' || o.state === 'gone' || o.state === 'broken') continue;
      const d = hypot(o.x - x, o.z - z);
      if (d < near) [near, foe] = [d, o];
    }
    return foe ? atan2(x - foe.x, z - foe.z) : u.h + PI;
  }

  /** Is a formed enemy too near? */
  danger(x, z) {
    return this.troops.units.some(
      o => o.side !== this.of && o.type !== 'gun' && o.state !== 'gone' && o.state !== 'broken' && hypot(o.x - x, o.z - z) - o.w / 2 < FRIGHT, // prettier-ignore
    );
  }

  /** The next dead man worth stripping; the enemy's before his own. */
  onward(p) {
    if (p.b) p.b.sought = false;
    p.b = null;
    p.at = 'leaves';
    if (p.visits-- <= 0) return;
    this.of = p.side;
    let least = STRAY.sees;
    for (const b of this.troops.bodies.list) {
      if (b.figure === 'horse' || b.taken || b.bare || b.sought || b.lives || b.t < 4) continue;
      const d = hypot(b.x - p.x, b.z - p.z) + (b.side === p.side ? 90 : 0);
      if (d < least && !this.danger(b.x, b.z)) [least, p.b] = [d, b];
    }
    if (!p.b) return;
    p.b.sought = true;
    p.at = 'comes';
    // the horse is left standing a step from him
    const to = beside(p.b, 'plunderer', p.x, p.z),
      a = atan2(to.x - p.b.x, to.z - p.b.z);
    p.at_ = to;
    p.to = [to.x + sin(a) * 1.5, to.z + cos(a) * 1.5];
  }

  move(dt) {
    const { troops } = this,
      { eye } = troops.minds,
      R = troops.set.reach + 50;
    this.list = this.list.filter(p => {
      const stays = hypot(p.x - eye.x, p.z - eye.z) < R && p.gone < STRAY.far;
      if (!stays && p.b) p.b.sought = false;
      return stays;
    });
    if (dt > 0) for (const p of this.list) this.step(p, dt);
  }

  step(p, dt) {
    const { troops } = this,
      { t, set, minds } = troops;
    if (t - p.looked > 1) {
      p.looked = t;
      if (set.solid) p.near = set.solid.near(p.x, p.z, p.h, 5, 9, p.horse ? 0.9 : 0.4);
      this.of = p.side;
      if (p.at !== 'leaves' && this.danger(p.x, p.z)) p.visits = p.left = 0; // the enemy comes: up and away
      if (p.at === 'comes' && (!p.visits || p.b.taken)) this.onward(p);
    }
    if (p.at === 'down' || p.at === 'up') {
      if (!this.play(p, p.at === 'down' ? C.getDown : C.getUp, dt)) return;
      if (p.at === 'down') return void (p.at = 'goes');
      Object.assign(p, { x: p.mount.x, z: p.mount.z, h: p.mount.h, mount: null, rides: true, clip: C.hStand, was: C.hStand, t: 0, bl: 0 }); // prettier-ignore
      return this.onward(p);
    }
    if (p.at === 'strips') {
      this.play(p, C.strips, dt);
      if ((p.left -= dt) > 0) return;
      Object.assign(p.b, { bare: true, bears: p.b.bears | 2, sought: false });
      if (this.troops.care.bares !== undefined) p.b.row = this.troops.care.bares;
      p.at = 'back';
      return;
    }
    if (p.at === 'goes' || p.at === 'back') {
      const { mount: m } = p,
        [x, z, h] = p.at === 'goes' ? [p.at_.x, p.at_.z, p.at_.h] : [m.x + cos(m.h) * STIRRUP, m.z - sin(m.h) * STIRRUP, m.h]; // prettier-ignore
      if (!this.walks(p, x, z, h, dt)) return;
      p.at = p.at === 'goes' ? 'strips' : 'up';
      p.left = p.visits > 0 || p.at === 'up' ? between(CARE.stays.plunderer) : 0;
      return;
    }
    // riding, or on foot to the rear
    const to = p.at === 'comes' ? p.to : [p.x + sin(p.way) * 40, p.z + cos(p.way) * 40],
      dx = to[0] - p.x,
      dz = to[1] - p.z,
      l = hypot(dx, dz) || 1,
      d = l > 7 ? round(minds.formed, p.gone < 25 ? p.u : null, p.x, p.z, dx / l, dz / l, p.seed) : [dx / l, dz / l],
      want = atan2(d[0], d[1]),
      top = !p.horse ? STRAY.walk * (0.85 + 0.3 * p.seed) : p.at === 'comes' ? min(STRAY.trot, 0.7 + l * 0.22) : 1.8 + p.seed; // prettier-ignore
    p.v += max(-2 * dt, min(1.6 * dt, top - p.v));
    const go = min(l, p.v * dt * max(0.25, cos(wrap(want - p.h))));
    p.h += max(-1.6 * dt, min(1.6 * dt, wrap(want - p.h)));
    const at = [p.x + sin(p.h) * go, p.z + cos(p.h) * go];
    if (p.near.solid.length) keepOut(p.near, at, p.horse ? 0.9 : 0.4, to, [p.x, p.z], go);
    [p.x, p.z] = at;
    p.gone += p.at === 'leaves' ? go : 0;
    p.waits = p.at === 'comes' && l < 6 ? (p.waits ?? 0) + dt : 0;
    if (p.at !== 'comes' || (l > 0.5 && p.waits < 6)) return;
    p.mount = { x: p.x, z: p.z, h: p.h, t: random() * 3 };
    Object.assign(p, { at: 'down', rides: false, v: 0, x: p.x + cos(p.h) * STIRRUP, z: p.z - sin(p.h) * STIRRUP, clip: C.getDown, was: C.getDown, t: 0, wasT: 0, bl: 0 }); // prettier-ignore
  }

  /** A few steps on foot. True when he is there. */
  walks(p, x, z, h, dt) {
    const dx = x - p.x,
      dz = z - p.z,
      d = hypot(dx, dz),
      go = min(d, STRAY.walk * dt);
    if (d > 0.01) [p.x, p.z] = [p.x + (dx / d) * go, p.z + (dz / d) * go];
    const there = d < 0.12,
      to = wrap((d > 0.4 ? atan2(dx, dz) : h) - p.h);
    p.h += to * min(1, dt * 7);
    this.play(p, there ? C.gStand : C.gWalk, dt);
    return there && Math.abs(to) < 0.25;
  }

  play(p, clip, dt, set = CLIPS.foot) {
    if (p.clip !== clip) Object.assign(p, { was: p.clip, wasT: p.t, bl: 1, clip, t: set[clip].loop ? p.seed : 0 });
    p.t += dt;
    p.bl = max(0, p.bl - dt * 3);
    if (set[clip].loop) p.t %= set[clip].dur;
    return p.t >= set[clip].dur;
  }

  // ---------- nobody through anybody ----------
  crowd(apart) {
    this.first = apart.n;
    for (const p of this.list) {
      const m = p.mount ?? p;
      if (p.horse) apart.horse(m.x, m.z, sin(m.h), cos(m.h), p.mount ? 0 : 1, 1, p.side);
      if (!p.horse) apart.man(p.x, p.z, 1, 1, p.side);
    }
  }
  settle(apart) {
    let k = this.first;
    for (const p of this.list) {
      const at = [apart.x[k], apart.z[k++]];
      if (p.mount) continue;
      if (p.near.solid.length) keepOut(p.near, at, p.horse ? 0.9 : 0.4);
      [p.x, p.z] = at;
    }
  }

  show(dt, gait) {
    const { men, t } = this.troops,
      stand = C.hStand,
      { dur } = CLIPS.horse[stand];
    this.shown.length = 0;
    for (const p of this.list) {
      let now;
      if (p.rides) {
        const [clip, rate] = gait(p.v);
        this.play(p, clip, dt * rate, CLIPS.horse);
        men.put('horse', p.x, p.z, p.h, p.clip, p.t, p.was, p.wasT, p.bl, 8, p.row, p.seed, 0.3, p.side);
        now = p.why === 'plunder' ? (p.b ? 'He rides over to a dead man' : 'He leaves the field with what he has taken') : 'He rides to the rear'; // prettier-ignore
      } else if (p.horse) {
        const m = p.mount,
          at = (m.t + t) % dur;
        men.bear(0, 0, 0.3 * sin(t * 0.2 + p.seed * 40));
        men.put('loose', m.x, m.z, m.h, stand, at, stand, at, 0, 0, p.row, p.seed, 0.3, p.side);
        men.bear();
        men.put('person', p.x, p.z, p.h, p.clip, p.t, p.was, p.wasT, p.bl, 0, p.row, p.seed, 0.3, p.side);
        now =
          p.at === 'strips' ? 'He takes whatever a dead man has on him' : 'He has got off his horse beside a dead man';
      } else {
        this.play(p, p.v > 0.3 ? C.slungWalk : C.gStand, (dt * max(0.4, p.v)) / 1.3);
        men.put('musket', p.x, p.z, p.h, p.clip, p.t, p.was, p.wasT, p.bl, p.side ? 0 : 4, p.row, p.seed, 0.4, p.side);
        now = 'He walks to the rear';
      }
      this.shown.push(Object.assign(p, { kind: p.why === 'plunder' ? 'plunderer' : 'astray', now }));
    }
  }
}
