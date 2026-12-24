// Names and lengths of every movement a man or horse can go through. js/draw/poses.js draws them; the simulation only says
// which one a man is doing (sim.clip[i]) and how far through it he is (sim.ct[i], seconds).
// Each entry: name, seconds, loops. Add new ones at the end of a list, and a pose of the same name in poses.js.

import { CARE_CLIPS } from '../alive/care-clips.js';
import { AFOOT_CLIPS } from '../afoot/clips.js';
import { ALIVE_CLIPS, ALIVE_RIDES } from '../alive/clips.js';
import { GUN_CLIPS, MORE_GUN_CLIPS } from '../cannon/clips.js';
import { GRENADIER_CLIPS } from '../grenadiers/clips.js';
import { FOOT_CLIPS, HORSE_CLIPS } from '../impact/clips.js';
import { PIKE_CLIPS } from '../draw/pike-poses.js';
import { LYING_CLIPS } from '../minds/lying-clips.js';
import { PEOPLE_CLIPS, RIDER_CLIPS } from '../regiment/clips.js';
import { MORE_STEEL_CLIPS, MORE_STEEL_RIDES, STEEL_CLIPS, STEEL_RIDES } from '../steel/clips.js';

// prettier-ignore
const foot = [
  ['stand', 4, 1], ['walk', 1.1, 1], ['run', .7, 1], ['ready', 3, 1],
  ['present', 1.2, 0], ['kneelPresent', 1, 0], ['kneel', .9, 0], ['stoopPresent', 1.2, 0], ['fire', .8, 0], ['kneelFire', .8, 0],
  ['reloadMatch', 40, 0], ['reloadFlint', 34, 0], ['fixBayonet', 5, 0],
  ['chargeRun', .7, 1], ['guard', 1.6, 1], ['thrust', 1.1, 0], ['club', 1.2, 0], ['flee', .62, 1],
  ['dieBack', 1.7, 0], ['dieFront', 1.5, 0], ['dieSide', 1.4, 0], ['cheer', 1.6, 1],
  ['pikeStand', 4, 1], ['pikeWalk', 1.1, 1], ['pikeLevel', 1.2, 0], ['pikeBrace', 1.2, 0], ['pikeRun', .7, 1], ['pikeThrust', 1.3, 0],
  ['clearMatch', 18, 0], ['clearFlint', 13, 0],
  ['dieKnees', 2, 0], ['dieDrop', 1, 0], ['lieHurt', 3.4, 1], ['stagger', 1.5, 0], ['limp', 1.5, 1], ['armHurt', 1.2, 1],
  ...FOOT_CLIPS, ...GUN_CLIPS,
  ['reloadMatchB', 40, 0], ['reloadFlintB', 34, 0], // with charges from a bandolier
  ['drawBayonet', 5, 0], ['await', 11, 1], ['stoopFire', .8, 0],
  ...PEOPLE_CLIPS, ...PIKE_CLIPS, ...ALIVE_CLIPS, ...MORE_GUN_CLIPS, ...CARE_CLIPS, ...LYING_CLIPS,
  ...STEEL_CLIPS, ...AFOOT_CLIPS, ...GRENADIER_CLIPS, ...MORE_STEEL_CLIPS,
];
// prettier-ignore
const horse = [
  ['hStand', 4, 1], ['hWalk', 1.2, 1], ['hTrot', .72, 1], ['hGallop', .5, 1], ['hCharge', .5, 1],
  ['hMelee', 1.5, 1], ['hSlash', 1, 0], ['hDie', 1.6, 0], ['hRear', 1.8, 0], 
  ...HORSE_CLIPS, ['hSalute', 2.5, 0], ...RIDER_CLIPS, ['hHaunch', 2.6, 0], ...ALIVE_RIDES, ...STEEL_RIDES, ...MORE_STEEL_RIDES,
];

/** Frames a second at which the movements are drawn beforehand. */
export const FPS = 15;

// at: first row in the texture of poses, n: number of rows
function build(list) {
  let at = 0;
  return list.map(([name, dur, loop], id) => {
    const n = Math.ceil(dur * FPS) + 1,
      clip = { name, dur, loop, id, at, n };
    at += n;
    return clip;
  });
}
/** The two skeletons, each with its own list. An arm names the one its figures use. */
export const CLIPS = { foot: build(foot), horse: build(horse) };
export const FOOT = CLIPS.foot,
  HORSE = CLIPS.horse;
/** Number of a clip by name. Numbers start again at 0 for horse. */
export const C = Object.fromEntries([...FOOT, ...HORSE].map(c => [c.name, c.id]));
/** How far through these movements the bayonet goes into the barrel, or comes out: LOADING in js/draw/load-poses.js. */
export const PLUG = { fixBayonet: 0.7, drawBayonet: 0.3 };
