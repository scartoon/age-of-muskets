// Units take up ground. No graphics in here.
//
// A formed unit is a block as wide as its files and as deep as its ranks. This module keeps blocks of one army apart:
//   carried(u)  true when u marches as part of its battalion, which wheels and advances as one body (see band.js)
//   goal(u)     where unit u should march now: its destination, or the next point of a way round its friends
//   step(dt)    once a tick, after the units have moved: stops a unit that would march into another, eases apart
//               blocks that overlap, and lets running men file between the files of friends who stand
//
// Lynn, Giant of the Grand Siecle, pp. 532-533, after Laon (1652): the second line stood behind the gaps in the first, so that
// units could advance, or fall back broken, through the intervals and not through each other. So units here go round or wait.
// Only men who run pass through a formed unit, between its files; that they did so when no gap was near is our assumption.
import { abs, atan2, clamp, cos, floor, hypot, max, min, sin, wrap } from '../core/maths.js';
import { ST } from './states.js';
import { Bands } from './band.js';

const { sign } = Math;

export const SPACE = {
  touch: 1, // metres that blocks of one battalion may brush into each other while wheeling: about one man
  brush: 0.3, // the same for other friends
  clear: 3, // room left when marching round someone
  ease: 0.7, // speed at which blocks that overlap move apart, m/s
  look: 1, // seconds between looks at the way ahead
  patience: 3, // seconds to wait for a friend who is himself on the move, before going round him
  plans: 3, // ways worked out in one tick at most
  give: 14, // seconds of waiting after which the files of foot open and the unit passes through; horse waits twice as long
  most: 14, // friends considered in one plan
};

// ---------- blocks ----------
// { x, z } is the middle, s and c the heading, w and d half the width and depth.
export function block(sim, u, x = u.x, z = u.z, h = u.h, grow = 0) {
  if (u.sq) return { x: u.sq.x, z: u.sq.z, s: sin(u.sq.h), c: cos(u.sq.h), w: u.sq.half + grow, d: u.sq.half + grow };
  const s = sin(h),
    c = cos(h),
    T = u.T,
    d = max(0.5, ((u.ranks - 1) * T.rankD) / 2 + 0.4);
  const mid = d - 0.4;
  return { x: x - s * mid, z: z - c * mid, s, c, w: (u.files * T.fileW) / 2 + grow, d: d + grow };
}
// How far two blocks reach into each other, in metres; below zero they are clear. push: the shortest way out for a.
export function overlap(a, b, push) {
  const dx = a.x - b.x,
    dz = a.z - b.z;
  let best = 1e9;
  for (let k = 0; k < 4; k++) {
    const q = k < 2 ? a : b,
      X = k & 1 ? q.c : q.s,
      Z = k & 1 ? -q.s : q.c; // along the heading, then across it
    const reach = o => abs(o.s * X + o.c * Z) * o.d + abs(o.c * X - o.s * Z) * o.w;
    const off = dx * X + dz * Z,
      by = reach(a) + reach(b) - abs(off);
    if (by <= 0) return by;
    if (by < best) {
      best = by;
      if (push) {
        const g = off < 0 ? -1 : 1;
        push.x = X * g;
        push.z = Z * g;
      }
    }
  }
  return best;
}

export class Space {
  constructor(sim) {
    this.sim = sim;
    this.was = new Map();
    this.look = 0;
    let group = -1;
    for (const u of sim.units) {
      // wings, pikes and grenadiers of one battalion stand side by side
      if (u.index === 0) group++;
      u.corps = `${group} ${u.look.replace(/G$/, '')}`;
      this.was.set(u, { x: u.x, z: u.z, h: u.h });
      u.way = null;
      u.stuck = 0;
      u.lookT = (u.id % 10) / 10;
    }
    this.bands = new Bands(this);
  }
  formed(u) {
    return u.count > 0 && u.act !== 'rout' && u.act !== 'gone';
  }
  marching(u) {
    return !!u.dest && !u.sq && this.formed(u) && u.act !== 'melee';
  }
  allow(u, q) {
    return u.corps === q.corps ? SPACE.touch : SPACE.brush;
  }
  // Friends whose ground u must respect. Men at blows are a crowd, not a block: a unit that charges may join them.
  friends(u) {
    return this.sim.units.filter(
      q =>
        q !== u &&
        q.band !== u &&
        q.side === u.side &&
        this.formed(q) &&
        !(u.sq && u.sq === q.sq) &&
        !(q.act === 'melee' && u.act === 'charge'),
    );
  }

  carried(u) {
    return this.bands.has(u);
  }

  // ---------- where to march ----------
  goal(u) {
    const D = u.dest;
    if (!D || u.sq) return D;
    const moved = !u.wants || hypot(D.x - u.wants.x, D.z - u.wants.z) > 6 || abs(wrap(D.h - u.wants.h)) > 0.3;
    if ((moved || this.sim.t > u.lookT) && this.plans < SPACE.plans) {
      this.plans++;
      u.lookT = this.sim.t + SPACE.look;
      u.wants = { x: D.x, z: D.z, h: D.h };
      this.plan(u, D);
    }
    // Two that wait for each other: the later in the line stands fast while the other goes round.
    if (u.waits && u.waits.waits === u && this.marching(u.waits) && u.id > u.waits.id && u.stuck < SPACE.give)
      return null;
    const W = u.way;
    while (W && W.length && hypot(W[0].x - u.x, W[0].z - u.z) < 2.5) W.shift();
    if (W && W.length) return W[0];
    // The place itself, moved with the target when that moves.
    const s = u.shift;
    return s ? { x: D.x + s.x, z: D.z + s.z, h: D.h } : D;
  }
  plan(u, D) {
    const sim = this.sim,
      near = [];
    for (const q of this.friends(u)) near.push([hypot(q.x - u.x, q.z - u.z) + hypot(q.x - D.x, q.z - D.z), q]);
    near.sort((a, b) => a[0] - b[0]);
    const all = near.slice(0, SPACE.most).map(n => n[1]);
    // A friend on the march is not in the way for long; his place is where he is going, unless we have already waited for him.
    const still = all
      .filter(q => !this.marching(q) || u.stuck > SPACE.patience + (u.id % 4))
      .map(q => ({ q, b: block(sim, q), allow: this.allow(u, q) }));
    const taken = still.filter(o => !this.marching(o.q));
    for (const q of all)
      if (this.marching(q) && q.id < u.id) {
        const s = q.shift || { x: 0, z: 0 };
        taken.push({ q, b: block(sim, q, q.dest.x + s.x, q.dest.z + s.z, q.dest.h), allow: this.allow(u, q) });
      }
    u.shift = u.act === 'charge' ? null : this.room(u, D, taken);
    const G = u.shift ? { x: D.x + u.shift.x, z: D.z + u.shift.z, h: D.h } : D;
    // Keeps to the way it has chosen while that stays open.
    const N = u.way && u.way.length ? [{ x: u.x, z: u.z }, ...u.way] : null,
      last = N && N[N.length - 1];
    if (
      N &&
      !u.through &&
      hypot(last.gx - G.x, last.gz - G.z) < 4 &&
      u.stuck < 1 &&
      N.every((p, k) => !k || this.open(u, N[k - 1], p, still))
    )
      return;
    const way = this.route(u, G, still);
    if (way && way.length) {
      way[way.length - 1].gx = G.x;
      way[way.length - 1].gz = G.z;
    }
    u.way = way;
  }
  open(u, p, q, still) {
    const dx = q.x - p.x,
      dz = q.z - p.z,
      L = hypot(dx, dz);
    if (L < 0.5) return true;
    const lane = {
      x: (p.x + q.x) / 2,
      z: (p.z + q.z) / 2,
      s: dx / L,
      c: dz / L,
      w: (u.files * u.T.fileW) / 2,
      d: L / 2,
    };
    return still.every(o => overlap(lane, o.b) <= max(o.allow, 0.6));
  }
  // The nearest free ground to where it was sent. Beside a friend first, then behind.
  room(u, D, taken) {
    const sim = this.sim,
      free = (x, z) => {
        const b = block(sim, u, x, z, D.h);
        return taken.every(o => overlap(b, o.b) <= o.allow);
      };
    if (free(D.x, D.z)) return null;
    const s = sin(D.h),
      c = cos(D.h),
      keep = u.shift;
    if (keep && free(D.x + keep.x, D.z + keep.z)) return keep; // does not change its mind for nothing
    const mine = -c * (u.x - D.x) + s * (u.z - D.z) < 0 ? -1 : 1; // the side it comes from
    let best = null,
      cost = 1e9;
    for (let back = 0; back <= 60; back += 6)
      for (let lat = 0; lat <= 130; lat += 5)
        for (const g of lat ? [mine, -mine] : [1]) {
          const far = lat + back * 1.6 + (g === mine ? 0 : 3);
          if (far >= cost) continue;
          const x = -c * lat * g - s * back,
            z = s * lat * g - c * back;
          if (free(D.x + x, D.z + z)) {
            best = { x, z };
            cost = far;
          }
        }
    return best;
  }
  // The shortest way round, by way of the corners of the blocks between. A unit marches to its front, so it needs its whole width.
  route(u, G, still) {
    const wide = (u.files * u.T.fileW) / 2,
      a = { x: u.x, z: u.z };
    if (!still.length || hypot(G.x - a.x, G.z - a.z) < 3) return null;
    const open = (p, q) => this.open(u, p, q, still);
    if (open(a, G)) return null;
    const N = [a, G],
      room = wide + SPACE.clear,
      add = (x, z) => {
        if (
          still.every(o => {
            const b = o.b,
              dx = x - b.x,
              dz = z - b.z;
            return abs(dx * b.s + dz * b.c) > b.d + wide * 0.8 || abs(dx * b.c - dz * b.s) > b.w + wide * 0.8;
          })
        )
          N.push({ x, z });
      };
    // Straight out of the line before wheeling, and into the new place from behind.
    for (const k of [room + 6, -room - 6]) add(u.x + sin(u.h) * k, u.z + cos(u.h) * k);
    add(G.x - sin(G.h) * (room + 6), G.z - cos(G.h) * (room + 6));
    for (const { b } of still)
      for (const f of [-1, 1])
        for (const g of [-1, 1]) {
          const F = f * (b.d + room),
            S = g * (b.w + room);
          add(b.x + b.s * F + b.c * S, b.z + b.c * F - b.s * S);
        }
    const D = N.map((_, i) => (i ? 1e9 : 0)),
      from = N.map(() => -1),
      done = N.map(() => false);
    for (;;) {
      let i = -1;
      for (let k = 0; k < N.length; k++) if (!done[k] && D[k] < 1e9 && (i < 0 || D[k] < D[i])) i = k;
      if (i < 0) return null; // no way round: march up to them and wait
      if (i === 1) break;
      done[i] = true;
      for (let k = 1; k < N.length; k++) {
        if (done[k]) continue;
        const L = D[i] + hypot(N[k].x - N[i].x, N[k].z - N[i].z) + 8; // every turn costs time
        if (L < D[k] && open(N[i], N[k])) {
          D[k] = L;
          from[k] = i;
        }
      }
    }
    const way = [];
    for (let k = from[1]; k > 0; k = from[k]) way.unshift({ x: N[k].x, z: N[k].z, h: 0 });
    for (let k = 0; k < way.length; k++) {
      const q = way[k + 1] || G;
      way[k].h = atan2(q.x - way[k].x, q.z - way[k].z);
    }
    return way;
  }

  // ---------- every tick ----------
  step(dt) {
    const sim = this.sim;
    this.plans = 0;
    this.bands.step(dt);
    for (const u of sim.units) {
      const p = this.was.get(u);
      if (this.formed(u) && u.act !== 'melee' && !u.sq && !this.carried(u)) this.hold(u, p, dt);
      p.x = u.x;
      p.z = u.z;
      p.h = u.h;
    }
    if ((this.look -= dt) < 0) {
      this.look = 0.1;
      this.easeApart(0.1);
    }
    this.fileThrough(dt);
  }
  // Takes back a step that would carry u further into a friend.
  hold(u, p, dt) {
    if (u.x === p.x && u.z === p.z && u.h === p.h) {
      u.stuck = max(0, u.stuck - dt);
      if (!u.dest) u.waits = null;
      return;
    }
    // A unit that faces about has its front where its rear was; that is the same ground.
    if (abs(wrap(u.h - p.h)) > 2) {
      u.stuck = 0;
      return;
    }
    if (u.through && !this.passing(u)) {
      u.through = null;
      u.stuck = 0;
    }
    const sim = this.sim,
      now = block(sim, u),
      old = block(sim, u, p.x, p.z, p.h),
      reach = now.w + now.d;
    let halt = null;
    for (const q of sim.units) {
      if (
        q === u ||
        q.side !== u.side ||
        !this.formed(q) ||
        (q.act === 'melee' && u.act === 'charge') ||
        q.band === u ||
        u.through === q ||
        q.through === u
      )
        continue;
      const b = block(sim, q);
      if (hypot(b.x - now.x, b.z - now.z) > reach + b.w + b.d) continue;
      const by = overlap(now, b);
      if (by > this.allow(u, q) && by > overlap(old, b) + 1e-4) {
        halt = q;
        break;
      }
    }
    u.waits = halt;
    if (!halt) {
      u.stuck = max(0, u.stuck - dt * 0.5);
      return;
    }
    u.x = p.x;
    u.z = p.z;
    // It may still wheel if the ground allows that.
    if (overlap(block(sim, u), block(sim, halt)) > max(this.allow(u, halt), overlap(old, block(sim, halt)) + 1e-4))
      u.h = p.h;
    u.speed = 0;
    u.stuck += dt;
    // Nobody can get out of the way: the standing files open and the others go through between them.
    if (u.stuck > SPACE.give * (u.T.mounted || halt.T?.mounted ? 2 : 1) + (u.id % 5)) {
      u.through = halt;
      u.way = null;
    }
  }
  passing(u) {
    return (
      this.formed(u.through) &&
      this.marching(u) &&
      overlap(block(this.sim, u, u.x, u.z, u.h, 3), block(this.sim, u.through)) > 0
    );
  }
  // After losses, a fight or a rally two blocks can find themselves on the same ground: they edge apart.
  easeApart(dt) {
    const sim = this.sim,
      L = sim.units.filter(u => this.formed(u) && u.act !== 'melee'),
      push = {};
    for (let i = 0; i < L.length; i++)
      for (let k = i + 1; k < L.length; k++) {
        const a = L[i],
          b = L[k];
        if (
          a.side !== b.side ||
          (a.sq && a.sq === b.sq) ||
          a.through === b ||
          b.through === a ||
          (a.band && a.band === b.band) ||
          hypot(a.x - b.x, a.z - b.z) > 150
        )
          continue;
        const by = overlap(block(sim, a), block(sim, b), push);
        if (by <= this.allow(a, b)) continue;
        const free = u => !u.sq && !u.phase && !this.marching(u),
          fa = free(a),
          fb = free(b),
          s = min(by, SPACE.ease * dt) / (fa && fb ? 2 : 1);
        if (fa) this.shove(a, push.x * s, push.z * s);
        if (fb) this.shove(b, -push.x * s, -push.z * s);
      }
  }
  shove(u, x, z) {
    u.x += x;
    u.z += z;
    const p = this.was.get(u);
    p.x = u.x;
    p.z = u.z;
  }

  // Men who run, and units let through on purpose: round the end of a friendly block if it is near, otherwise between two files.
  fileThrough(dt) {
    const sim = this.sim;
    for (const u of sim.units) {
      const pass = this.formed(u) && u.through;
      if (u.act !== 'rout' && !pass) continue;
      const { mounted } = u.T;
      for (const q of sim.units) {
        if (q === u || q.side !== u.side || !this.formed(q) || q.act === 'melee' || q.sq || (pass && q !== pass))
          continue;
        const b = block(sim, q);
        if (hypot(b.x - u.cx, b.z - u.cz) > b.w + 90) continue;
        const L = q.T.fileW,
          odd = ((q.files - 1) / 2) % 1; // files stand at whole steps from the middle, or half steps
        for (let i = u.from; i < u.from + u.n0; i++) {
          if (sim.st[i] !== (pass ? ST.FORM : ST.ROUT)) continue;
          const dx = sim.x[i] - b.x,
            dz = sim.z[i] - b.z,
            lat = -b.c * dx + b.s * dz,
            deep = b.s * dx + b.c * dz;
          if (abs(deep) > b.d + 9 || abs(lat) > b.w + 0.6) continue;
          const end = b.w + 0.8 - abs(lat);
          let to;
          if (!pass && end < (mounted ? 22 : 6)) to = sign(lat || 1) * end;
          else {
            const k = lat / L - odd;
            to = (floor(k) + 0.5 - k) * L;
          }
          const s = clamp(to, -2.2 * dt, 2.2 * dt);
          sim.x[i] -= b.c * s;
          sim.z[i] += b.s * s;
        }
      }
    }
  }
}
