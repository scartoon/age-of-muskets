// Names and lengths of every animation. anim.js draws them; the simulation only picks which one plays.
const defs = [
  ['stand', 4, 1], ['walk', 1.1, 1], ['run', .7, 1], ['ready', 3, 1],
  ['present', .7, 0], ['kneelPresent', .8, 0], ['kneel', .7, 0], ['stoopPresent', .7, 0], ['fire', .8, 0], ['kneelFire', .8, 0],
  ['reloadMatch', 60, 0], ['reloadFlint', 40, 0], ['fixBayonet', 5, 0],
  ['chargeRun', .7, 1], ['guard', 1.6, 1], ['thrust', 1.1, 0], ['club', 1.2, 0], ['flee', .62, 1],
  ['dieBack', 1.7, 0], ['dieFront', 1.5, 0], ['dieSide', 1.4, 0], ['cheer', 1.6, 1],
  ['pikeStand', 4, 1], ['pikeWalk', 1.1, 1], ['pikeLevel', 1.2, 0], ['pikeBrace', 1.2, 0], ['pikeRun', .7, 1], ['pikeThrust', 1.3, 0],
  ['clearMatch', 14, 0], ['clearFlint', 9, 0],
  ['dieKnees', 2, 0], ['dieDrop', 1, 0], ['lieHurt', 3.4, 1], ['stagger', 1.5, 0], ['limp', 1.5, 1], ['armHurt', 1.2, 1],
];
const horse = [
  ['hStand', 4, 1], ['hWalk', 1.2, 1], ['hTrot', .72, 1], ['hGallop', .5, 1], ['hCharge', .5, 1],
  ['hMelee', 1.5, 1], ['hSlash', 1, 0], ['hDie', 1.6, 0], ['hRear', 1.8, 0],
];
export const FPS = 15;
const build = list => { let at = 0; return list.map(([name, dur, loop], id) => { const n = Math.ceil(dur * FPS) + 1, c = { name, dur, loop, id, at, n }; at += n; return c; }); };
export const FOOT = build(defs), HORSE = build(horse);
export const C = Object.fromEntries([...FOOT, ...HORSE].map(c => [c.name, c.id]));
