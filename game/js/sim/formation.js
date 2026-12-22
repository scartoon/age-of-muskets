// Where the men of a unit stand, how far units are from each other, and how ranks are dressed.
// These are methods of Sim (sim.js), kept in their own file.
import { sin, cos, abs, min, max, hypot, atan2, PI, floor, ceil, round, clamp, wrap } from '../core/maths.js';
import { ST } from './states.js';
import { wayOf } from './filing.js';

export const formation = {
  slot(u, i, o = {}) {
    if (u.sq) {
      o.x = this.sqx[i];
      o.z = this.sqz[i];
      return o;
    }
    let lat = (this.file[i] - (u.files - 1) / 2) * u.T.fileW + this.ox[i],
      back = this.rank[i] * u.T.rankD + this.oz[i];
    if (u.filing && this.way[i]) [lat, back] = wayOf(this, u, i, lat, back);
    const s = sin(u.h),
      c = cos(u.h);
    o.x = u.x - c * lat - s * back;
    o.z = u.z + s * lat - c * back;
    return o;
  },

  front(u) {
    return u.sq ? u.sq.half * 2 : u.files * u.T.fileW;
  },

  deep(u) {
    return u.sq ? u.sq.half * 2 : u.ranks * u.T.rankD;
  },

  // nearest point of a unit's block to (px,pz)
  near(px, pz, u) {
    const s = sin(u.h),
      c = cos(u.h),
      dx = px - u.x,
      dz = pz - u.z,
      W = this.front(u) / 2,
      D = this.deep(u);
    const lat = clamp(-c * dx + s * dz, -W, W),
      back = clamp(-(s * dx + c * dz), 0, D);
    const x = u.x - c * lat - s * back,
      z = u.z + s * lat - c * back;
    return { x, z, d: hypot(px - x, pz - z) };
  },

  gap(a, b) {
    const s = sin(a.h),
      c = cos(a.h),
      W = this.front(a) * 0.4;
    let best = 1e9;
    for (const k of [-1, 0, 1]) best = min(best, this.near(a.x - c * W * k, a.z + s * W * k, b).d);
    return best;
  },

  up(u) {
    return u.act !== 'rout' && u.act !== 'gone';
  },

  foes(u) {
    return this.units.filter(e => e.side !== u.side && e.act !== 'gone' && e.count > 0);
  },

  pick(u, range, arc) {
    let best = null,
      bs = 1e9;
    for (const e of this.foes(u)) {
      const p = this.near(u.x, u.z, e);
      if (p.d > range) continue;
      if (u.sq) arc = 9;
      const off = p.d < 6 ? 0 : abs(wrap(atan2(p.x - u.x, p.z - u.z) - u.h));
      if (off > arc) continue;
      const s = p.d * (1 + off * 0.5) * (this.up(e) ? 1 : 2.2);
      if (s < bs) {
        bs = s;
        best = e;
      }
    }
    return best;
  },

  // Men fall in on the nearest free place: used after losses, about-turns and changes of depth.
  dress(u, files = u.files) {
    const L = [],
      s = sin(u.h),
      c = cos(u.h);
    for (let i = u.from; i < u.from + u.n0; i++)
      if (this.st[i] < ST.ROUT) {
        const dx = this.x[i] - u.x,
          dz = this.z[i] - u.z;
        L.push([i, -(s * dx + c * dz), -c * dx + s * dz]);
      }
    if (!L.length) return;
    u.files = clamp(round(files), max(4, ceil(L.length / 8)), max(4, ceil(L.length / 2)));
    u.ranks = ceil(L.length / u.files);
    L.sort((a, b) => a[1] - b[1]);
    for (let r = 0; r < u.ranks; r++) {
      const row = L.slice(r * u.files, (r + 1) * u.files).sort((a, b) => a[2] - b[2]),
        off = floor((u.files - row.length) / 2);
      row.forEach((m, k) => {
        this.rank[m[0]] = r;
        this.file[m[0]] = k + off;
      });
    }
    u.lastDress = this.t;
    u.lossSince = 0;
  },

  flip(u) {
    const D = (u.ranks - 1) * u.T.rankD;
    u.x -= sin(u.h) * D;
    u.z -= cos(u.h) * D;
    u.h = wrap(u.h + PI);
    this.dress(u);
  },
};
