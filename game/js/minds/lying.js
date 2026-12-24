// The wounded who cannot walk: how each of them lies, minute by minute. At first he writhes and holds the wound, raises himself, or crawls away if
// he can; the pauses grow longer, and at last he lies still, or dies. It looks only: the battle has counted him out. Nothing here is a scene:
// it follows from where he was hit, how long ago, and his own luck.
//   body.lives   is he alive? It becomes false if he dies of it later
//   body.hurt    { where: 'leg' | 'arm' | 'chest' | 'belly' | 'head', side: 1 left, -1 right, ball: by a cannonball }
//   body.crawls  he is moving by himself
//   body.tended  somebody is with him (js/alive/): he lies still
import { C, CLIPS } from '../content/clips.js';
import { abs, cos, exp, hypot, max, min, sin } from '../core/maths.js';
import { keepOut, OPEN } from '../field/obstacles.js';
import { LONG } from './lying-clips.js';

const { random } = Math; // looks only

/** All OURS, by estimate: surgeons tell what a wound did, not how a man lay with it. */
export const LIES = {
  // crawls: share who try to get away at all. spends: seconds in which his strength falls to a third. dies: share who die where they lie, and within how many seconds
  leg: { spends: 420, dies: 0.15, within: [120, 3600], how: 'writheLeg', sits: 0.22, crawls: 0.35 },
  arm: { spends: 420, dies: 0.05, within: [600, 3600], how: 'writheArm', sits: 0.3, crawls: 0.25 },
  chest: { spends: 240, dies: 0.5, within: [60, 3600], how: 'writheChest', sits: 0.08, crawls: 0.12 },
  belly: { spends: 700, dies: 0.4, within: [300, 7200], how: 'writheBelly', sits: 0.05, crawls: 0.1 },
  head: { spends: 90, dies: 0.6, within: [30, 1800], how: 'lieStill', sits: 0.05, crawls: 0.03 },
  // a limb carried away: the shock is greater, "the patient trembles and totters, is pale"; vessels torn across bleed little (Longmore)
  ball: { spends: 0.45, dies: 0.6, within: [60, 1500] },
  bout: [5, 20], // seconds of writhing at a time
  rest: [4, 14], // and of lying still while he has his strength; much longer later
  far: [2, 16], // metres they crawl in all
  at: [1, 4], // and at a time
  pace: 0.16, // metres a second
};
const between = ([a, b]) => a + (b - a) * random(),
  END = name => CLIPS.foot[C[name]].dur;

/** He is down and lives. t: battle time at which it happened. */
export function hurts(b, where, ball, t) {
  const L = LIES[where],
    { dies, within } = ball ? LIES.ball : L;
  b.lives = true;
  b.hurt = { where, side: where === 'leg' ? -1 : 1, ball: !!ball };
  b.since = t;
  b.spends = L.spends * (0.6 + 0.8 * random()) * (ball ? LIES.ball.spends : 1);
  b.reach = random() < L.crawls ? between(LIES.far) : 0;
  b.ends = random() < dies ? t + within[0] + (within[1] - within[0]) * random() ** 2 : Infinity;
}

const go = (b, clip, lasts) => {
  const o = b.lie;
  if (o.clip === clip) return void (o.left = lasts);
  Object.assign(o, { was: o.clip, wasT: o.t, bl: 1, clip, t: CLIPS.foot[clip].loop ? random() * CLIPS.foot[clip].dur : 0, left: lasts }); // prettier-ignore
};

/** Is there room to crawl to? Not among those who stand in their ranks. */
const free = (units, x, z) =>
  !units?.some(u => u.state !== 'gone' && u.men > 0 && abs(u.x - x) + abs(u.z - z) < u.w && hypot(u.x - x, u.z - z) < u.w / 2 + 6); // prettier-ignore

function next(b, troops, vigour) {
  const { where } = b.hurt,
    L = LIES[where],
    o = b.lie,
    calm = between(LIES.rest) / (0.12 + vigour),
    a = random();
  if (b.tended || random() > 0.25 + 0.7 * vigour) return go(b, o.front ? C.lieFront : C.lieStill, calm);
  if (o.front) return b.reach > 0 && a < 0.6 * vigour ? crawl(b, troops, 0) : go(b, C.lieFront, calm);
  if (b.reach > 0 && a > 0.75 && vigour > 0.3) return crawl(b, troops, 1);
  if (a < L.sits) return go(b, C.sitUp, END('sitUp'));
  go(b, C[L.how], between(LIES.bout));
}

function crawl(b, troops, over) {
  const o = b.lie;
  o.far = min(b.reach, between(LIES.at));
  o.near = troops.set.solid?.near(b.x, b.z, b.h, 3, 12, 0.5) ?? OPEN;
  if (!free(troops.units, b.x - sin(b.h) * 3, b.z - cos(b.h) * 3)) return go(b, C.lieStill, 10);
  b.crawls = true;
  if (over) go(b, C.turnOver, END('turnOver'));
  else go(b, C.crawl, 1e9);
}

/** His next moment, once he has come to lie. Returns what Men.put() wants: clip, time, the clip he is leaving, its time, how much of that is left. */
export function lie(b, dt, troops) {
  const { t } = troops;
  if (!b.lie) {
    b.lie = { clip: b.clip, t: b.t, was: b.clip, wasT: b.t, bl: 0, left: 0, front: false };
    if (t - b.since > 60) next(b, troops, exp((b.since - t) / b.spends));
    else go(b, C[LIES[b.hurt.where].how], between(LIES.bout));
  }
  const o = b.lie;
  if (b.lives && t > b.ends) {
    b.lives = b.crawls = false;
    b.died = t;
    go(b, o.front || o.clip === C.crawl ? C.lieFront : C.lieStill, Infinity);
  }
  const vigour = exp((b.since - t) / b.spends),
    { dur, loop } = CLIPS.foot[o.clip],
    still = o.clip === C.lieStill || o.clip === C.lieFront;
  if (b.lives || t - b.died < 1.5) o.t += dt * (still ? 0.9 : loop ? 0.55 + 0.6 * vigour : 1); // the dead do not breathe
  if (loop) o.t %= dur;
  o.bl = max(0, o.bl - dt * (still ? 0.9 : 1.6));
  o.left -= dt;
  if (o.clip === C.crawl && b.lives) {
    const step = LIES.pace * dt * (0.6 + 0.8 * abs(sin((o.t / dur) * 2 * Math.PI))),
      at = [b.x - sin(b.h) * step, b.z - cos(b.h) * step];
    if (o.near.solid.length) keepOut(o.near, at, 0.5);
    o.far -= step;
    b.reach -= step;
    [b.x, b.z] = at;
    if (o.far < 0 || b.tended || (random() < dt && !free(troops.units, b.x - sin(b.h) * 2, b.z - cos(b.h) * 2)))
      o.left = 0;
  } else if (b.tended && !still && loop) o.left = min(o.left, 1);
  if (b.lives && o.left <= 0) {
    if (o.clip === C.turnOver) {
      o.front = true;
      go(b, C.crawl, 1e9);
    } else {
      if (o.clip === C.crawl) b.crawls = false;
      next(b, troops, vigour);
    }
  }
  b.mx = b.x - sin(b.h) * LONG;
  b.mz = b.z - cos(b.h) * LONG;
  return [o.clip, o.t, o.was, o.wasT, o.bl];
}
