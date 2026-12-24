// The pikemen of a battalion in the closer view: how many, where they stand, and what they do with their pikes. The map's battle counts
// them among the battalion's men and decides everything; here they only do what it tells. The evidence is in README.md, "Pikemen".
import { C, CLIPS } from '../content/clips.js';
import { F } from '../content/facts.js';
import { abs, atan2, floor, hypot, max, min, round, wrap } from '../core/maths.js';
import { behind } from './shape.js';

export const PIKES = {
  beside: [0, 0.21, 0.3, 0.3, 0.3], // metres to the right, by rank
  share: F.pikeShare, // of the men
  none: /fusiliers|bombardiers|dragons|dragoons/i, // regiments of the artillery, and dragoons on foot: no pikes
  foot: 75, // metres, a hundred paces: the pikes come down against foot when attacking
  horse: 140, // metres from horse that is charging the battalion
  box: 200, // metres from any horse, in the square
  apart: 1.3, // metres that they stay farther from the enemy hand to hand than the musketeers: a pike reaches four metres
  down: 1.1, // seconds in which a pike comes down, and goes up again
  home: 0.45, // seconds until a thrust arrives
  lost: 0.7, // of a broken battalion's pikemen throw the pike away
};

/** Has this unit pikes? */
export const has = u => u.type === 'foot' && u.pikes !== 0 && !PIKES.none.test(u.name ?? '');

/** The files of the pikes, in the middle of the line: [first, one past the last]. */
export function block(u, files) {
  const n = has(u) ? round(files * PIKES.share) : 0,
    a = floor((files - n) / 2);
  return [a, a + n];
}

/** Who carries a pike. */
export function arm(s, n) {
  const [a, b] = (s.pikes = block(s.u, s.files));
  s.pike = Uint8Array.from({ length: n }, (_, i) => (i % s.files >= a && i % s.files < b ? 1 : 0));
  s.low = new Float32Array(n); // how far each pike has come down, 0 to 1
  s.how = new Uint8Array(n); // the movement it comes down with
  s.foe = null;
  s.told = 0; // seconds since they were told to
}

/**
 * Puts every man in his place in the grid: in line the pikes in the middle; in the square one row of them round the outside, the
 * musketeers sheltered behind. Everyone keeps to the side he was on, so that few have to cross.
 */
export function arrange(s) {
  const { grid, files, pike, form } = s,
    [a, b] = s.pikes,
    all = [[], []];
  if (a === b) return;
  for (let f = 0; f < files; f++)
    for (let r = 0; r < form.ranks; r++) {
      const i = grid[r * files + f];
      if (i >= 0) all[pike[i]].push(i);
    }
  grid.fill(-1);
  const [guns, pikes] = all,
    fill = (men, places) => {
      // the places are given in the order of ranks; those that are taken are gone through from left to right
      places.length = min(places.length, men.length);
      places.sort((p, q) => (p % files) - (q % files) || p - q);
      places.forEach((q, k) => (grid[q] = men[k]));
      return men.slice(places.length);
    },
    left = [],
    mid = [];
  for (let r = 0; r < form.ranks; r++)
    for (let f = 0; f < files; f++) {
      const q = (behind(files, f) && s.boxed ? form.ranks - 1 - r : r) * files + f; // r from the outside
      (s.boxed ? r === 0 : f >= a && f < b) ? mid.push(q) : left.push(q);
    }
  const over = [...fill(pikes, mid), ...fill(guns, left)];
  for (let q = 0; q < grid.length && over.length; q++) if (grid[q] < 0) grid[q] = over.pop();
}

/** The files with musketeers in them, from the left. */
export function lanes(s) {
  const [a, b] = s.pikes,
    list = [];
  for (let f = 0; f < s.files; f++) if (s.boxed || f < a || f >= b) list.push(f);
  return list;
}

/** Whom do the pikes come down for? u.alarm, if the map's battle says so; else horse that is charging them, and foot that they attack. */
function danger(s, units) {
  const { u } = s;
  if (u.state === 'broken' || u.fall || u.rests) return null; // js/rally.js: they form again behind the lines
  if (u.alarm !== undefined && u.alarm !== null) return u.alarm;
  let best = null,
    near = 1e9;
  for (const o of units) {
    if (o.side === u.side || o.type === 'gun' || o.state === 'gone' || o.state === 'broken') continue;
    if (o.beaten && o.state !== 'melee') continue;
    const d = hypot(o.x - u.x, o.z - u.z),
      melee = o.state === 'melee' && u.state === 'melee' && d < 60,
      on =
        o.type === 'horse'
          ? s.boxed
            ? d < PIKES.box
            : d < PIKES.horse &&
              (melee || (o.state === 'melee' && d < 45) || (o.state === 'charging' && (!o.foe || o.foe === u)))
          : melee || (u.state === 'moving' && u.b?.order === 'attack' && d < PIKES.foot);
    if (on && d < near) [best, near] = [o, d];
  }
  return best;
}

/** Once a picture, for the unit. */
export function watch(s, units, dt) {
  const e = danger(s, units);
  if (!!e !== !!s.foe) s.told = 0;
  s.told += dt;
  s.foe = e;
  s.idle = s.calm && !(s.u.speed > 0.1) ? (s.idle ?? 0) + dt : 0; // seconds they have stood with nothing to fear
}

/**
 * A levelled pike reaches past the men in front of him: those of the second and third rank step half a file to the right,
 * so that their shafts lie between the files and not in anybody's back. OURS: 'beside', chosen for files of 0.95 m.
 */
export const between = (s, i) => (s.low[i] > 0 ? (PIKES.beside[s.rank[i] % (s.form.ranks + 1)] ?? 0) * s.low[i] : 0);

/** One pikeman. r: his rank from the front, or from the outside of the square. play is that of Troops. */
export function handle(troops, s, i, r, dt) {
  r %= s.form.ranks + 1; // in a column every division has its own first rank
  const { u, foe } = s,
    seed = s.seed[i],
    v = s.v[i],
    go = v > 0.25,
    rate = 0.9 + seed * 0.2,
    horse = foe?.type === 'horse',
    hands = u.state === 'melee' || (horse && s.steel.on);
  if (u.state === 'broken')
    return void troops.play(s, i, !go ? C.pikeStand : troops.minds.drops(s, i, PIKES.lost) ? C.flee : C.pikeFlee, dt, max(0.5, v / 2.6), true); // prettier-ignore
  // the first two ranks set the heel to the foot against horse, the third and against foot all three hold it level (Giffart; Lynn, p. 457)
  const faces = !s.brace || !foe || abs(wrap(atan2(foe.x - s.px[i], foe.z - s.pz[i]) - s.h - s.turn[i])) < 1.2, // not those with their backs to them
    want = foe && r < 3 && faces && s.told > seed * 0.9,
    way = horse && r < (hands ? 1 : 2) && v < (s.how[i] === C.pikeBrace ? 0.5 : 0.1) ? C.pikeBrace : C.pikeLevel;
  if (s.low[i] === 0) s.how[i] = way;
  // from one to the other the pike goes up first
  if (want && s.how[i] !== way) s.low[i] = max(0, s.low[i] - (dt * 2) / PIKES.down);
  else s.low[i] = max(0, min(1, s.low[i] + ((want ? 1 : -1) * dt) / PIKES.down));
  const low = s.low[i];
  if (low === 1 && s.how[i] === C.pikeLevel) {
    if (go) troops.play(s, i, v > 2.1 ? C.pikeRun : C.pikeAdvance, dt, v > 2.1 ? v / 2.6 : v / 1, true);
    else if (
      hands &&
      r < 2 &&
      (s.clip[i] === C.pikeThrust ? s.ct[i] < CLIPS.foot[C.pikeThrust].dur : Math.random() < dt * 0.6)
    ) {
      const was = s.clip[i] === C.pikeThrust ? s.ct[i] : 0;
      troops.play(s, i, C.pikeThrust, dt, 1, false);
      if (was < PIKES.home && s.ct[i] >= PIKES.home) troops.steel.pricks(s, i);
    } else troops.play(s, i, C.pikeLevel, dt, 1, false, CLIPS.foot[C.pikeLevel].dur);
  } else if (low > 0) troops.play(s, i, s.how[i], dt, 1, false, low * CLIPS.foot[s.how[i]].dur);
  else if (go) {
    const slope = (s.calm || s.div > 1) && !s.boxed; // on the march it lies on the shoulder; near the enemy it is carried upright
    troops.play(
      s,
      i,
      v > 2.1 ? C.pikeFlee : slope ? C.pikeSlope : C.pikeWalk,
      dt,
      v > 2.1 ? v / 3 : (troops.way(s, i) * v) / 1.35,
      true,
    );
  } else troops.play(s, i, s.calm && s.idle > 20 + seed * 3 ? C.pikeRest : C.pikeStand, dt, rate, true);
}

/** Is his sword drawn? */
export const sword = (s, i) => s.clip[i] === C.pikeBrace && s.low[i] > 0.4;
