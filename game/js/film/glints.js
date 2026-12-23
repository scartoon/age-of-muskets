// Fire seen from afar. Beyond FILM.reach no man goes through his own drill, so his shot is not drawn there; yet along a distant
// line the flashes are what one sees first. They follow the battle's own list of volleys and cannon shots (B.shots).
import { cos, hypot, min, sin } from '../core/maths.js';
import { FIRE } from '../draw/fire.js';

export const GLINTS = {
  to: 3500, // metres from the eye
  most: 14, // flames for one volley, each for several men
  ragged: 0.45, // seconds between the first and the last musket of a volley, as in the close view
};

export class Glints {
  /** near(u): is this unit drawn man by man? */
  constructor(B, fire, height, near) {
    Object.assign(this, { B, fire, height, near });
    this.last = 0;
  }

  frame(eye) {
    const { shots, units, t } = this.B;
    let k = shots?.length ?? 0;
    const upTo = k ? shots[k - 1].n : this.last;
    for (; k-- > 0 && shots[k].n > this.last;) {
      const s = shots[k];
      if (t - s.t < 1.5 && hypot(s.x - eye.x, s.z - eye.z) < GLINTS.to && !this.near(units[s.unit])) this.show(s);
    }
    this.last = upTo;
  }

  show(s) {
    const gun = s.by === 'gun',
      n = gun ? 1 : min(GLINTS.most, s.men),
      size = gun ? 1 : min(2.2, (s.men / n) ** 0.5);
    for (let i = 0; i < n; i++) {
      const on = gun ? 0 : ((i + Math.random()) / n - 0.5) * s.w,
        x = s.x - cos(s.h) * on,
        z = s.z + sin(s.h) * on,
        late = gun ? 0 : Math.random() * GLINTS.ragged;
      this.fire.tongue(
        [x, this.height(x, z) + (gun ? 1.1 : 1.4), z],
        s.h,
        0.03,
        gun ? FIRE.cannon : FIRE.muzzle,
        size,
        s.t + late,
        0,
      );
    }
  }
}
