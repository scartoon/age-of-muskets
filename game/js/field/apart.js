// Nobody walks through anybody. Every man, horse, gun, cart and fallen man close to the eye is one or more circles on the ground; where two
// circles overlap, both give way, the lighter one more. Men who meet head on pass each other on the right. Knows nothing of battles.
import { ceil, floor, hypot, max, min, sqrt } from '../core/maths.js';

const WALL = 0.08, // metres left free before a wall
  CELL = 1, // metres; no two circles may be larger together
  SIZE = 1 << 15, // of the table of cells
  RIGHT = 0.35; // share of the push that goes sideways between two who are on their way
/** Radii in metres. A man is as wide as his shoulders; a horse is three circles in a row, 2.6 metres long with the rider's knees. */
export const BODY = { man: 0.24, horse: 0.4, long: 0.9, low: 0.2 };

const grow = (a, n) => {
  const b = new a.constructor(max(n, a.length * 2));
  b.set(a);
  return b;
};

export class Apart {
  constructor() {
    this.x = new Float64Array(4096); // bodies
    this.z = new Float64Array(4096);
    this.gives = new Float32Array(4096); // how easily he is moved: 0 never
    this.hot = new Uint8Array(4096); // has he been moved?
    this.was = new Uint8Array(4096);
    this.busy = new Uint8Array(4096); // 1 on his way, 2 the lying, 4 hand to hand
    this.side = new Uint8Array(4096);
    this.from = new Int32Array(4096); // its first circle
    this.walls = []; // houses and the like near a body: as 'solid' of Obstacles.near()
    this.of = new Int32Array(8192); // circles: whose, how far from his middle, radius
    this.ox = new Float32Array(8192);
    this.oz = new Float32Array(8192);
    this.r = new Float32Array(8192);
    this.key = new Int32Array(8192);
    this.next = new Int32Array(8192);
    this.head = new Int32Array(SIZE);
    this.begin();
  }

  begin() {
    this.n = this.circles = 0;
    this.walls.length = 0;
  }

  /** A body at x, z. gives: 0 for what cannot be moved. Returns its number, for place(). Give it circles next. */
  body(x, z, gives, busy = 0, side = 0) {
    const i = this.n++;
    if (i >= this.x.length)
      for (const k of ['x', 'z', 'gives', 'busy', 'side', 'hot', 'was', 'from']) this[k] = grow(this[k], i + 1);
    this.x[i] = x;
    this.z[i] = z;
    this.gives[i] = gives;
    this.busy[i] = busy;
    this.side[i] = side;
    this.from[i] = this.circles;
    return i;
  }

  circle(body, ox, oz, r) {
    const c = this.circles++;
    if (c >= this.of.length) for (const k of ['of', 'ox', 'oz', 'r', 'key', 'next']) this[k] = grow(this[k], c + 1);
    this.of[c] = body;
    this.ox[c] = ox;
    this.oz[c] = oz;
    this.r[c] = r;
  }

  man(x, z, gives, busy, side) {
    const i = this.body(x, z, gives, busy, side);
    this.circle(i, 0, 0, BODY.man);
    return i;
  }

  /** s, c: sine and cosine of the way it faces. */
  horse(x, z, s, c, gives, busy, side) {
    const i = this.body(x, z, gives, busy, side);
    for (let k = -1; k < 2; k++) this.circle(i, s * k * BODY.long, c * k * BODY.long, BODY.horse);
    return i;
  }

  /** Body i must also keep out of these things. Whoever pushes him cannot push him into a wall. */
  near(i, solid) {
    if (solid.length) this.walls[i] = solid;
  }

  /** Moves whoever is in a wall out of it. first: look at all of them, else only at those just moved. */
  clear(first) {
    const { walls, hot, from, of, x, z, ox, oz, r, circles } = this;
    let met = 0;
    for (const k in walls) {
      const i = +k;
      if (!first && !hot[i]) continue;
      for (let c = from[i]; c < circles && of[c] === i; c++)
        for (const o of walls[i]) {
          const dx = x[i] + ox[c] - o.x,
            dz = z[i] + oz[c] - o.z,
            R = r[c] + WALL;
          if (o.round) {
            const d = hypot(dx, dz);
            if (d >= o.a + R) continue;
            const by = (o.a + R - d) / (d || 1);
            x[i] += (dx || 1) * by;
            z[i] += dz * by;
          } else {
            const a = dx * o.c - dz * o.s,
              b = dx * o.s + dz * o.c,
              A = o.a + R - Math.abs(a),
              B = o.b + R - Math.abs(b);
            if (A <= 0 || B <= 0) continue;
            const [p, q] = A < B ? [a < 0 ? -A : A, 0] : [0, b < 0 ? -B : B];
            x[i] += p * o.c + q * o.s;
            z[i] += q * o.c - p * o.s;
          }
          hot[i] = 1;
          met++;
        }
    }
    return met;
  }

  /** Moves everybody apart. rounds: how often to go over them. Returns how many still overlapped at the last look. */
  solve(rounds = 2) {
    const { x, z, of, ox, oz, key, next, head, circles } = this;
    if (!circles) return 0;
    head.fill(-1);
    const X = (this.X ??= new Int32Array(0)).length < circles ? (this.X = new Int32Array(of.length)) : this.X,
      Z = (this.Z ??= new Int32Array(0)).length < circles ? (this.Z = new Int32Array(of.length)) : this.Z;
    for (let c = circles - 1; c >= 0; c--) {
      const b = of[c];
      X[c] = floor((x[b] + ox[c]) / CELL);
      Z[c] = floor((z[b] + oz[c]) / CELL);
      key[c] = hash(X[c], Z[c]);
      next[c] = head[key[c]];
      head[key[c]] = c;
    }
    const { hot, was } = this;
    hot.fill(0, 0, this.n);
    let met = 0;
    // the first time every circle looks at itself and half of its neighbours; after that only those who have just been moved look, all round
    for (let k = 0; k < rounds; k++) {
      met = 0;
      if (k) {
        was.set(hot.subarray(0, this.n));
        hot.fill(0, 0, this.n);
      }
      for (let c = 0; c < circles; c++) {
        if (k && !was[of[c]]) continue;
        const X0 = X[c],
          Z0 = Z[c];
        if (!k) {
          for (let d = next[c]; d >= 0; d = next[d]) if (X[d] === X0 && Z[d] === Z0) met += this.meet(c, d);
          for (let j = 0; j < 4; j++) {
            const a = X0 + (j < 3 ? 1 : 0),
              b = Z0 + (j < 3 ? j - 1 : 1);
            for (let d = head[hash(a, b)]; d >= 0; d = next[d]) if (X[d] === a && Z[d] === b) met += this.meet(c, d);
          }
        } else
          for (let a = X0 - 1; a <= X0 + 1; a++)
            for (let b = Z0 - 1; b <= Z0 + 1; b++)
              for (let d = head[hash(a, b)]; d >= 0; d = next[d])
                if (d !== c && X[d] === a && Z[d] === b) met += this.meet(c, d);
      }
      met += this.clear(!k);
      if (!met) break;
    }
    return met;
  }

  meet(c, d) {
    const { x, z, of, ox, oz, r, gives, busy, side } = this,
      a = of[c],
      b = of[d];
    if (a === b) return 0;
    const g = gives[a] + gives[b];
    if (!g) return 0;
    const dx = x[a] + ox[c] - x[b] - ox[d],
      dz = z[a] + oz[c] - z[b] - oz[d],
      both = busy[a] & busy[b],
      R = r[c] + r[d] + (both & 4 && side[a] !== side[b] ? 0.35 : 0), // enemies keep a musket's length between them
      q = dx * dx + dz * dz;
    if (q >= R * R) return 0;
    this.hot[a] = this.hot[b] = 1;
    const l = sqrt(q);
    let nx = l > 1e-4 ? dx / l : a & 1 ? 1 : -1,
      nz = l > 1e-4 ? dz / l : 0;
    if (l < R * 0.7 && (ox[c] || oz[c] || ox[d] || oz[d])) {
      // two horses across each other: breast and croup must not push opposite ways, so they part from middle to middle
      const X = x[a] - x[b],
        Z = z[a] - z[b],
        L = hypot(X, Z);
      if (L > 0.05) [nx, nz] = [X / L, Z / L];
    }
    const low = (busy[a] | busy[b]) & 2, // one can step over the fallen, and does so if there is no other way
      m = (low ? min(0.2, (R - l) * 0.7) : (R - l) * 1.02) / g,
      t = both & 1 && !low ? RIGHT : 0,
      px = (nx - nz * t) * m,
      pz = (nz + nx * t) * m;
    x[a] += px * gives[a];
    z[a] += pz * gives[a];
    x[b] -= px * gives[b];
    z[b] -= pz * gives[b];
    return low && l > R - 0.06 ? 0 : 1;
  }
}

const hash = (i, j) => ((i * 73856093) ^ (j * 19349663)) & (SIZE - 1);

/** The ground a whole unit covers, as an oblong: its middle, the way it faces (sine, cosine), half its breadth, half its depth. */
export function ground(u, { ranks, rank, long }) {
  const side = u.box && !u.box.back ? u.full / 8 + ranks * rank : 0, // a hollow square
    n = max(1, ceil((u.full || u.w) / u.w - 0.03));
  return {
    u,
    x: u.x,
    z: u.z,
    s: Math.sin(u.h),
    c: Math.cos(u.h),
    a: side || u.w / 2,
    b: side || ((n * (ranks + 1) - 2) * rank + long) / 2,
  };
}

/** Do two such oblongs come within 'room' metres of each other? */
export function touch(p, q, room = 0) {
  const dx = p.x - q.x,
    dz = p.z - q.z;
  if (hypot(dx, dz) > hypot(p.a, p.b) + hypot(q.a, q.b) + room) return false;
  const reach = (o, x, z) => Math.abs(o.c * x - o.s * z) * o.a + Math.abs(o.s * x + o.c * z) * o.b;
  for (const o of [p, q])
    for (const [x, z] of [
      [o.c, -o.s],
      [o.s, o.c],
    ])
      if (reach(p, x, z) + reach(q, x, z) + room <= Math.abs(dx * x + dz * z)) return false;
  return true;
}
