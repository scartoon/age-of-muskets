// Marching, closing with the enemy, halting and falling back.
import { FIELD } from '../content/ground.js';
import { clamp, cos, sin } from '../core/maths.js';

const inField = v => clamp(v, -FIELD, FIELD);

/** { x, z, h, files?, pace? }: right-click on the ground, or drag out a line. */
export const move = {
  group: 'move',
  label: 'march',
  apply(sim, u, o) {
    if (o.files) sim.dress(u, o.files);
    u.dest = { x: inField(o.x), z: inField(o.z), h: o.h };
    u.pace = o.pace || 'walk';
    u.act = 'move';
    sim.word(u, 'march');
  },
  person(sim, g, o) {
    g.dest = { x: inField(o.x), z: inField(o.z) };
  },
};

/** { target, pace? }: right-click on an enemy. Musketeers stop at firing range. */
export const attack = {
  group: 'move',
  label: o => `engage ${o.target.short}`,
  apply(sim, u, o) {
    u.target = o.target;
    u.act = 'attack';
    u.pace = o.pace || 'walk';
  },
};

export const halt = {
  group: 'move',
  key: 'x',
  picture: 'rest',
  period: 'Reposez-vous',
  name: 'Halt',
  label: 'halt',
  tip: 'Stop where you are and straighten the line. Calls off a march or a charge.',
  keepsSquare: true,
  apply() {}, // every order of this group first stops the unit
  person(sim, g) {
    g.dest = null;
  },
};

export const back = {
  group: 'move',
  key: 'b',
  picture: 'shoulder',
  period: 'Demi-tour à droit',
  name: 'Fall back',
  label: 'fall back',
  tip: 'Turn and march 90 metres to the rear at a quick step. Leaving a hand-to-hand fight this way costs a lot of courage.',
  leavesMelee: true,
  apply(sim, u) {
    const h = u.h;
    u.dest = { x: u.x - sin(h) * 90, z: u.z - cos(h) * 90, h };
    u.pace = 'quick';
    u.act = 'move';
  },
};
