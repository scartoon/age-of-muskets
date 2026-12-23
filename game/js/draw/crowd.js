// Every man, horse and courier, drawn from what the simulation says: which clip a man plays and how far through it he is.
import { C, HORSE } from '../content/clips.js';
import { drawnHeight as height } from '../content/ground.js';
import { cos, max, min, sin } from '../core/maths.js';
import { ST } from '../sim/states.js';
import { LOOKROW } from './looks.js';
import { Kit } from './kit.js';
import { Men } from './men.js';

const RIDERS = 40; // generals, aides and couriers, beyond the units of horse
const SALUTE = C.hSalute;

export class Crowd {
  constructor(view) {
    this.view = view;
    this.men = new Men(view.scene, height);
  }

  get shown() {
    return this.men.shown;
  }

  begin(sim) {
    this.men.begin(
      figure =>
        sim.units.reduce((s, u) => s + (u.T.figure === figure ? u.n0 : 0), 0) + (figure === 'horse' ? RIDERS : 0),
    );
    this.kit = new Kit(this.men);
    // where each man was a tick ago, and the clip he is leaving, to glide and blend from
    const n = sim.N;
    this.ox = Float32Array.from(sim.x);
    this.oz = Float32Array.from(sim.z);
    this.pc = new Uint8Array(n);
    this.pt = new Float32Array(n);
    this.bl = new Float32Array(n);
    this.lc = Uint8Array.from(sim.clip);
    this.lt = new Float32Array(n);
  }

  /** Call before each tick of the simulation. */
  remember(sim) {
    this.ox.set(sim.x);
    this.oz.set(sim.z);
  }

  frame(sim, dt) {
    const { view, men } = this;
    men.start(
      view.cam,
      view.q.lod.map(d => d * view.scale),
    );
    for (const u of sim.units) {
      const row = LOOKROW[u.look],
        foot = u.T.clips === 'foot';
      for (let i = u.from, e = u.from + u.n0; i < e; i++) {
        if (sim.st[i] === ST.GONE) continue;
        if (this.lc[i] !== sim.clip[i]) {
          this.pc[i] = this.lc[i];
          this.pt[i] = this.lt[i];
          this.bl[i] = 1;
          this.lc[i] = sim.clip[i];
        }
        this.lt[i] = sim.ct[i];
        if (this.bl[i] > 0) this.bl[i] = max(0, this.bl[i] - dt * 4.5);
        const k = view.alpha;
        const x = this.ox[i] + (sim.x[i] - this.ox[i]) * k,
          z = this.oz[i] + (sim.z[i] - this.oz[i]) * k,
          near = men.put(
            u.T.figure,
            x,
            z,
            sim.h[i],
            sim.clip[i],
            sim.ct[i],
            this.pc[i],
            this.pt[i],
            this.bl[i],
            foot ? sim.bayOn[i] | (sim.noArm[i] << 1) | (u.side ? 0 : 4) : 0,
            row,
            sim.seed[i],
            min(1, sim.fired[i] / 9),
          );
        if (u.T.muskets && !sim.noArm[i])
          this.kit.put(
            near,
            { flint: sim.wp[i], charges: u.side, steel: sim.bayOn[i] },
            x,
            z,
            sim.h[i],
            sim.clip[i],
            sim.ct[i],
            this.pc[i],
            this.pt[i],
            this.bl[i],
            row,
            sim.seed[i],
            min(1, sim.fired[i] / 9),
          );
      }
    }
    const rider = (x, z, h, v, t, side, seed) => {
      const n = v > 4.6 ? 3 : v > 2 ? 2 : v > 0.3 ? 1 : 0,
        L = HORSE[n],
        tt = (t * (n ? v / [1, 1.8, 3.8, 6.8][n] : 1)) % L.dur;
      men.put('horse', x, z, h, n, tt, n, 0, 0, 0, LOOKROW[side ? 'staffA' : 'staffF'], seed, 0);
    };
    for (const g of sim.generals) {
      const s = sin(g.h),
        k = cos(g.h),
        at = (l, b, sd) =>
          rider(g.x - k * l - s * b, g.z + s * l - k * b, g.h + (sd - 0.5) * 0.3, g.v, sim.t + sd * 9, g.side, sd);
      at(0, 0, 0.95);
      at(-3, 2.5, 0.3);
      at(3, 2.8, 0.62);
      for (let i = 0; i < g.spare; i++) at((i - 2.5) * 2.3, 7.5, 0.1 + i * 0.13);
    }
    for (const q of sim.couriers)
      if (q.dead)
        men.put(
          'horse',
          q.x,
          q.z,
          q.h,
          7,
          min(1.6, q.dt),
          7,
          0,
          0,
          0,
          LOOKROW[q.side ? 'staffA' : 'staffF'],
          q.seed,
          0,
        );
      else if (q.out && q.wait > 0)
        men.put(
          'horse',
          q.x,
          q.z,
          q.h,
          SALUTE,
          min(q.wait, 2.5),
          0,
          0,
          0,
          0,
          LOOKROW[q.side ? 'staffA' : 'staffF'],
          q.seed,
          0,
        );
      else rider(q.x, q.z, q.h, q.v, q.ct, q.side, q.seed);
    men.done();
  }
}
