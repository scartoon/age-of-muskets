// Who fires when, and what every musketeer does between two shots. The map's battle decides each volley: u.due says when the next
// one comes, u.volley what it is: { by: 'rank', 'platoon' or 'loose', a, b: its part of the front from the right, 0 to 1, men }. Here
// the men who will fire it make ready, level and take aim before that moment, so that the flash, the smoke and the sound of the volley
// come together, and nobody shoots the instant his musket is up.
//
// French: by ranks from the rear, those in front kneeling (Demorinet, Le Major Parfait, 1686, in Chandler, p. 116).
// Allies: by platoons, the first rank kneeling, the second stooping, the third upright (Chandler, pp. 115 and 119).
// "Present", then fire on the given signal: two commands (Giffart, figs 29 and 30; Chandler, p. 119). How long they take aim is ours.
import { C, CLIPS } from '../content/clips.js';
import { lanes } from './pikes.js';
import { behind } from './shape.js';
import { max, min } from '../core/maths.js';

const { random } = Math; // looks only
const dur = name => CLIPS.foot[C[name]].dur,
  LEVEL = [
    [C.present, dur('present'), C.fire],
    [C.stoopPresent, dur('stoopPresent'), C.stoopFire],
    [C.kneelPresent, dur('kneelPresent'), C.kneelFire],
  ],
  KICK = dur('fire');
export const VOLLEY = {
  notice: 5, // seconds before the shot when the men are told off for it; they stand up, or wait to level
  aim: 2.6, // seconds from the first movement of levelling to the word, about half of them with the piece still
  slow: 0.45, // seconds between the first and the last man to pull
  after: 0.7, // seconds he stays as he is after the shot, "dans la mesme posture" (Giffart, fig. 31)
  own: [0.92, 1.3], // a man's own pace in loading: quickest and slowest
};

export function arms(n, firing) {
  return {
    work: Float32Array.from({ length: n }, () => (firing && random() < 0.6 ? random() * 38 : -1)), // seconds he has been loading; -1: loaded
    pull: new Float64Array(n).fill(-1), // when he will pull, by the battle's clock
    stance: new Uint8Array(n), // 0 upright, 1 stooping, 2 kneeling
    shot: new Uint8Array(n), // he has pulled
    free: new Uint8Array(n), // he fires at horse at the side or back, whatever the others do: brace.js
    failed: new Uint8Array(n), // it did not go off
    low: new Float64Array(n), // until when he kneels for those behind him
    done: 0, // the volley that has its men already
    share: 1,
    next: Math.floor(random() * 5),
  };
}

/** The coming volley gets its men. t: the battle's clock. */
export function tell(s, t, misfire) {
  const { u, guns, grid, files, form } = s,
    { due } = u;
  if (!(due > t - 1) || due - t > VOLLEY.notice || guns.done === due) return;
  guns.done = due;
  const { by, a, b, men } = u.volley ?? { by: u.side ? 'platoon' : 'rank', a: 0, b: 1, men: 20 },
    lane = s.pike ? lanes(s) : null, // the pikemen have no part of the front
    wide = lane ? lane.length : files,
    ranks = form.ranks,
    // place in the grid of the musketeer in rank r of file f, both counted among the musketeers only
    at = (r, f) => {
      const c = lane ? lane[f] : f,
        k = r + (s.boxed ? 1 : 0); // the pikes stand outside them
      return k < ranks ? (s.box && behind(files, c) ? ranks - 1 - k : k) * files + c : -1;
    },
    from = wide - Math.floor(b * wide + 0.5), // files are numbered from the left
    to = max(from + 1, wide - Math.floor(a * wide + 0.5)),
    call = (i, stance) => {
      if (!(i >= 0) || s.tuck[i] || s.pike?.[i] || guns.work[i] >= 0 || guns.pull[i] > 0 || s.v[i] > 0.4) return 0;
      guns.pull[i] = max(due, t + 1.6) + (random() - 0.25) * VOLLEY.slow;
      guns.stance[i] = stance;
      guns.shot[i] = guns.free[i] = 0;
      told++;
      return 1;
    };
  const deep = ranks - (s.boxed ? 1 : 0); // ranks of musketeers
  let told = 0;
  if (by === 'rank') {
    // the rank whose turn it is; if it is not loaded, the one that is
    const ready = r => {
      let n = 0;
      for (let f = from; f < to; f++) {
        const i = grid[at(r, f)];
        if (i >= 0 && !s.tuck[i] && !s.pike?.[i] && guns.work[i] < 0) n++;
      }
      return n;
    };
    let r = deep - 1 - (guns.next++ % deep);
    if (ready(r) < (to - from) * 0.4) for (let k = 0; k < deep; k++) if (ready(k) > ready(r)) r = k;
    guns.next = deep - r;
    for (let f = from; f < to; f++) {
      call(grid[at(r, f)], 0);
      for (let k = 0; k < r; k++) if (grid[at(k, f)] >= 0) guns.low[grid[at(k, f)]] = due + 1.1;
    }
  } else if (by === 'platoon') {
    for (let f = from; f < to; f++)
      for (let r = 0; r < 3; r++) {
        const i = grid[at(r, f)] ?? -1;
        if (!call(i, 2 - r) && i >= 0 && r < 2) guns.low[i] = due + 1.1;
      }
  } else {
    // men firing for themselves: whoever is loaded in the first ranks, the second over the shoulders of the first
    let left = men;
    for (let k = 0; k < 90 && left > 0; k++) {
      const r = k < 60 ? (random() * 2) | 0 : 2,
        f = from + ((random() * (to - from)) | 0),
        i = grid[at(r, f)] ?? -1,
        front = r ? (grid[at(r - 1, f)] ?? -1) : -1;
      if (r > 1 && front >= 0) guns.low[front] = due + 1.1;
      left -= call(i, 0);
    }
  }
  guns.share = min(1, men / max(1, told * (1 - misfire))); // the battle's smoke is spread over those who fire
}

/** How far he turns towards an enemy who is not straight ahead: only while he levels and fires, then he stands in his file again. */
export function slant({ u, guns }, i, t) {
  return u.slant && !u.box && u.state === 'firing' && guns.pull[i] > 0 && t > guns.pull[i] - VOLLEY.aim - 0.6
    ? u.slant
    : 0;
}

/** One man of a unit that is firing, or has muskets left to load. play and shoot are those of Troops. Returns false if there is nothing for him to do. */
export function handle(troops, s, i, r, dt, flint) {
  const { guns, u } = s,
    now = troops.t,
    own = (s.seed[i] * 331) % 1,
    firing = u.state === 'firing' || (guns.free[i] > 0 && guns.pull[i] > 0);
  if (guns.pull[i] > 0) {
    const [clip, rise, kick] = LEVEL[guns.stance[i]],
      late = now - guns.pull[i];
    if (!guns.shot[i] && (!firing || late > 3))
      guns.pull[i] = -1; // recover your arms
    else if (late < 0) {
      const g = late + VOLLEY.aim * (0.9 + 0.2 * own); // seconds since he began to level
      if (g < 0) troops.play(s, i, C.ready, dt, 1, true);
      else troops.play(s, i, clip, dt, 1, false, min(rise, g));
      return true;
    } else {
      if (!guns.shot[i]) {
        guns.shot[i] = 1;
        guns.failed[i] = random() < troops.set.misfire ? 1 : 0;
        troops.shoot(s, i, guns.failed[i], guns.stance[i] === 2, flint);
      }
      if (guns.failed[i])
        troops.play(s, i, clip, dt, 1, false, rise); // no kick
      else troops.play(s, i, kick, dt, 1, false, min(KICK, late));
      if (late > KICK + VOLLEY.after * own) {
        guns.pull[i] = -1;
        guns.work[i] = 0;
      }
      return true;
    }
  }
  if (firing && guns.low[i] > now && guns.low[i] - now < VOLLEY.aim + 2.2) {
    troops.play(s, i, C.kneel, dt, 1, false); // whatever he is about, he goes down while they fire over him
    return true;
  }
  if (guns.work[i] >= 0) {
    const name = guns.failed[i]
        ? flint
          ? 'clearFlint'
          : 'clearMatch'
        : (flint ? 'reloadFlint' : 'reloadMatch') + (u.side ? 'B' : ''), // the Allies have bandoliers
      long = dur(name),
      pace = VOLLEY.own[0] + (VOLLEY.own[1] - VOLLEY.own[0]) * own;
    guns.work[i] += dt / pace;
    troops.play(s, i, C[name], dt, 1, false, min(long, guns.work[i]));
    if (guns.work[i] >= long) {
      guns.work[i] = -1;
      guns.failed[i] = 0;
    }
    return true;
  }
  if (!firing) return false;
  troops.play(s, i, flint ? C.ready : C.await, dt, 0.85 + 0.3 * own, true); // loaded, and waiting for his turn
  return true;
}
