// Fire by ranks in its older form: the front rank marches out, fires, turns about and goes back through the gaps between the
// files to load behind the others, who each step up a place (Chandler, pp. 111 and 115).
//
//   u.filing       set while a unit fires this way: { stage, t, idle, pause }
//   sim.way[i]     where a man is on his round: PLACE in the ranks, OUT in front, ASIDE turning into the gap, BACK on his way to the rear
import { F } from '../content/facts.js';
import { random } from '../core/random.js';
import { ST } from './states.js';

const PLACE = 0,
  OUT = 1,
  ASIDE = 2,
  BACK = 3;
const HALF = 0.5; // the gap he goes through lies half a file to his left

/** Calls fn for every man still in the ranks. */
function each(sim, u, fn) {
  for (let i = u.from; i < u.from + u.n0; i++) if (sim.st[i] < ST.MELEE) fn(i);
}

/** Back to an ordinary line: another order, a charge, broken nerve. Everyone makes for the place he now has. */
export function stopFiling(sim, u) {
  if (!u.filing) return;
  u.filing = null;
  for (let i = u.from; i < u.from + u.n0; i++) sim.way[i] = PLACE;
}

/** Moves the place 'o' of a man on his round. lat, back: metres in the unit's own frame. */
export function wayOf(sim, u, i, lat, back) {
  const way = sim.way[i];
  if (way === OUT) return [lat, back - F.stepOut];
  const gap = lat + u.T.fileW * HALF;
  return way === ASIDE ? [gap, -F.stepOut * 0.6] : [gap, back];
}

/** He has reached the point he was making for, or as good as. */
export function onWay(sim, u, i, left) {
  if (sim.way[i] === ASIDE && left < 0.35) sim.way[i] = BACK;
  else if (sim.way[i] === BACK && left < 0.5) sim.way[i] = PLACE;
}
export const goesBack = (sim, i) => sim.way[i] >= ASIDE;

export function stepFiling(sim, u, dt) {
  const f = (u.filing ??= { stage: 'wait', t: 0, idle: 0 });
  f.idle = 0;
  f.t += dt;
  const next = stage => {
    f.stage = stage;
    f.t = 0;
  };
  if (f.stage === 'wait') {
    let front = 0,
      loaded = 0,
      walking = 0;
    each(sim, u, i => {
      if (sim.rank[i]) return;
      front++;
      loaded += sim.loaded[i];
      walking += sim.way[i] !== PLACE;
    });
    if (!front) {
      if (f.t > 1) stepUp(sim, u);
      return;
    }
    const due = f.t > f.pause || f.pause === undefined;
    if (walking || !loaded || !due || (loaded < front * 0.7 && f.t < 20)) return;
    each(sim, u, i => sim.rank[i] === 0 && (sim.way[i] = OUT));
    next('out');
  } else if (f.stage === 'out') {
    if (f.t < F.stepOut / u.T.walk + 0.8) return;
    let any = false;
    each(sim, u, i => {
      if (sim.way[i] !== OUT || sim.st[i] !== ST.FORM || !sim.loaded[i]) return;
      any = true;
      sim.st[i] = ST.PRESENT;
      sim.t0[i] = -2 - random() * 0.4; // each fires in his own moment, close to the others
    });
    if (any) sim.word(u, 'present');
    next('aim');
  } else if (f.stage === 'aim') {
    if (f.t < 2) return;
    sim.word(u, 'fire');
    next('fire');
  } else if (f.t > 2.2) {
    each(sim, u, i => sim.way[i] === OUT && (sim.way[i] = ASIDE));
    stepUp(sim, u);
    // so that the last rank has just loaded when its turn comes: loading, and the walk to the rear
    const round = sim.reloadOf(u) * 1.12 + (u.ranks * u.T.rankD + 2 * F.stepOut) / u.T.walk,
      turn = F.stepOut / u.T.walk + 0.8 + 2 + 2.2;
    f.pause = Math.max(0.5, round / Math.max(1, u.ranks - 1) - turn);
    next('wait');
  }
}

/** The front rank becomes the last, and every other moves up one. */
function stepUp(sim, u) {
  each(sim, u, i => (sim.rank[i] = sim.rank[i] ? sim.rank[i] - 1 : u.ranks - 1));
}
