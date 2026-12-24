// Which units are dragoons, and how they stand on foot. Nothing here draws anything, so that the ranks, the people, the far-off figures and the
// slip can all ask it. The battle says when they get down: u.afoot = { x, z, h: where the horses stand, since, on: 'off', 'foot', 'back' or
// 'up', hold: men with the horses, 0 when these have been led away, w: front of the squadron, to: where the men form, men: how many got down }.
import { abs, ceil, floor, max, round, sin, cos, wrap } from '../core/maths.js';
import { LOOKROW } from '../draw/looks.js';

export const CHANGE = 45, // seconds to get down or up, as in the battle's afoot.js
  HOLD = 0.08, // share that holds the horses: two or three men of a troop (Chandler, p. 49)
  AHEAD = 16, // metres from the horses to the men who have formed before them
  FORM = { ranks: 3, file: 0.95, rank: 1.3, long: 0.6 }, // on foot too they were drilled in three ranks (Chandler, pp. 48-49)
  WALKS = 22; // seconds into a change at which far-off men are shown in the other place

export const dragoons = u => !!u && (!!u.dragoon || /\bdragons?\b|dragoon/i.test(u.name ?? ''));
/** Do they stand and fight as foot now? */
export const onFoot = u => !!u?.afoot && u.type === 'foot';
/** The order they stand in. set: SETTINGS of troops.js. */
export const formOf = (u, set) => (onFoot(u) ? FORM : set[u.type]);
export const held = u => u.afoot.hold || max(2, round((u.afoot.men ?? u.men) * HOLD));
/** Men in the ranks: on foot without the holders and the two cornets, who ride in the first rank. */
export const ranked = u => (onFoot(u) ? max(0, floor(u.men) - held(u) - 2) : floor(u.men));
/** Files on foot, for n men in the ranks and this front in metres. */
export const abreast = (n, front) => max(6, ceil(n / FORM.ranks), round(front / FORM.file));
/** The front the battle gives so many men on foot. */
export const frontOf = men => max(20, ((men * (1 - HOLD)) / FORM.ranks) * FORM.file);
export const filesOf = (u, form) => (onFoot(u) ? abreast(ranked(u), u.full || u.w) : ceil(u.men0 / form.ranks));

/** Where the men form, before their horses. */
export function line({ afoot: A, x, z, h, w }) {
  if (A.to) return A.to;
  const d = AHEAD + (abs(sin(wrap(h - A.h))) * (A.w || w)) / 2;
  return { x: A.x + sin(h) * d, z: A.z + cos(h) * d, h };
}

const BOOTS = { staffF: 'dragoonF' }; // the same dress with boots: a horseman's do not show the difference
/** Row of his dress in the palette. */
export const dress = u => LOOKROW[(dragoons(u) && BOOTS[u.look]) || u.look] ?? 0;

/** Seen from far away: is there a line of men, and are there horses with nobody on them? */
export function afar(u, t) {
  const A = u.afoot;
  if (!A) return null;
  const change = A.on === 'off' || A.on === 'up',
    down = A.on === 'off' ? t - A.since > WALKS : A.on === 'up' ? t - A.since < WALKS : true;
  return {
    down,
    horses: !down || held(u) > 0 ? !(A.hold === 0 && !change) : false,
    line: A.on === 'off' ? line(u) : u,
  };
}
