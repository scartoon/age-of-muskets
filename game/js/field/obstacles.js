// What men, horses and guns cannot go through: houses, farmyards, churches, mills and trees. A body of men that meets one parts to
// either side and closes up behind it, file by file, and nobody is ever let inside. How far ahead the files begin to part and how
// close they crowd together are our estimates; the drill books only say that files double and return to their places.
import { abs, cos, floor, hypot, max, min, sin } from '../core/maths.js';

const { sign } = Math;

const CELL = 40, // metres
  LANE = 2, // metres, beyond the room at either wall: a lane narrower than this is no way for a company
  LATE = 8; // metres by which we look further than the unit itself

export class Obstacles {
  constructor() {
    this.cells = new Map();
    this.count = 0;
    this.largest = 0; // half the length of the largest thing
  }

  /** A box lying turned by 'turn', half as wide as 'a' and half as long as 'b'. A tree: a = b = its radius, round. */
  add(x, z, turn, a, b, round = false) {
    const o = { id: this.count++, x, z, c: cos(turn), s: sin(turn), a, b, round };
    this.largest = max(this.largest, hypot(a, b));
    const key = `${floor(x / CELL)},${floor(z / CELL)}`;
    if (!this.cells.has(key)) this.cells.set(key, []);
    this.cells.get(key).push(o);
    return o;
  }

  /** Takes away what add() gave. */
  take(o) {
    const at = this.cells.get(`${floor(o.x / CELL)},${floor(o.z / CELL)}`);
    if (at?.includes(o)) at.splice(at.indexOf(o), 1);
  }

  /**
   * All that a unit at x, z, facing h, half as wide as w and half as deep as d, may meet. room: metres kept clear of a wall; late: how
   * far the last of them is from his place. early: metres before and behind it that matter too; things: what can move and is not in the list,
   * as { id, x, z, c, s, a, b }; spread: how far to the side they make room, as a multiple of its breadth.
   * { solid: the things themselves, for keepOut(); blocks: what the files part before, for part() }
   */
  near(x, z, h, w, d, room, late = 0, { early = 0, things = [], spread = 1.3 } = {}) {
    const c = cos(h),
      s = sin(h);
    const look = late => {
      const far = hypot(w, d) + this.largest + 15 + late + early,
        found = [],
        see = o => {
          const dx = o.x - x,
            dz = o.z - z,
            right = dz * s - dx * c,
            ahead = dx * s + dz * c,
            // its breadth and depth as the unit meets it
            k = abs(o.c * c + o.s * s),
            q = abs(o.s * c - o.c * s),
            W = (o.round ? o.a : o.a * k + o.b * q) + room,
            A = (o.round ? o.a : o.b * k + o.a * q) + room;
          if (abs(right) - W * (1 + spread) - late > w || abs(ahead) - A - max(W * 1.8, early) - late > d) return;
          found.push({ id: o.id, round: o.round, right, ahead, W, A, o });
        };
      for (const o of things) see(o);
      for (let i = floor((x - far) / CELL); i <= floor((x + far) / CELL); i++)
        for (let j = floor((z - far) / CELL); j <= floor((z + far) / CELL); j++)
          for (const o of this.cells.get(`${i},${j}`) ?? []) see(o);
      return found.sort((a, b) => a.id - b.id);
    };
    let found = look(LATE + late);
    const blocks = joined(
        found.map(e => ({ ...e })),
        spread,
      ),
      aside = 2 * blocks.reduce((a, e) => max(a, e.W), 0); // so far may men have to step aside, and there they may meet something else
    if (aside > LATE) found = look(LATE + late + aside);
    return { solid: found.map(e => e.o), blocks };
  }
}

/** Houses with no way through between them count as one. */
function joined(blocks, spread) {
  for (let again = true; again;) {
    again = false;
    for (let i = 0; i < blocks.length; i++)
      for (let j = i + 1; j < blocks.length; j++) {
        const a = blocks[i],
          b = blocks[j];
        if (a.round || b.round) continue;
        if (abs(a.right - b.right) > a.W + b.W + LANE || abs(a.ahead - b.ahead) > a.A + b.A + LANE) continue;
        const span = (p, q, P, Q) => [min(p - P, q - Q), max(p + P, q + Q)],
          [l, r] = span(a.right, b.right, a.W, b.W),
          [n, f] = span(a.ahead, b.ahead, a.A, b.A);
        Object.assign(a, { right: (l + r) / 2, W: (r - l) / 2, ahead: (n + f) / 2, A: (f - n) / 2 });
        blocks.splice(j, 1);
        j = i; // the larger block may now touch others
        again = true;
      }
  }
  for (const a of blocks) {
    a.crowd = a.W * spread + 0.6; // men within this much of its side make room for the others
    a.begin = a.W * 1.8 + 1; // metres before it that they start to part
  }
  return blocks;
}

/** Where the place 'right' and 'ahead' of the unit's middle goes to: metres to the right. */
export function part({ blocks }, right, ahead) {
  for (const e of blocks) {
    const y = right - e.right,
      off = abs(ahead - e.ahead) - e.A,
      wide = e.W + e.crowd;
    if (off >= e.begin || abs(y) >= wide) continue;
    const u = off <= 0 ? 1 : 1 - off / e.begin,
      r = u * u * (3 - 2 * u),
      to = (y < 0 ? -1 : 1) * (e.W + (abs(y) * e.crowd) / wide);
    right += r * (to - y);
  }
  return right;
}

/**
 * Keeps a man at p [x, z] out of everything, room metres from its walls. to: where he wants to go, from: where he stood; go: metres he can walk
 * now, of which he uses what is left to get round. Changes p; true if something stood in his way.
 */
export function keepOut({ solid }, p, room, to = null, from = [...p], go = 0) {
  let met = false;
  const left = (x, z) => max(0, go - hypot(x - from[0], z - from[1]));
  for (let turn = 0; turn < 2; turn++)
    for (const o of solid) {
      const dx = p[0] - o.x,
        dz = p[1] - o.z;
      if (o.round) {
        const d = hypot(dx, dz),
          R = o.a + room;
        if (d >= R) continue;
        met = true;
        const nx = d > 0.01 ? dx / d : 1,
          nz = d > 0.01 ? dz / d : 0;
        p[0] = o.x + nx * R;
        p[1] = o.z + nz * R;
        if (to && !turn) {
          const side = sign((to[0] - p[0]) * -nz + (to[1] - p[1]) * nx) || 1;
          const more = left(p[0], p[1]) * side;
          p[0] -= nz * more;
          p[1] += nx * more;
        }
        continue;
      }
      let a = dx * o.c - dz * o.s,
        b = dx * o.s + dz * o.c;
      const A = o.a + room,
        B = o.b + room;
      if (abs(a) >= A || abs(b) >= B) continue;
      met = true;
      const end = B - abs(b) < A - abs(a); // the nearer wall: an end or a long side
      if (end) b = (b < 0 ? -1 : 1) * B;
      else a = (a < 0 ? -1 : 1) * A;
      if (to && !turn) {
        // along the wall: towards his place, or to the nearer corner if that lies straight behind the house
        const ex = to[0] - o.x,
          ez = to[1] - o.z,
          ta = ex * o.c - ez * o.s,
          tb = ex * o.s + ez * o.c,
          more = left(o.x + a * o.c + b * o.s, o.z - a * o.s + b * o.c);
        if (end) {
          const behind = tb * b < 0 && abs(ta) < A;
          a += behind ? (a < 0 ? -more : more) : max(-more, min(more, ta - a));
        } else {
          const behind = ta * a < 0 && abs(tb) < B;
          b += behind ? (b < 0 ? -more : more) : max(-more, min(more, tb - b));
        }
      }
      p[0] = o.x + a * o.c + b * o.s;
      p[1] = o.z - a * o.s + b * o.c;
    }
  // between walls that nearly touch he may have been pushed from one into the other: then he waits where he is
  if (met && !clear(solid, p[0], p[1], room)) {
    let q = [...from];
    for (let r = 1; !clear(solid, q[0], q[1], room) && r < 40; r += 0.5)
      for (let a = 0; a < 6.28; a += 1 / r) {
        q = [from[0] + r * cos(a), from[1] + r * sin(a)];
        if (clear(solid, q[0], q[1], room)) break;
      }
    [p[0], p[1]] = q;
  }
  return met;
}

/** Is this spot outside everything? A hair's breadth counts as outside. */
function clear(solid, x, z, room) {
  const near = room - 0.01;
  for (const o of solid) {
    const dx = x - o.x,
      dz = z - o.z;
    if (
      o.round
        ? hypot(dx, dz) < o.a + near
        : abs(dx * o.c - dz * o.s) < o.a + near && abs(dx * o.s + dz * o.c) < o.b + near
    )
      return false;
  }
  return true;
}

let made = 1e6;
/** Something that can move, for near(): whatever stands between two points, half as wide as a. o: the one from before, to be used again. */
export function thing(x, z, X, Z, a, side, o = { id: made++, round: false }) {
  const l = hypot(X - x, Z - z) || 1e-6;
  return Object.assign(o, { x: (x + X) / 2, z: (z + Z) / 2, s: (X - x) / l, c: (Z - z) / l, a, b: l / 2, side });
}

/** Open ground. */
export const OPEN = { solid: [], blocks: [] };
