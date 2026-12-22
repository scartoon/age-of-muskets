// Pikemen. They level the pike when something threatening comes near, and brace it against horse.
import { F } from '../content/facts.js';
import { C } from '../content/clips.js';
import { abs, atan2, hypot, wrap } from '../core/maths.js';

export const pike = {
  label: 'Pikemen',
  picture: 'pike', // its card: an engraving in img/
  infantry: true,
  pikes: true,
  clips: 'foot',
  figure: 'pike',
  fileW: 0.95,
  rankD: 1.3,
  walk: F.march,
  quick: 1.4,
  run: 3.2,
  runFrom: F.chargeFrom,
  spurt: 1.15,

  fight: {
    reach: 3.3,
    reachHorse: 3.3,
    pace: 1.9,
    turn: 5,
    elbow: 0.72,
    wound: F.pointWound,
    chance: (u, e, d) => (e.T.mounted ? 0.27 : d > 1.7 ? 0.19 : 0.09), // clumsy once the enemy is inside the point
    guard: () => C.pikeLevel,
    idle: () => C.pikeLevel,
    strike: () => C.pikeThrust,
    close: () => C.pikeRun,
    closeRate: 0.65,
  },

  /** Worked out once a tick for the unit: the enemy the pikes come down for, or false. */
  watch(sim, u) {
    const e = sim.pick(u, 45, 1.3);
    let threat = e && sim.up(e) && (e.act === 'charge' || e.T.mounted || sim.gap(u, e) < 22) ? e : false;
    if (threat && !u.levelled) sim.word(u, threat.T.mounted ? 'pikesHorse' : 'pikes');
    if (u.sq) {
      const off = e => hypot(e.cx - u.sq.x, e.cz - u.sq.z);
      threat = false;
      for (const e of sim.foes(u))
        if (e.T.mounted && sim.up(e) && off(e) < u.sq.half + 60 && (!threat || off(e) < off(threat))) threat = e;
    }
    u.levelled = !!threat;
    return threat;
  },

  inRanks(sim, u, i, dt, { moving, v, charging, facing, watched: threat }) {
    if (moving) {
      if (charging) sim.play(i, C.pikeRun, dt, v / 2.6);
      else sim.play(i, C.pikeWalk, dt, v / 1.35);
    } else if (u.sq && threat) {
      const thisFace = abs(wrap(atan2(threat.cx - u.sq.x, threat.cz - u.sq.z) - facing)) < 1.2;
      sim.play(i, thisFace ? (sim.seed[i] < 0.5 ? C.pikeBrace : C.pikeLevel) : C.pikeStand, dt);
    } else if (threat) {
      const r = sim.rank[i];
      sim.play(i, threat.T.mounted && r < 2 ? C.pikeBrace : r < 3 ? C.pikeLevel : C.pikeStand, dt);
    } else sim.play(i, C.pikeStand, dt);
  },
};
