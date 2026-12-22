// Draws the fire and smoke of the shots that the simulation reports.
import { height } from '../content/ground.js';
import { firer, flashPan, MUZZLE } from './shot.js';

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
    return firer(this.game.sim.seed[e.i], e.x, e.z, e.h, height(e.x, e.z), e.low);
  }

  pan(e, m) {
    flashPan(this.game.view.smoke, m, this.game.sim.t, e.gun.pan);
  }
}
