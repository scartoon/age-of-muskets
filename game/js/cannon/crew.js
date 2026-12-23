// The pieces of a battery, the steps of serving them, and where each man of the crew stands.
import { G, PIECES, SPACING } from './data.js';
import { sin, cos, random, floor, FORM } from './maths.js';

// The steps of serving a gun, as shares of the whole time. Order and tasks: Saint-Remy, in Chandler pp. 206 to 207.
export const STEPS = {
  stop: 0.05,
  sponge: 0.16,
  powder: 0.36,
  ram: 0.5,
  ball: 0.57,
  wad: 0.67,
  prime: 0.73,
  up: 0.89,
  lay: 1,
};

export function gunsOf(s, u) {
  if (u.guns) return u.guns;
  const p = PIECES[u.piece];
  u.guns = [];
  u.want = 'auto';
  u.range = G.range;
  for (let k = 0; k < u.pieces; k++) {
    const o = place(u, k, u.pieces, {});
    u.guns.push({
      u,
      home: u,
      side: u.side,
      piece: p,
      k,
      x: o.x,
      z: o.z,
      h: u.h,
      el: 0,
      loaded: 'shot',
      prog: 1,
      back: 0,
      roll: 0,
      wheel: 0,
      shots: 0,
      shot: G.shotRounds,
      case: G.caseRounds,
      aim: null,
      laid: 0,
      light: 0,
      seed: random(),
    });
  }
  return u.guns;
}

export function place(u, k, n, o) {
  const l = (k - (n - 1) / 2) * SPACING,
    s = sin(u.h),
    c = cos(u.h);
  o.x = u.x - c * l - s * 2.4;
  o.z = u.z + s * l - c * 2.4;
  return o;
}

// Where each man stands. Role 0 vent, 1 match and powder, 2 rammer, 3 ball, 4 and 5 trail, 6 and 7 wheels; the others wait behind.
const POST = [
  [0.75, -0.75],
  [-1.35, -1.1],
  [0.5, 1.55],
  [-0.52, 1.6],
  [0.75, -2.3],
  [-0.75, -2.3],
  [1.25, 0.1],
  [-1.25, 0.1],
  [-2, -5.2],
  [-0.7, -5.6],
  [0.7, -5.4],
  [2, -5.8],
];
export const ROPE = 0.8; // metres from the middle of the gun to the drag ropes, which hook on to the ends of the axle
export function post(s, g, r, o) {
  const p = g.piece,
    L = p.barrel * 0.62;
  let [a, f] = POST[r % 12];
  if (r > 11) f -= 1.4 * floor(r / 12);
  if (r === 2 || r === 3) f = L + (r === 2 ? 0.25 : 0.12);
  if (r === 4 || r === 5) f = -p.trail - 0.1;
  if (r === 0) f = -p.barrel * 0.38;
  if (g.stage === 'clear' && r < 8) a += Math.sign(a) * (r === 2 || r === 3 ? 1.5 : 0.7); // stand clear of the recoil
  if (g.stage === 'up' || g.moving) {
    // moved by hand: six on the drag ropes, three of which belonged to an English gun of 1694 (Chandler); two at the wheels
    if (r < 6) {
      a = (r === 0 || r === 2 || r === 4 ? 1 : -1) * (ROPE + 0.27);
      f = 1.9 + [2, 2, 0, 0, 1, 1][r] * 1.05;
    } else if (r < 8) {
      a = r === 6 ? 0.74 : -0.74;
      f = -p.wheel - 0.5;
    }
    if (g.moving && r > 7) f = -p.trail - 2.4 - (r - 8) * 0.5;
  }
  const h = sin(g.h),
    c = cos(g.h);
  o.x = g.x + c * -a + h * f;
  o.z = g.z - h * -a + c * f;
  o.a = a;
  return o; // a: metres to the right of the barrel
}

export function crewSlot(s, u, i, o) {
  const L = gunsOf(s, u),
    j = i - u.from,
    g = L[j % L.length] || L[0];
  if (!g) {
    o.x = u.x;
    o.z = u.z;
    return o;
  }
  return post(s, g, floor(j / L.length), o);
}

// Living gunners are shared out among the guns; the first eight at each gun have a task.
export const crewOf = (s, u) => {
  const n = u.guns.length,
    L = u.guns.map(() => []);
  let k = 0;
  for (let i = u.from; i < u.from + u.n0; i++) if (s.st[i] === FORM && !(s.down[i] > 0)) L[k++ % n].push(i);
  return L;
};
