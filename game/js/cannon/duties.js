// Who does what at a gun, from shot to shot. Order and tasks: Saint-Remy, in Chandler pp. 206 to 207: two gunners at the breech, a
// pair with sponge and rammer, a pair with wads and balls, a pair at the trail, and an officer or master gunner who lays the piece.
// Known from him: the first gunner checks the wheel with a lever after the recoil, stops the vent, pricks and primes; the second
// fetches the powder, fills the ladle and gives fire; eight blows on the powder, four on the ball; the first pair then take
// handspikes; the left man of the third pair keeps the match lit and covered, the right one has the wedges. Ours, for want of a
// source: how long each task takes, where each man walks, the man who brings up powder and shot from the rear, and all rest.
/** Stages of a round in their order. The stage 'stop' and 'sponge' are left out except every tenth round. */
export const STAGES = [
  'clear',
  'stop',
  'sponge',
  'powder',
  'ram',
  'ball',
  'wad',
  'prime',
  'up',
  'lay',
  'ready',
  'fire',
];

// Places: metres to the right of the barrel, metres ahead of the axle. M is added to the muzzle, T to the end of the trail.
// The third says what the place belongs to: the gun, or the ground (chest, balls, bucket), which stay when the gun recoils.
const M = 'muzzle',
  T = 'trail',
  GROUND = 'ground';
const CHEST = [-1.5, -3.69, GROUND],
  BY_CHEST = [-2.1, -4.0, GROUND],
  BUCKET = [2.2, 1.2, GROUND],
  STRAW = [1.75, -3.04, GROUND],
  PILE = [-2.05, 0.49, GROUND],
  REAR = [0.4, -14.2, GROUND];
/** Where the stores by each gun lie; js/cannon/shapes.js draws them there. */
export const STORES = {
  chest: [-1.5, -4.4],
  bucket: [1.75, 1.2],
  straw: [1.75, -3.7],
  pile: [-2.05, 1.05],
  rear: [0.4, -15],
};

// Tasks: clip; tool in his hands; load: what he carries on the way there; face: where he looks; by: his movement runs with the
// stage of the drill; rate: its speed otherwise.
const act = (clip, o = {}) => ({ clip, face: 'enemy', rate: 1, ...o });
const thumb = act('gVent', { face: 'vent' }),
  rest = act('', {}), // see restless()
  watch = act('gLook'),
  lever = act('gHeave', { tool: 'spike', face: 'gun' }),
  spike = act('', { tool: 'spike' }),
  wheel = act('gPush', { rate: 0.7 }),
  rammer = act('', { tool: 'rammer', face: 'muzzle' }),
  ladle = act('', { tool: 'ladle', face: 'muzzle' }),
  match = act('', { tool: 'linstock' }),
  blow = act('gBlow', { tool: 'linstock' }),
  stoop = act('gStoop', { face: 'stores' }),
  twist = act('gTwist', { tool: 'wad', face: 'gun' }),
  along = (clip, tool) => act(clip, { tool, face: 'muzzle', by: 1 });

// [stage, how far through it, place, task]
// prettier-ignore
export const DUTIES = [
  // 0 first gunner, right of the breech: lever, thumb on the vent, pricker, priming
  [
    ['clear', 0, [1.7, -.9], watch], ['clear', .5, [1.3, 1.0], lever], ['stop', .2, [.75, -.85], thumb], ['powder', .2, [.75, -.85], thumb],
    ['wad', .55, [.75, -.85], act('gPrick', { face: 'vent' })], ['prime', .15, [.75, -.85], act('gPrime', { tool: 'horn', face: 'vent' })],
    ['up', 0, [.55, -1.3], wheel], ['lay', 0, [.75, -.85], thumb], ['lay', .85, [1.9, -1.1], watch], ['fire', 0, [1.9, -1.1], act('gEars', { face: 'gun' })],
  ],
  // 1 second gunner, left: fetches the powder, fills the ladle, then takes the match and fires
  [
    ['clear', 0, [-1.35, -1.1], match], ['clear', .5, CHEST, stoop], ['powder', .25, [-1.75, .95, M], act('gPour', { tool: 'sack', load: 'sack', face: 'ladle' })],
    ['powder', .68, CHEST, stoop], ['ram', .35, [-1.7, -1.9], rest], ['ball', .6, CHEST, stoop], ['prime', 0, [-1.75, -1.9], match],
    ['lay', .1, [-1.35, -1.1], blow], ['ready', 0, [-1.35, -1.1], match], ['ready', .6, [-1.35, -1.1], blow],
    ['fire', 0, [-1.35, -1.1], act('gFire', { tool: 'linstock', face: 'vent', by: 1 })],
  ],
  // 2 right of the muzzle: sponge, ladle, rammer; handspike under the wheel
  [
    ['clear', 0, [2.2, .75, M], ladle], ['stop', 0, BUCKET, act('gDip', { tool: 'sponge', face: 'stores' })], ['sponge', 0, [.5, .25, M], along('gSponge', 'sponge')],
    ['powder', 0, [.5, .25, M], along('gLadle', 'ladle')], ['ram', 0, [.5, .25, M], along('gRam', 'rammer')], ['ball', 0, [.95, .5, M], rammer],
    ['wad', 0, [.5, .25, M], along('gRam4', 'rammer')], ['prime', 0, [1.25, -1.15], spike], ['up', 0, [1.2, -1.0], act('gHeave', { tool: 'spike', rate: 1.2 })],
    ['lay', 0, BUCKET, act('gDip', { tool: 'sponge', face: 'stores' })], ['lay', .8, [2.2, .75, M], ladle],
  ],
  // 3 left of the muzzle: rams with him
  [
    ['clear', 0, [-2.2, .75, M], rammer], ['stop', 0, [-.95, .4, M], rammer], ['sponge', 0, [-.5, .45, M], along('gSpongeL', '')], ['powder', 0, [-1.35, -.2, M], rammer],
    ['powder', .94, [-.5, .45, M], act('', { face: 'muzzle' })], ['ram', 0, [-.5, .45, M], along('gRamL', '')], ['ball', 0, [-.95, .95, M], act('gWipe', { face: 'muzzle' })],
    ['wad', 0, [-.5, .45, M], along('gRam4L', '')], ['prime', 0, [-1.25, -1.15], spike], ['up', 0, [-1.2, -1.0], act('gHeave', { tool: 'spike', rate: 1.13 })],
    ['lay', 0, PILE, stoop], ['lay', .7, [-2.2, .75, M], rammer],
  ],
  // 4 trail, right: levers the trail over as the officer signs, then sets the wedge under the breech
  [
    ['clear', 0, [1.5, -.2, T], spike], ['powder', .3, [2.5, -2.2], spike], ['ball', 0, STRAW, stoop], ['ball', .8, [1.6, .4, T], spike], ['prime', .3, [.6, -.1, T], spike],
    ['up', 0, [.6, -.1, T], act('gHeave', { tool: 'spike', rate: 1.08 })], ['lay', 0, [.6, -.1, T], act('gHeave', { tool: 'spike', rate: 1.35 })],
    ['lay', .55, [.62, -1.35], act('gPoint', { face: 'vent' })], ['ready', 0, [1.7, -.3, T], spike],
  ],
  // 5 trail, left: keeps the match alight and covered while the gun is loaded, then the lever
  [
    ['clear', 0, [-1.5, -.2, T], spike], ['clear', .9, [-2.6, -1.9], act('gBlow', { tool: 'linstock' })], ['ram', .4, [-2.6, -1.9], match], ['ball', .3, [-2.6, -1.9], blow],
    ['prime', 0, [-.6, -.1, T], spike], ['up', 0, [-.6, -.1, T], act('gHeave', { tool: 'spike', rate: 1.17 })], ['lay', 0, [-.6, -.1, T], act('gHeave', { tool: 'spike', rate: 1.35, late: .5 })],
    ['lay', .9, [-1.7, -.3, T], spike],
  ],
  // 6 right wheel: wads of straw, one on the powder, one on the ball
  [
    ['clear', 0, [2.3, -.6], watch], ['clear', .8, STRAW, twist], ['powder', .55, [1.15, .85, M], act('gGive', { tool: 'wad', load: 'wad', face: 'muzzle' })],
    ['ram', .15, STRAW, stoop], ['ram', .55, STRAW, twist], ['ball', .1, [1.15, .95, M], act('gGive', { tool: 'wad', load: 'wad', face: 'muzzle' })], ['wad', .15, [1.6, .85, M], rest],
    ['wad', .7, [1.25, .1], rest], ['up', 0, [1.25, .1], wheel], ['lay', .1, STRAW, stoop], ['lay', .6, STRAW, twist], ['ready', .3, [2.4, -.9], rest],
  ],
  // 7 left wheel: the balls
  [
    ['clear', 0, [-2.3, -.3], watch], ['stop', 0, PILE, stoop], ['powder', 0, PILE, stoop], ['ram', .1, [-1.9, .1], rest], ['ram', .45, PILE, act('gStoop', { face: 'stores' })],
    ['ram', .8, [-1.3, .75, M], act('gHug', { tool: 'ball', load: 'ball', face: 'muzzle' })], ['ball', 0, [-.52, .12, M], along('gServe', 'ball')], ['wad', 0, PILE, stoop],
    ['wad', .7, [-1.25, .1], rest], ['up', 0, [-1.25, .1], wheel], ['lay', .1, [-2.4, -.3], act('gStretch')], ['lay', .6, PILE, stoop], ['ready', .2, [-2.4, -.5], watch],
  ],
  // 8 brings powder and shot from the rear: see fetching()
  [['clear', 0, CHEST, rest]],
  // 9 the officer or master gunner: watches where the ball falls, sees to the loading, lays the gun and gives the word
  [
    ['clear', 0, [-3.4, .3], watch], ['powder', .3, [-2.9, -2.9], act('gHands', { face: 'gun' })], ['ram', .5, [2.7, -2.6], act('gHands', { face: 'gun' })], ['ball', .6, [2.9, .3], watch],
    ['prime', 0, [1.1, -1.0, T], act('gHands', { face: 'gun' })], ['up', 0, [0, -1.5, T], act('gSign', { rate: .8 })], ['lay', 0, [0, -1.0, T], act('gSight')], ['lay', .88, [-2.7, -1.9], watch],
    ['ready', .7, [-2.7, -1.9], act('gWord', { face: 'gun', by: 1 })], ['fire', 0, [-2.7, -1.9], act('gWord', { face: 'gun', by: 1 })],
  ],
];

// 8 goes to and fro in his own time: a load from the rear, now powder for the chest, now shot for the pile. [seconds, place, task]
const TRIP = [
  [0, REAR, stoop],
  [14, BY_CHEST, act('gStoop', { load: 'cask', face: 'stores' })],
  [31, BY_CHEST, act('gWipe')],
  [36, REAR, stoop],
  [50, [-2.7, 0.9, GROUND], act('gStoop', { load: 'ball', face: 'stores' })],
  [68, [-2.7, 0.9, GROUND], act('gStretch')],
  [73],
];
export function fetching(t) {
  t %= TRIP.at(-1)[0];
  let k = 0;
  while (t >= TRIP[k + 1][0]) k++;
  return TRIP[k];
}

const at = (stage, part) => STAGES.indexOf(stage) + part;
/** The entry of DUTIES that holds for a man: [stage, part, place, task]. */
export function duty(role, stage, part) {
  const list = DUTIES[role],
    now = at(stage, part);
  let d = list[0];
  for (const e of list) if (at(e[0], e[1]) <= now + 1e-6) d = e;
  return d;
}

/** A place by the gun g { x, z, h, back, piece } as a point on the field. */
export function spot(g, [right, ahead, of], o) {
  const p = g.piece,
    f = ahead + (of === M ? p.barrel * 0.62 : of === T ? -p.trail : of === GROUND ? g.back : 0),
    s = Math.sin(g.h),
    c = Math.cos(g.h);
  o.x = g.x - c * right + s * f;
  o.z = g.z + s * right + c * f;
  return o;
}

// Nobody stands like a post: a man with nothing in hand shifts, looks about, wipes his face, each in his own time.
const FREE = ['gStand', 'gLook', 'gWipe', 'gStretch', 'gStand', 'gHands'],
  HOLDING = ['gHold', 'gHoldWipe', 'gHold', 'gHoldLook'];
export function restless(seed, t, holding) {
  const list = holding ? HOLDING : FREE,
    k = Math.floor(t / 5.5 + seed * 131),
    r = Math.sin(k * 12.9898 + seed * 78.233) * 43758.5453;
  return list[Math.floor((r - Math.floor(r)) * list.length)];
}
