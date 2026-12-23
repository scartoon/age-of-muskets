// What a whole unit does together when it is not fighting: it kneels for the blessing, it roars and throws its hats up. The map says when
// (js/happenings.js there): u.does = { kind, t, until, way, short }, in seconds of battle. t: when the first man begins, way: 1 if it runs along
// the front from left to right, -1 from right to left; short: in the middle of a fight nobody throws his hat away. Here is only what each man makes of it. The battle never reads any of this.
import * as THREE from 'three';
import { C, CLIPS } from '../content/clips.js';
import { GUNS } from '../content/weapons.js';
import { cos, max, sin } from '../core/maths.js';
import { SALUTE } from './clips.js';

export const ALIVE = {
  runs: 55, // metres a second at which it goes along the front. OURS: each man takes it up from his neighbour
  late: 0.9, // seconds by which one man is slower than another
  throws: 0.62, // share who let go of the hat; the rest only wave it
};
const M = new THREE.Matrix4(),
  AT = new THREE.Vector3(),
  WAY = new THREE.Vector3();
const D = name => CLIPS.foot[C[name]].dur;

/** Seconds since it reached this man, or less than 0. side: metres to the right of the middle. */
const since = (u, side, seed, t) =>
  t - u.does.t - (u.w / 2 + side * (u.does.way ?? 1)) / ALIVE.runs - ((seed * 541) % 1) * ALIVE.late;

/** What a man on foot is doing k seconds after it reached him: [clip, seconds into it, does it loop], or null. */
function man({ kind, t, until, short }, k, seed, staff) {
  const ends = until - t;
  if (k < 0) return null;
  const N = staff
    ? { down: 'pikeDown', low: 'pikePray', up: 'pikeUp', off: 'pikeHatUp', wave: 'pikeHatWave', on: 'pikeHatOn' }
    : { down: 'prayDown', low: 'pray', up: 'prayUp', off: 'hatUp', wave: 'hatWave', on: 'hatOn' };
  if (kind === 'bless') {
    k -= ((seed * 173) % 1) * 1.6; // not a drill: each in his own time
    if (k < 0) return null;
    if (k < D(N.down)) return [N.down, k];
    if (k < ends) return [N.low, (k + seed * 5) % D(N.low)];
    return k < ends + D(N.up) ? [N.up, k - ends] : null;
  }
  if (kind === 'salvo') {
    k -= ((seed * 173) % 1) ** 2 * 1.4;
    if (!staff) return k > 0 && k < D('salute') ? ['salute', k] : null;
  }
  // roar: hat off, waved, thrown and caught, waved again, on
  if (k < D(N.off)) return [N.off, k];
  if (k > ends) return k < ends + D(N.on) ? [N.on, k - ends] : null;
  k -= D(N.off);
  const throws = !staff && !short && (seed * 389) % 1 < ALIVE.throws,
    every = D('hatThrow') + D('hatWave') * (1 + Math.floor(((seed * 97) % 1) * 3)),
    at = k % every;
  return throws && at < D('hatThrow') && k - at + D('hatThrow') + D(N.off) < ends
    ? ['hatThrow', at]
    : [N.wave, at % D(N.wave)];
}

const busy = (s, t) => s.u.does && t >= s.u.does.t && s.u.state !== 'broken' && s.u.state !== 'melee';

/** One man of the ranks who stands still. Returns true if he has something to do here. */
export function act(troops, s, i, dt) {
  const { u } = s,
    { t } = troops;
  if (!busy(s, t) || s.box) return false;
  const seed = s.seed[i],
    side = (s.px[i] - s.x) * -cos(s.h) + (s.pz[i] - s.z) * sin(s.h),
    k = since(u, side, seed, t);
  if (!s.foot) {
    if (u.does.kind === 'bless' || k < 0 || t > u.does.until) return false;
    troops.play(s, i, C.hHuzza, dt, 0.9 + seed * 0.3, true);
    return true;
  }
  if (s.guns.work[i] >= 0) return false; // he is loading
  const now = man(u.does, k, seed, !!s.pike?.[i]);
  if (!now) return false;
  troops.play(s, i, C[now[0]], dt, 0, false, max(1e-3, now[1]));
  if (now[0] === 'salute') salvo(troops, s, i, now[1]);
  return true;
}

/** The moment has come at which his musket goes off into the air: flame and smoke where its muzzle is now. */
function salvo(troops, s, i, at) {
  const go = SALUTE * D('salute');
  if (!(at >= go && at < go + 0.7) || s.saluted?.[i] === s.u.does.t) return;
  (s.saluted ??= new Float64Array(s.px.length))[i] = s.u.does.t;
  const { men, smoke, set } = troops,
    gun = GUNS[s.u.side ? 'allied' : 'french'][0];
  men.bone('musket', 11, s.px[i], s.pz[i], s.ph[i], s.clip[i], s.ct[i], s.clip[i], s.ct[i], 0, s.seed[i], M);
  AT.setFromMatrixPosition(M);
  WAY.setFromMatrixColumn(M, 2);
  AT.addScaledVector(WAY, 1.15);
  smoke.shot(AT.x, AT.y, AT.z, s.ph[i], troops.t, gun.muzzle * (s.guns?.share ?? 1), gun.jet);
  set.onShot?.(AT.x, AT.y, AT.z, s.u);
}

const STAFFS = new Set(['officer', 'sergeant']);
/** The same for the people of a regiment, p in People: [clip, rate, seconds into it] or null. */
export function person(troops, s, p) {
  const { t } = troops,
    { u } = s;
  if (!busy(s, t) || p.v > 0.25 || p.after) return null;
  if (p.kind === 'priest') return u.does.kind === 'bless' && t < u.does.until ? [C.bless, 1] : null;
  const side = (p.x - s.x) * -cos(s.h) + (p.z - s.z) * sin(s.h),
    k = since(u, side, p.seed, t);
  if (p.flag) return u.does.kind !== 'bless' && k > 0 && t < u.does.until ? [C.colWave, 0.85 + 0.3 * p.seed] : null;
  if (!STAFFS.has(p.kind)) return u.does.kind === 'bless' && k > 1 && t < u.does.until + 2 ? [C.bare, 1] : null;
  const now = man(u.does, k, p.seed, true);
  return now && [C[now[0]], 0, now[1]];
}

/** The chaplain stands before the front, his face to the men, from some time before the blessing until it is over. */
export const AHEAD = { r: 0, back: -8, turn: Math.PI };
export const preaches = (u, t) => u.does?.kind === 'bless' && t > u.does.t - 16 && t < u.does.until;
