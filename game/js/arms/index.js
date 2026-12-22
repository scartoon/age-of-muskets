// Every arm of service. An arm is its figures (spacing, pace, reach) and what its men do in the ranks and hand to hand.
// To add one: write js/arms/<name>.js in the same form and list it here. A unit in a scenario names its arm with 'type'.
//
//   infantry, mounted, muskets, pikes   what others need to know about it. Ask for these, never for the name of the arm.
//   watch(sim, u)                       optional, once a tick for the unit. Its result reaches inRanks as 'watched'.
//   step(sim, u, dt)                    optional, takes over from moving, bayonets and musketry for the whole unit.
//   decide(commander, sim, u, now)      optional, how the opposing commander uses it.
//   inRanks(sim, u, i, dt, now)         one man in the ranks: choose his clip and do his work.
//   fight                               hand-to-hand figures and clips.
import { musket } from './musket.js';
import { pike } from './pike.js';
import { horse } from './horse.js';

// Every arm gets the same fields in the same order: the simulation asks for them for every man, and Chrome is faster that way.
const EVERY = { label: '', picture: '', infantry: false, mounted: false, muskets: false, pikes: false, person: false };
const HOOKS = { watch: null, step: null, inRanks: null, decide: null };
const complete = arms =>
  Object.fromEntries(Object.entries(arms).map(([id, arm]) => [id, { id, ...EVERY, ...HOOKS, ...arm }]));

export const ARMS = complete({ musket, pike, horse });
