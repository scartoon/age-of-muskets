// Fire and smoke of each shot. There are two sources: the priming at the lock, by the firer's right cheek, then the charge at the
// muzzle of his own piece. Both places follow from how the present and kneeling postures hold a musket of 1.12 m from lock to
// muzzle, and from the man's own height, lean and turn (the same sums as placeMan in crowd-shader.js).
import { height } from '../content/ground.js';
import { PI, cos, floor, sin } from '../core/maths.js';

const PAN = [-0.13, 1.45, 0.42]; // metres to the man's left, up, and ahead
const MUZZLE = [-0.078, 1.42, 1.53];

export class Firing {
  constructor(game) {
    this.game = game;
    this.on = {
      shot(e) {
        const { view, sim } = game,
          m = this.firer(e);
        this.pan(e, m);
        view.smoke.shot(...m.at(...MUZZLE), m.h, sim.t + e.lag, e.gun.muzzle, e.gun.jet);
      },
      misfire(e) {
        if (e.pan) this.pan(e, this.firer(e));
      },
    };
  }

  firer(e) {
    const { sim } = this.game,
      own = k => {
        const v = sim.seed[e.i] * k;
        return v - floor(v) - 0.5;
      },
      s = 1 + (sim.seed[e.i] - 0.5) * 0.12,
      h = e.h + own(97.1) * 0.16,
      ground = height(e.x, e.z),
      low = e.low ? 0.4 : 0;
    return {
      h: h + 0.02,
      at: (x, y, z) => {
        y = (y - low) * s;
        x = x * s + y * own(61.7) * 0.045;
        z = z * s + y * own(83.3) * 0.05;
        return [e.x + cos(h) * x + sin(h) * z, ground + y, e.z - sin(h) * x + cos(h) * z];
      },
    };
  }

  pan(e, m) {
    const { smoke } = this.game.view,
      p = m.at(...PAN);
    smoke.puff(...p, m.h - PI / 2, this.game.sim.t, 2, e.gun.pan);
    smoke.puff(...p, m.h - PI / 2, this.game.sim.t, 3);
  }
}
