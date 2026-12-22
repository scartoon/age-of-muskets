// Hand-to-hand fighting.
// These are methods of Sim (sim.js), kept in their own file.
import { abs, sin, cos, min, max, hypot, atan2, floor, clamp, wrap } from '../core/maths.js';
import { random, rnd } from '../core/random.js';
import { C, CLIPS } from '../content/clips.js';
import { F } from '../content/facts.js';
import { ST } from './states.js';

export const melee = {
  /** A grid of 3 m cells over the field, listing the men in hand-to-hand fighting or running, so that neighbours are found fast. */
  startPress() {
    this.HG = 400;
    this.head = new Int32Array(this.HG * this.HG);
    this.next = new Int32Array(this.N);
    this.hashT = 0;
    this.BG = this.HG / 8; // coarser squares, only to say whether a side has anyone there
    this.crowdOf = [0, 1].map(() => new Uint8Array(this.BG * this.BG));
  },

  startMelee(u) {
    if (u.act === 'melee') return;
    if (u.sq) {
      const sq = u.sq;
      this.breakSquare(sq, false);
      for (const q of sq.units) if (q !== u && q.act === 'square') this.startMelee(q, false);
    }
    u.act = 'melee';
    u.mt = 0;
    u.phase = 0;
    u.dest = null;
    u.quiet = 0;
    for (let i = u.from; i < u.from + u.n0; i++)
      if (this.st[i] < ST.ROUT) {
        this.st[i] = ST.MELEE;
        this.foe[i] = -1;
        this.strike[i] = rnd(0.1, 1.2);
        this.t0[i] = 0;
      }
  },

  stepMelee(u, dt) {
    u.mt += dt;
    u.speed = 1;
    u.x = u.cx;
    u.z = u.cz;
    let fighting = 0;
    for (let i = u.from; i < u.from + u.n0; i++)
      if (
        this.st[i] === ST.MELEE &&
        this.foe[i] >= 0 &&
        (this.st[this.foe[i]] !== ST.ROUT || (u.T.mounted && u.mt < 16))
      )
        fighting++;
    u.quiet = fighting < 2 ? u.quiet + dt : 0;
    u.fighting = fighting;
    // the side with fewer men left on its feet loses heart
    let own = u.count,
      their = 0;
    for (const e of this.foes(u))
      if (e.act === 'melee' && hypot(e.x - u.x, e.z - u.z) < 45) their += e.count * (e.T.mounted ? 1.6 : 1);
    if (!their && u.mt > 18) u.quiet = 9;
    if (their) u.morale -= clamp(their / own - 0.5, 0.3, 2.4) * 1.9 * dt;
    if (u.quiet > 2.5) {
      u.act = 'idle';
      u.target = null;
      u.dest = null;
      for (let i = u.from; i < u.from + u.n0; i++)
        if (this.st[i] === ST.MELEE) {
          this.st[i] = ST.FORM;
          this.foe[i] = -1;
        }
      this.dress(u, u.files);
    }
  },

  hash() {
    this.head.fill(-1);
    for (const c of this.crowdOf) c.fill(0);
    const G = this.HG;
    for (const u of this.units) {
      if (u.act !== 'melee' && u.act !== 'rout') continue;
      for (let i = u.from; i < u.from + u.n0; i++)
        if (this.st[i] < ST.DEAD) {
          const a = clamp(floor(this.x[i] / 3 + G / 2), 1, G - 2),
            b = clamp(floor(this.z[i] / 3 + G / 2), 1, G - 2),
            k = b * G + a;
          this.next[i] = this.head[k];
          this.head[k] = i;
          this.crowdOf[u.side][floor(b / 8) * this.BG + floor(a / 8)] = 1;
        }
    }
  },

  /**
   * The nearest enemy within r squares, looked for ring by ring from the man outwards. It stops once no square further out can hold
   * a nearer one, and never starts where the whole neighbourhood holds no enemy.
   */
  nearestFoe(u, i, r) {
    const G = this.HG,
      B = this.BG,
      X = this.x[i],
      Z = this.z[i],
      a = clamp(floor(X / 3 + G / 2), 1, G - 2),
      b = clamp(floor(Z / 3 + G / 2), 1, G - 2),
      crowd = this.crowdOf[1 - u.side];
    let any = false;
    for (let q = floor(max(1, b - r) / 8); q <= floor(min(G - 2, b + r) / 8) && !any; q++)
      for (let p = floor(max(1, a - r) / 8); p <= floor(min(G - 2, a + r) / 8) && !any; p++) any = crowd[q * B + p] > 0;
    if (!any) return -1;
    // from him to the nearest side of his own square
    const edge = min(X / 3 + G / 2 - a, a + 1 - X / 3 - G / 2, Z / 3 + G / 2 - b, b + 1 - Z / 3 - G / 2) * 3;
    let best = -1,
      bd = 1e9;
    for (let k = 0; k <= r; k++) {
      for (let q = max(1, b - k); q <= min(G - 2, b + k); q++) {
        const step = abs(q - b) === k || !k ? 1 : 2 * k;
        for (let p = a - k; p <= a + k; p += step) {
          if (p < 1 || p > G - 2) continue;
          for (let j = this.head[q * G + p]; j >= 0; j = this.next[j]) {
            if (this.st[j] >= ST.DEAD || this.units[this.uid[j]].side === u.side) continue;
            const away = hypot(this.x[j] - X, this.z[j] - Z),
              runs = this.st[j] === ST.ROUT;
            if (runs && (u.T.mounted ? u.mt > 16 : away > 3)) continue;
            const d = runs ? away * 1.6 : away;
            if (d < bd) {
              bd = d;
              best = j;
            }
          }
        }
      }
      if (best >= 0 && bd < edge + k * 3 - 2) break; // 2 m to spare, because men move between two counts
    }
    return best;
  },

  /** One man in the press: find an enemy, keep elbow room, close in, strike. */
  stepFighter(u, i, dt) {
    const horse = u.T.mounted,
      A = u.T.fight;
    this.strike[i] -= dt;
    let j = this.foe[i];
    if (j < 0 || this.st[j] >= ST.DEAD || (this.t0[i] -= dt) < 0) {
      this.t0[i] = rnd(0.5, 0.9);
      j = this.foe[i] = this.nearestFoe(u, i, 4);
    }
    let mx = 0,
      mz = 0;
    {
      // elbow room. Most men in the squares around are out of reach, so that is tested first and cheaply
      const { HG: G, st, x: xs, z: zs, next } = this,
        X = xs[i],
        Z = zs[i],
        a = clamp(floor(X / 3 + G / 2), 1, G - 2),
        b = clamp(floor(Z / 3 + G / 2), 1, G - 2),
        far = max(A.elbow, 1.25) ** 2 + 0.01;
      for (let q = max(1, b - 1); q <= min(G - 2, b + 1); q++)
        for (let p = max(1, a - 1); p <= min(G - 2, a + 1); p++)
          for (let k = this.head[q * G + p]; k >= 0; k = next[k]) {
            const dx = X - xs[k],
              dz = Z - zs[k];
            if (dx * dx + dz * dz > far || k === i || st[k] >= ST.DEAD) continue;
            const R = this.units[this.uid[k]].T.mounted ? max(A.elbow, 1.25) : A.elbow,
              d = hypot(dx, dz) + 0.001;
            if (d < R) {
              mx += (dx / d) * (R - d);
              mz += (dz / d) * (R - d);
            }
          }
    }
    this.x[i] += clamp(mx * 4, -1.5, 1.5) * dt;
    this.z[i] += clamp(mz * 4, -1.5, 1.5) * dt;
    if (j < 0) {
      this.v[i] *= 0.9;
      this.play(i, A.idle(u), dt);
      return;
    }
    const e = this.units[this.uid[j]],
      dx = this.x[j] - this.x[i],
      dz = this.z[j] - this.z[i],
      d = hypot(dx, dz),
      reach = e.T.mounted ? A.reachHorse : A.reach;
    this.face(i, atan2(dx, dz), A.turn, dt);
    const busy = A.strike(u);
    if (this.clip[i] === busy && this.ct[i] < CLIPS[u.T.clips][busy].dur) {
      this.play(i, busy, dt);
      return;
    }
    if (d > reach) {
      const sp = A.pace * (this.rank[i] > 2 ? 0.7 : 1);
      this.v[i] = sp;
      this.x[i] += (dx / d) * sp * dt;
      this.z[i] += (dz / d) * sp * dt;
      this.play(i, A.close(u), dt, A.closeRate);
      return;
    }
    this.v[i] = 0;
    if (this.strike[i] <= 0) {
      this.strike[i] = rnd(1.5, 2.9) * (1 + u.fatigue * 0.4);
      this.clip[i] = busy;
      this.ct[i] = 0;
      let p = A.chance(u, e, d);
      if (this.st[j] === ST.ROUT) p *= 1.2;
      else if (cos(wrap(this.h[j] - this.h[i])) > 0.2) p *= 1.6;
      if (random() < p * A.wound * (0.6 + u.morale / 190)) this.kill(j, u);
      else if (random() < 0.25) this.events.push({ k: 'steel', x: this.x[i], z: this.z[i] });
    } else this.play(i, A.guard(u), dt);
  },
};
