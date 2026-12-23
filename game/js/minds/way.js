// How a man finds his own way: away from the danger or to the rear, round units that stand in order, round houses and trees.
// Nobody runs through a formed battalion: it would not open for him, and its pikes were kept down against friend and foe alike.
import { keepOut } from '../field/obstacles.js';
import { atan2, cos, hypot, max, min, sin, wrap } from '../core/maths.js';

export const WAY = {
  ahead: 26, // metres at which he sees that somebody stands in his way
  room: 1.8, // metres he keeps from their flank
  far: 24, // metres that the running crowd is deep and wide on either side of its middle, beyond the front it had
};
const D = [0, 0];

/**
 * Bends the way (dx, dz, of length 1) of a man at x, z so that he goes round every ground in 'formed' that does not belong to 'own'.
 * bias: which way he goes if both are as good, 0 to 1. Returns D: the new way.
 */
export function round(formed, own, x, z, dx, dz, bias) {
  D[0] = dx;
  D[1] = dz;
  for (const g of formed) {
    if (g.u === own) continue;
    const X = x - g.x,
      Z = z - g.z,
      A = g.a + WAY.room,
      B = g.b + WAY.room + 1.6; // the sergeants and officers stand behind
    if (X * X + Z * Z > (A + B + WAY.ahead) ** 2) continue;
    // in the ground's own frame: l along its front, f across it
    const l = X * g.c - Z * g.s,
      f = X * g.s + Z * g.c,
      dl = D[0] * g.c - D[1] * g.s,
      df = D[0] * g.s + D[1] * g.c,
      side = Math.abs(l) > 4 ? Math.sign(l) : Math.sign(bias - 0.5);
    let nl = dl,
      nf = df;
    if (Math.abs(l) < A && Math.abs(f) < B) {
      // already among them: out by the nearer side
      if (A - Math.abs(l) < B - Math.abs(f)) nl = side * 2;
      else [nl, nf] = [dl + side * 0.8, (f < 0 ? -1 : 1) * 1.2];
    } else {
      // does he run into it? enter: metres until then
      const enter = max(hit(l, dl, A), hit(f, df, B)),
        leave = min(hit(l, dl, -A), hit(f, df, -B));
      if (enter > leave || leave < 0 || enter > WAY.ahead) continue;
      const k = 1 - max(0, enter) / WAY.ahead;
      nl = dl * (1 - k) + side * k * 1.8;
      nf = df * (1 - k);
    }
    const n = hypot(nl, nf) || 1;
    D[0] = (nl * g.c + nf * g.s) / n;
    D[1] = (nf * g.c - nl * g.s) / n;
  }
  return D;
}
/** Metres along d from p until the nearer side of a strip as wide as A to either side; with -A, the farther side. */
const hit = (p, d, A) =>
  Math.abs(d) < 1e-6 ? (Math.abs(p) < Math.abs(A) ? -A * 1e9 : A * 1e9) : (-p - Math.sign(d) * A) / d;

/** One step of a man in flight. o: { x, z, h, fx, fz (his place from the middle of the crowd), seed }. Sets o.off: metres from that place. */
export function run(minds, s, o, dt) {
  const { u } = s,
    v = max(1.6, u.speed || 2.4),
    // the crowd loses its front and draws together, more in breadth than in depth
    wide = max(WAY.far, u.w * 0.42);
  let r = hypot(o.fx, o.fz);
  if (r > wide) {
    const k = 1 - min(0.05, dt * 0.05);
    o.fx *= k;
    o.fz *= k;
    r *= k;
  }
  const lead = 9,
    n = sin(s.h),
    c = cos(s.h);
  let dx = s.x + o.fx + n * lead - o.x,
    dz = s.z + o.fz + c * lead - o.z;
  const late = (dx - n * lead) * n + (dz - c * lead) * c, // metres he is behind his place
    l = hypot(dx, dz) || 1;
  o.off = hypot(s.x + o.fx - o.x, s.z + o.fz - o.z);
  [dx, dz] = round(minds.formed, u, o.x, o.z, dx / l, dz / l, o.seed);
  // he does not turn on the spot, and looks where he runs
  const want = atan2(dx, dz),
    swerve = 0.25 * sin(minds.troops.t * (0.5 + o.seed) + o.seed * 40);
  o.h += wrap(want + swerve - o.h) * min(1, dt * 4.5);
  const own = 0.88 + 0.3 * ((o.seed * 337) % 1),
    pace = v * own * max(0.6, min(1.5, 1 + late * 0.03)) * max(0.25, cos(wrap(want - o.h))),
    go = min(u.type === 'horse' ? 9 : 5.2, pace) * dt,
    p = [o.x + sin(o.h) * go, o.z + cos(o.h) * go];
  if (s.near.solid.length) keepOut(s.near, p, s.room, [o.x + dx * 14, o.z + dz * 14], [o.x, o.z], go);
  o.x = p[0];
  o.z = p[1];
}
