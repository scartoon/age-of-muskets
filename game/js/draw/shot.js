// Fire and smoke of each shot. There are two sources: the priming at the lock, by the firer's right cheek, then the charge at the
// muzzle of his own piece. Both places follow from how the present and kneeling postures hold a musket of 1.12 m from lock to
// muzzle, and from the man's own height, lean and turn (the same sums as placeMan in crowd-shader.js).
import { PI, cos, floor, sin } from '../core/maths.js';

export const PAN = [-0.13, 1.45, 0.42]; // metres to the man's left, up, and ahead
export const MUZZLE = [-0.078, 1.42, 1.53];

/** The man who fires: h, the way his musket points, and at(...PAN) or at(...MUZZLE), that place on the field. low: he kneels. */
export function firer(seed, x0, z0, heading, ground, low) {
  const own = k => {
      const v = seed * k;
      return v - floor(v) - 0.5;
    },
    s = 1 + (seed - 0.5) * 0.12,
    h = heading + own(97.1) * 0.16,
    down = low ? 0.4 : 0;
  return {
    h: h + 0.02,
    at(x, y, z) {
      y = (y - down) * s;
      x = x * s + y * own(61.7) * 0.045;
      z = z * s + y * own(83.3) * 0.05;
      return [x0 + cos(h) * x + sin(h) * z, ground + y, z0 - sin(h) * x + cos(h) * z];
    },
  };
}

/** The priming goes off: flame and a small puff beside the lock. m: from firer(). grams: smoke, from js/content/weapons.js. */
export function flashPan(smoke, m, t, grams) {
  const p = m.at(...PAN);
  smoke.puff(...p, m.h - PI / 2, t, 2, grams);
  smoke.puff(...p, m.h - PI / 2, t, 3);
}
