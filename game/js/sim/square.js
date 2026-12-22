// The hollow square against horse.
// These are methods of Sim (sim.js), kept in their own file.
import { sin, cos, abs, min, max, hypot, atan2, PI, floor, round, wrap } from '../core/maths.js';
import { random } from '../core/random.js';
import { groundBlocks } from '../content/ground.js';
import { ST } from './states.js';

export const square = {
  // Pikes make the four faces, some musketeers stand among them to fire, and the rest shelter in the middle (Chandler, pp. 122-3).
  // Without pikes the faces are musketeers with bayonets fixed, who then cannot fire. Grenadiers go inside with the colours.
  planSquare(units) {
    const L = units.filter(u => u.T.infantry && this.up(u) && u.count);
    if (!L.length) return null;
    const small = u => u.T.muskets && u.count <= 60 && L.length > 1,
      sum = f => L.filter(f).reduce((s, u) => s + u.count, 0),
      P = sum(u => u.T.pikes),
      M = sum(u => u.T.muskets && !small(u)),
      n = P + M;
    const x = L.reduce((s, u) => s + u.cx * u.count, 0) / sum(() => 1),
      z = L.reduce((s, u) => s + u.cz * u.count, 0) / sum(() => 1),
      h = L[0].h,
      step = 0.9,
      deep = P ? 2 : 3,
      faces = P ? P + min(M * 0.22, P * 0.7) : M,
      half = max(5, (faces * step) / (8 * deep) + deep * 0.5),
      slots = [];
    for (let r = 0; r < deep; r++) {
      const H = half - r * 1.05,
        k = floor((2 * H) / step);
      for (let f = 0; f < 4; f++) for (let q = 0; q < k; q++) slots.push({ f, r, a: ((q + 0.5) / k) * 2 * H - H, H });
    }
    const s = sin(h),
      c = cos(h),
      at = (lat, fwd, face) => ({ x: x - c * lat + s * fwd, z: z + s * lat + c * fwd, h: wrap(h + (face * PI) / 2) });
    const outer = slots.map(q => {
      const v = [
        [q.a, q.H],
        [-q.H, -q.a],
        [-q.a, -q.H],
        [q.H, q.a],
      ][q.f];
      return { ...at(v[0], v[1], q.f), r: q.r };
    });
    const guns = P ? outer.filter((q, i) => q.r === 0 && i % 3 === 1).slice(0, round(M * 0.3)) : outer,
      pikes = P ? outer.filter(q => !guns.includes(q)) : [];
    const inner = [],
      room = half - deep * 1.05 - 0.6,
      need = sum(u => u.T.muskets) - guns.length + 20,
      g = min(1.15, max(0.62, (2 * room) / Math.sqrt(max(1, need))));
    for (let a = -room; a <= room; a += g)
      for (let b = -room; b <= room; b += g) inner.push({ ...at(a, b, 0), out: max(abs(a), abs(b)) });
    inner.sort((a, b) => a.out - b.out);
    return { x, z, h, half, units: L, pikes, guns, inner, P, M, small, aims: [null, null, null, null], used: 0 };
  },

  // share of men in their places
  ready(sq) {
    let a = 0,
      n = 0;
    for (const u of sq.units) {
      if (!u.count || !this.up(u)) continue;
      n += u.count;
      if (u.sq === sq) a += (u.inPlace || 0) * u.count;
    }
    return n ? a / n : 0;
  },

  joinSquare(u, sq) {
    const L = [];
    for (let i = u.from; i < u.from + u.n0; i++) if (this.st[i] < ST.ROUT) L.push(i);
    u.home = { x: u.x, z: u.z, h: u.h, files: u.files };
    const even = (S, n) =>
        S.length <= n ? S : Array.from({ length: n }, (_, k) => S[floor(((k + 0.5) * S.length) / n)]),
      ang = (x, z) => atan2(x - sq.x, z - sq.z);
    const put = (men, S, ring) => {
      men.sort((a, b) => ang(this.x[a], this.z[a]) - ang(this.x[b], this.z[b]));
      S = [...S].sort((a, b) => ang(a.x, a.z) - ang(b.x, b.z));
      men.forEach((i, k) => {
        const q = S[k];
        this.sqx[i] = q.x + this.ox[i] * 0.5;
        this.sqz[i] = q.z + this.oz[i] * 0.5;
        this.sqh[i] = q.h;
        this.ring[i] = ring;
      });
    };
    let rest = L;
    if (u.T.pikes) {
      const k = sq.units.filter(q => q.T.pikes),
        S = even(
          sq.pikes.filter((_, i) => i % k.length === k.indexOf(u)),
          L.length,
        );
      put(L.slice(0, S.length), S, 2);
      rest = L.slice(S.length);
    } else if (!sq.small(u)) {
      const k = sq.units.filter(q => q.T.muskets && !sq.small(q)),
        S = even(
          sq.guns.filter((_, i) => floor(i / 2) % k.length === k.indexOf(u)),
          L.length,
        ),
        near = L.map(i => [min(...S.map(q => hypot(q.x - this.x[i], q.z - this.z[i]))), i])
          .sort((a, b) => a[0] - b[0])
          .map(q => q[1]);
      put(near.slice(0, S.length), S, 1);
      rest = near.slice(S.length);
    }
    if (rest.length) {
      let S = sq.inner.splice(0, rest.length);
      while (S.length < rest.length)
        S = S.concat(S.length ? S.slice(0, rest.length - S.length) : [{ x: sq.x, z: sq.z, h: sq.h }]);
      put(rest, S, 0);
    }
    u.sq = sq;
    u.inPlace = 0;
    u.h = sq.h;
    u.x = sq.x + sin(sq.h) * sq.half;
    u.z = sq.z + cos(sq.h) * sq.half;
    u.act = 'square';
    u.phase = 0;
    u.dest = null;
    u.bayWant = u.T.muskets && !sq.P ? 1 : 0;
  },

  breakSquare(sq, restore = true) {
    for (const u of sq.units)
      if (u.sq === sq) {
        u.sq = null;
        if (!restore || !this.up(u)) continue;
        const o = u.home;
        u.x = o.x;
        u.z = o.z;
        u.h = o.h;
        u.act = 'idle';
        if (!sq.P) u.bayWant = 0;
        this.dress(u, o.files);
      }
  },

  stepSquareFire(u, dt) {
    // one face at a time, all its muskets together
    const sq = u.sq;
    if ((sq.scan = (sq.scan ?? 0) - dt / sq.units.length) < 0) {
      sq.scan = 0.4;
      for (let f = 0; f < 4; f++) {
        const h = wrap(sq.h + (f * PI) / 2);
        let b = null,
          bd = 75;
        for (const e of this.foes(u)) {
          const x = e.cx - sq.x,
            z = e.cz - sq.z,
            d = hypot(x, z) - sq.half;
          if (d < bd && this.up(e) && abs(wrap(atan2(x, z) - h)) < 0.8 && !groundBlocks(sq.x, sq.z, e.cx, e.cz)) {
            bd = d;
            b = e;
          }
        }
        sq.aims[f] = b;
      }
    }
    if (u.bay || u.bayWant || u.ammo <= 0) return;
    u.sqT ??= [0, 0, 0, 0];
    for (let f = 0; f < 4; f++) {
      if ((u.sqT[f] -= dt) > 0 || !sq.aims[f]) continue;
      const L = [];
      let all = 0;
      for (let i = u.from; i < u.from + u.n0; i++)
        if (this.st[i] === ST.FORM && this.ring[i] === 1 && this.faceOf(sq, i) === f) {
          all++;
          if (this.loaded[i] && hypot(this.x[i] - this.sqx[i], this.z[i] - this.sqz[i]) < 1.5) L.push(i);
        }
      if (L.length && L.length > all * 0.6) {
        for (const i of L) {
          this.st[i] = ST.PRESENT;
          this.t0[i] = -1.9 - random() * 0.35;
        }
        this.word(u, 'present');
        u.sqT[f] = 4;
      }
    }
  },

  faceOf(sq, i) {
    return (round(wrap(this.sqh[i] - sq.h) / (PI / 2)) + 4) % 4;
  },
};
