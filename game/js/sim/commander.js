// A plain opposing commander. It tells its troops to attack and leaves the rest to their officers (officers.js). It gives the
// same orders as the player and through the same couriers, when those are in play.
import { hypot } from '../core/maths.js';
import { Officers } from './officers.js';

export class Commander extends Officers {
  constructor(side, delay = 14) {
    super(side, delay);
  }

  before(sim, { mine }) {
    const idle = mine.filter(u => !u.task);
    if (idle.length) this.assign(sim, idle, { kind: 'attack' });
    this.followFoot(
      sim,
      mine.filter(u => !u.T.mounted),
    );
  }

  /** The general keeps behind the middle of the foot. */
  followFoot(sim, foot) {
    const g = sim.generals[this.side];
    if (!foot.length || g.dest) return;
    const x = foot.reduce((s, u) => s + u.x, 0) / foot.length,
      z = foot.reduce((s, u) => s + u.z, 0) / foot.length + (this.side ? 75 : -75);
    if (hypot(x - g.x, z - g.z) > 45) g.dest = { x, z };
  }
}
