// Horse. Man and mount are one figure.
import { F } from '../content/facts.js';
import { C } from '../content/clips.js';

export const horse = {
  label: 'Horse',
  picture: 'horse', // its card: an engraving in img/
  mounted: true,
  clips: 'horse',
  figure: 'horse',
  fileW: 1.25,
  rankD: 3.6,
  walk: 1.7,
  quick: F.trot,
  run: F.gallop,
  runFrom: F.gallopFrom,
  spurt: 1.1,

  fight: {
    reach: 1.9,
    reachHorse: 1.9,
    pace: 3.6,
    turn: 2.8,
    elbow: 1.35,
    wound: F.swordWound,
    chance: (u, e) => (e.T.mounted ? 0.15 : 0.25),
    guard: () => C.hMelee,
    idle: () => C.hStand,
    strike: () => C.hSlash,
    close: () => C.hTrot,
    closeRate: 0.8,
  },

  inRanks(sim, u, i, dt, { moving, v, charging }) {
    const rearing = u.refuse && u.act === 'charge';
    if (rearing && sim.seed[i] < 0.3 && sim.clip[i] !== C.hRear) sim.play(i, C.hRear, dt);
    else if (v > 6) sim.play(i, charging ? C.hCharge : C.hGallop, dt, v / F.gallop);
    else if (v > 2.6) sim.play(i, charging ? C.hCharge : C.hTrot, dt, v / 4);
    else if (moving) sim.play(i, C.hWalk, dt, v / 1.8);
    else sim.play(i, C.hStand, dt);
  },
};
