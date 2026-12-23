// Musketeers and grenadiers: matchlocks, flintlocks and the plug bayonet.
import { F } from '../content/facts.js';
import { C, FOOT, PLUG } from '../content/clips.js';
import { max, min, sin } from '../core/maths.js';

export const musket = {
  label: 'Musketeers',
  picture: 'musk', // its card: an engraving in img/
  infantry: true, // forms square, needs pikes or bayonets against horse
  muskets: true, // takes the fire orders and carries plug bayonets
  clips: 'foot',
  figure: 'musket',
  // spacing in metres, pace in metres a second
  fileW: 1.12,
  rankD: 1.5,
  walk: F.march,
  quick: 1.45,
  run: F.charge,
  runFrom: F.chargeFrom,
  spurt: 1.15,

  fight: {
    reach: 1.6,
    reachHorse: 2, // up at a rider
    pace: 1.9,
    turn: 5,
    elbow: 0.72, // room a man needs, metres
    wound: F.pointWound,
    chance: (u, e) => (u.bay ? (e.T.mounted ? 0.15 : 0.17) : 0.075),
    guard: u => (u.bay ? C.guard : C.ready),
    idle: u => (u.bay ? C.guard : C.ready),
    strike: u => (u.bay ? C.thrust : C.club),
    close: u => (u.bay ? C.chargeRun : C.run),
    closeRate: 0.65,
  },

  /** One man who is neither presenting nor firing: he walks, kneels, fixes his bayonet, loads or stands. */
  inRanks(sim, u, i, dt, { moving, v, charging }) {
    if (u.duckT > 0 && sim.rank[i] < u.duck && !moving) {
      sim.play(i, C.kneel, dt);
      return;
    }
    if (sim.flinch[i] > 0) {
      sim.flinch[i] -= dt;
      sim.play(i, C.stagger, dt);
      return;
    }
    if (moving) {
      const running = charging || v > 2.3;
      sim.play(i, charging ? C.chargeRun : v > 2.3 ? C.run : C.walk, dt, running ? v / 3 : v / 1.35);
      return;
    }
    if (u.bay !== u.bayWant) {
      const rate = u.bayWant ? 1 : F.fixTime / F.drawTime;
      const name = u.bayWant ? 'fixBayonet' : 'drawBayonet';
      sim.play(i, C[name], dt, rate * (0.8 + sim.seed[i] * 0.5));
      if (sim.ct[i] > PLUG[name] * FOOT[C[name]].dur) sim.bayOn[i] = u.bayWant;
      return;
    }
    if (sim.bayOn[i] !== u.bay) sim.bayOn[i] = u.bay;
    if (!sim.loaded[i]) load(sim, u, i, dt);
    else if (u.bay) sim.play(i, C.guard, dt);
    else {
      const alert = (u.aim && u.mode !== 'hold') || (u.frac < 1 && sim.first[i] === 0);
      sim.play(i, alert ? C.ready : C.stand, dt);
    }
  },
};

/** Loading, or clearing a misfire. After three failures the ball has to be drawn. */
function load(sim, u, i, dt) {
  const failed = sim.snag[i],
    flint = sim.wp[i],
    clearing = failed && failed < 3;
  const clip = clearing
    ? flint
      ? C.clearFlint
      : C.clearMatch
    : u.side
      ? flint
        ? C.reloadFlintB
        : C.reloadMatchB // the Allies take their charges from a bandolier
      : flint
        ? C.reloadFlint
        : C.reloadMatch;
  const seconds = clearing ? (flint ? F.clearFlint : F.clearMatch) : failed ? F.drawCharge : u.reload[flint];
  sim.prog[i] +=
    ((dt * sim.rate[i]) / seconds / (1 + sim.fired[i] * F.fouling)) *
    (1 - u.fatigue * 0.25) *
    (u.morale < 40 ? 0.8 : 1);
  sim.clip[i] = clip;
  // the clip follows the work, not the clock: a man lingers over some steps and hurries others
  // at a trained man's pace: when his work takes longer, he waits at the end of it, he does not move more slowly
  const g = min(1, (sim.prog[i] * max(FOOT[clip].dur, seconds)) / (FOOT[clip].dur * 1.15));
  sim.ct[i] = (g + 0.13 * g * (1 - g) * sin(6.283 * (g * 2 + sim.seed[i]))) * FOOT[clip].dur;
  if (sim.prog[i] >= 1) {
    sim.loaded[i] = 1;
    if (failed >= 3) sim.snag[i] = 0;
  }
}
