// Who does what at a gun, from shot to shot. Order and tasks: Saint-Remy, in Chandler pp. 206 to 207: two gunners at the breech, a
// pair with sponge and rammer, a pair with wads and balls, a pair at the trail, and an officer or master gunner who lays the piece.
// Known from him: the first gunner checks the wheel with a lever after the recoil, stops the vent, pricks and primes; the second
// brings the powder in a leather sack, pours it into the ladle that the first one holds ready, and gives fire; eight blows on the powder,
// four on the ball; the first pair then take handspikes; the left man of the third pair keeps the match lit and covered, the right
// one has the wedges. Ours, for want of a source: that the vent is stopped with a peg, how long each task takes, where each man walks and where each tool lies, the man
// who brings up powder and shot from the rear, and all rest.
// Nobody has a tool in his hands that he did not take up, and he lays it down before he takes another: see ITEMS, and Guns.step().
/** Stages of a round in their order. The stage 'stop' and 'sponge' are left out except every tenth round. */
export const STAGES = [
  'clear',
  'tend',
  'stop',
  'sponge',
  'powder',
  'ram',
  'ball',
  'wad',
  'prime',
  'up',
  'lay',
  'aim',
  'ready',
  'fire',
];

// Places: metres to the right of the barrel, metres ahead of the axle. M is added to the muzzle, V to the vent, T to the end of the
// trail; SPOON is the end of the ladle when it is held out to be filled. GROUND: what lies there stays when the gun recoils.
const M = 'muzzle',
  V = 'vent',
  T = 'trail',
  SPOON = 'spoon',
  GROUND = 'ground';
const BUCKET = [2.2, 1.2, GROUND],
  STRAW = [2.3, -3.14, GROUND],
  PILE = [-2.05, 0.42, GROUND];
/** Where the stores by each gun lie; js/cannon/shapes.js draws them there. */
export const STORES = {
  chest: [-1.5, -4.4],
  bucket: [1.75, 1.2],
  straw: [2.3, -3.7],
  pile: [-2.05, 1.05],
  rear: [0.4, -15],
};

// ---- what they take in their hands ----
// from: where he stands to take it, and which way he turns (OUT: his back to the gun; BACK, AHEAD), to: where he lays it down, if
// that is another place. lies: only one of it, and it can be seen lying there; without that there are plenty (balls, straw).
const OUT = 'out',
  BACK = 'back',
  AHEAD = 'ahead';
const staff = (right, ahead) => ({
    from: [right, ahead, GROUND, OUT],
    take: 'gTakeStaff',
    hold: '',
    walk: 'gStep',
    lies: true,
  }),
  spike = (right, ahead) => ({ ...staff(right, ahead), take: 'gTakeSpike', shape: 'spike' }),
  hugged = { hold: 'gHug', walk: 'gCarry' },
  LID = [-1.68, -3.9, GROUND, BACK],
  LID2 = [-1.68, -4.9, GROUND, AHEAD], // the same spot on the lid, from behind the chest
  END = [-1.28, -3.9, GROUND, BACK],
  END2 = [-1.28, -4.9, GROUND, AHEAD],
  REAR = [0.6, -14.5, GROUND, BACK],
  SHOT = [-0.6, -14.2, GROUND, BACK];
export const ITEMS = {
  ladle: staff(2.2, -0.5),
  sponge: staff(2.4, 0.2),
  rammer: staff(-2.33, -0.5),
  linstock: { ...staff(-1.2, -1.1), take: 'gTakeMatch' },
  lever: spike(1.1, -1.85), // three handspikes to the right, two to the left
  spikeR: spike(1.18, -2.1),
  spikeTR: spike(1.26, -2.35),
  spikeL: spike(-1.25, -2.3),
  spikeTL: spike(-1.33, -2.7),
  sack: { ...hugged, from: LID, to: END, take: 'gTakeSack', lies: 'full', lays: 'empty' },
  empty: { ...hugged, from: END2, to: REAR, take: 'gTakeSack', shape: 'sack', lies: 'empty' },
  fresh: { ...hugged, from: REAR, to: LID2, take: 'gTakeSack', shape: 'sack', lays: 'full' },
  ball: { hold: 'gBall', walk: 'gBallWalk', from: PILE.concat(AHEAD), take: 'gTakeBall' },
  shot: {
    hold: 'gBall',
    walk: 'gBallWalk',
    from: SHOT,
    to: [-2.05, 1.7, GROUND, BACK],
    take: 'gTakeBall',
    shape: 'ball',
  },
  wad: { from: STRAW.concat(BACK), take: 'gTakeWad', hold: 'gTwist', walk: 'gCarry' },
};

// Tasks: clip; tool: what he must have in his hands for it, a key of ITEMS; face: where he looks; by: his movement runs with the
// stage of the drill from one part of it to another; once: he does it once when he gets there; gone: how far through the movement
// the thing leaves his hands for good; belt: a thing he takes from his belt for it; rate: its speed.
const act = (clip, o = {}) => ({ clip, face: 'enemy', rate: 1, ...o });
const rest = act(''), // see restless()
  aside = act('', { face: 'gun' }),
  watch = act('gLook'),
  thumb = act('gVent', { face: 'vent' }),
  wheel = side => act('gWheel' + side, { rate: 0.7 }),
  has = (tool, face = 'enemy') => act('', { tool, face }),
  heave = (tool, rate, face = 'enemy') => act('gHeave', { tool, rate, face }),
  along = (clip, tool, from = 0, to = 1) => act(clip, { tool, face: 'across', by: [from, to] }),
  wad = act('gWad', { tool: 'wad', face: 'across', once: true, gone: 0.6 });

// [stage, how far through it, place, task]
// prettier-ignore
export const DUTIES = [
  // 0 first gunner, right of the breech: stops the wheel after the recoil, holds and empties the ladle, thumb on the vent, pricks, primes
  [
    ['clear', 0, [1.5, 1.5], heave('lever', 1, 'wheel')], ['stop', 0, [.5, -.18, V], thumb], ['sponge', .75, [.5, .25, M], act('', { tool: 'ladle', face: 'across' })],
    ['powder', 0, [.42, .25, M], along('gFill', 'ladle', .4, .67)], ['powder', .67, [.42, .25, M], along('gLadle', 'ladle', .67, .95)],
    ['powder', .95, [.5, -.18, V], thumb], ['wad', .5, [.5, -.18, V], act('gPrick', { face: 'vent', once: true, belt: 'pricker' })],
    ['prime', .05, [.5, -.18, V], act('gPrime', { face: 'vent', once: true, belt: 'horn' })],
    ['up', .1, [1.9, -1.1], aside], ['lay', .1, [1.9, -.2, GROUND], has('lever')], ['fire', 0, [1.9, -.2, GROUND], act('gHoldLook', { tool: 'lever' })],
  ],
  // 1 second gunner, left: plants the linstock, brings the powder in its sack, pours it into the ladle, then takes the match and fires
  [
    ['clear', 0, [-1.35, -1.1], has('linstock')], ['stop', 0, [-.05, .98, SPOON], act('', { tool: 'sack', face: 'spoon' })],
    ['powder', 0, [-.05, .98, SPOON], act('gPour', { tool: 'sack', face: 'spoon', by: [.46, .67] })], ['powder', .68, [-2.4, -1.9], rest],
    ['prime', .1, [-2.1, -1.3], has('linstock')], ['lay', .2, [-1.2, -.35, V], act('gBlow', { tool: 'linstock' })], ['ready', 0, [-1.2, -.35, V], has('linstock')],
    ['ready', .6, [-1.2, -.35, V], act('gBlow', { tool: 'linstock' })], ['fire', 0, [-1.2, -.35, V], act('gFire', { tool: 'linstock', face: 'vent', by: [0, 1] })],
  ],
  // 2 right of the muzzle: sponge and bucket, the second pair of hands on the rammer, handspike under the wheel, then under the breech
  [
    ['clear', 0, [2.0, .2], watch], ['stop', 0, BUCKET, act('gDip', { tool: 'sponge', face: 'stores' })], ['sponge', 0, [.42, .25, M], along('gSponge', 'sponge')],
    ['powder', 0, [1.5, .5, M], rest], ['ram', .02, [.42, .45, M], along('gRamR')], ['ball', 0, [1.1, .6, M], act('gWipe', { face: 'muzzle' })],
    ['wad', .1, [.42, .45, M], along('gRam4R')], ['prime', 0, [1.0, -1.75], has('spikeR')], ['up', 0, [1.0, -1.75], heave('spikeR', 1.2)],
    ['lay', 0, [1.2, -.2, V], act('gLift', { tool: 'spikeR', face: 'breech' })], ['ready', 0, [2.0, .2], rest],
  ],
  // 3 left of the muzzle: the rammer is his
  [
    ['clear', 0, [-2.0, .1], watch], ['sponge', 0, [-.42, .45, M], along('gSpongeL')], ['powder', 0, [-1.4, .1, M], rest], ['powder', .4, [-1.2, .1, M], has('rammer', 'muzzle')],
    ['ram', 0, [-.42, .25, M], along('gRamL', 'rammer')], ['ball', 0, [-1.1, .8, M], has('rammer', 'muzzle')],
    ['wad', .1, [-.42, .25, M], along('gRam4L', 'rammer', .1)], ['prime', 0, [-1.0, -1.75], has('spikeL')], ['up', 0, [-1.0, -1.75], heave('spikeL', 1.13)],
    ['lay', 0, [-1.2, -.2, V], act('gLift', { tool: 'spikeL', face: 'breech', rate: 1.1 })], ['ready', 0, [-2.0, .1], rest],
  ],
  // 4 trail, right: levers the trail over as the officer signs, then sets the wedge under the breech
  [
    ['clear', 0, [2.4, -.3, T], watch], ['powder', .3, [2.4, -2.2], rest], ['wad', .6, [1.35, .35, T], has('spikeTR', 'trail')],
    ['up', 0, [.38, -1.2, T], heave('spikeTR', 1.08)], ['lay', 0, [1.35, .35, T], heave('spikeTR', 1.35, 'trail')],
    ['lay', .42, [.45, -.45, V], act('gPoint', { face: 'vent' })], ['ready', 0, [2.4, -.3, T], rest],
  ],
  // 5 trail, left: keeps the match alight and covered while the gun is loaded, then the lever
  [
    ['clear', 0, [-2.4, -.3, T], watch], ['stop', 0, [-2.6, -3.0], act('gBlow', { tool: 'linstock' })], ['ram', .4, [-2.6, -3.0], has('linstock')],
    ['ball', .3, [-2.6, -3.0], act('gBlow', { tool: 'linstock' })], ['wad', .3, [-1.35, .35, T], has('spikeTL', 'trail')], ['up', 0, [-.38, -1.2, T], heave('spikeTL', 1.17)],
    ['lay', 0, [-1.35, .35, T], heave('spikeTL', 1.35, 'trail')], ['lay', .55, [-2.4, -.3, T], rest],
  ],
  // 6 right wheel: stops the vent with its peg while the first gunner is at the wheel; wads of straw, one on the powder, one on the ball
  [
    ['clear', 0, [2.3, -.6], watch], ['clear', .3, [.5, -.18, V], thumb], ['powder', .27, [1.1, .95, M], act('', { tool: 'wad', face: 'muzzle' })], ['powder', .93, [.42, .2, M], wad],
    ['ram', .15, [1.6, .95, M], act('', { tool: 'wad', face: 'muzzle' })], ['ball', .72, [.42, .2, M], wad], ['wad', .3, [1.6, .4], rest],
    ['up', 0, [1.13, -.4], wheel('R')], ['lay', .1, [2.4, -.9], act('gStretch')], ['ready', .3, [2.4, -.9], rest],
  ],
  // 7 left wheel: the balls
  [
    ['clear', 0, [-2.3, -.3], watch], ['stop', 0, [-1.9, .1], rest], ['ram', .35, [-1.3, .75, M], act('', { tool: 'ball', face: 'muzzle' })],
    ['ball', 0, [-.42, .12, M], act('gServe', { tool: 'ball', face: 'across', by: [.08, .66], gone: .74 })], ['wad', 0, [-1.6, .1], act('gWipe')],
    ['up', 0, [-1.13, -.4], wheel('L')], ['lay', .1, [-2.4, -.3], act('gStretch')], ['ready', .2, [-2.4, -.5], watch],
  ],
  // 8 for every round a ball and a sack of powder from the rear, and the empty sack back
  [
    ['clear', 0, [-1.5, -5.6, GROUND], rest], ['ram', .15, [.6, -13.9, GROUND], act('', { tool: 'empty' })], ['ball', 0, [-2.4, 1.9, GROUND], act('', { tool: 'shot' })],
    ['prime', .2, [-1.5, -5.5, GROUND], act('', { tool: 'fresh' })], ['lay', .3, [-1.5, -5.6, GROUND], act('gStretch')], ['ready', 0, [-1.5, -5.6, GROUND], rest],
  ],
  // 9 the officer or master gunner: watches where the ball falls, sees to the loading, lays the gun and gives the word
  [
    ['clear', 0, [-3.4, .3], watch], ['powder', .3, [-3.3, -2.9], act('gHands', { face: 'gun' })], ['ram', .5, [2.7, -2.6], act('gHands', { face: 'gun' })], ['ball', .6, [3.4, .3], watch],
    ['prime', 0, [1.1, -1.9, T], act('gHands', { face: 'gun' })], ['up', 0, [0, -2.2, T], act('gSign', { rate: .8 })], ['lay', 0, [0, -1.0, T], act('gSight')], ['lay', .88, [-2.7, -1.9], watch],
    ['ready', .7, [-2.7, -1.9], act('gWord', { face: 'gun', by: [.7, 1] })], ['fire', 0, [-2.7, -1.9], act('gHands', { face: 'enemy' })],
  ],
];

// Between two rounds there is time: a gun could be loaded in little more than a minute, but fired far more slowly, for it grew hot and its 100 balls were
// to last a whole day (Chandler p. 209). What each man does then, over and over: [seconds, place, task]. The tasks are those Saint-Remy names for
// them (Chandler pp. 206-207: at least 50 balls kept by the gun, wads, the match kept burning and covered, sponging, levers at trail and wheels); how the time is shared out is OURS.
const CHEST = [-1.68, -3.9, GROUND],
  look = act('gHands', { face: 'stores' }),
  prick = act('gPrick', { face: 'vent', once: true, belt: 'pricker' }),
  twist = act('gTwist', { tool: 'wad', face: 'gun' }),
  blow = () => act('gBlow', { tool: 'linstock' });
// prettier-ignore
export const CHORES = {
  // the gun has fired and is still where it ran back to: clean it, let it cool, bring up what is wanted
  tend: [
    [[9, [.5, -.18, V], prick], [11, [1.35, .35, T], heave('lever', 1, 'trail')], [9, [1.1, .6, M], act('gHands', { face: 'muzzle' })], [8, [.5, -.18, V], act('gVent', { face: 'vent' })], [12, [-1.1, -5.2, GROUND], look], [7, [1.9, -1.1], aside]],
    [[13, [-2.6, -3.0], blow()], [12, CHEST, look], [9, [-1.2, .5, M], act('gHands', { face: 'muzzle' })], [12, [-2.6, -3.0], blow()], [8, [-2.4, -1.9], rest]],
    [[8, BUCKET, act('gDip', { tool: 'sponge', face: 'stores' })], [15, [.42, .25, M], along('gSponge', 'sponge')], [7, BUCKET, act('gDip', { tool: 'sponge', face: 'stores' })], [12, [1.0, -1.75], heave('spikeR', 1)], [9, [2.0, .2], rest], [8, [1.1, .6, M], act('gWipe', { face: 'muzzle' })]],
    [[8, [-1.1, .8, M], has('rammer', 'muzzle')], [15, [-.42, .45, M], along('gSpongeL')], [12, [-1.0, -1.75], heave('spikeL', 1.1)], [9, [-1.7, .3, M], watch], [15, PILE, act('gHands', { face: 'stores' })]],
    [[10, [2.4, -.3, T], watch], [14, [1.35, .35, T], heave('spikeTR', 1.1, 'trail')], [15, [2.3, -3.14, GROUND], look], [16, [1.6, -1.2], twist], [8, [2.4, -2.2], rest]],
    [[34, [-2.4, 1.7, GROUND], act('', { tool: 'shot' })], [9, [-2.2, .4], act('gWipe', { face: 'gun' })], [13, [-1.35, .35, T], heave('spikeTL', 1.2, 'trail')], [8, [-2.4, -.3, T], rest]],
    [[8, [.5, -.18, V], thumb], [17, [1.7, .4], twist], [11, [1.13, -.4], wheel('R')], [10, [2.3, -3.14, GROUND], look], [16, [2.2, -1.4], twist]],
    [[7, [-2.3, -.3], watch], [36, [-2.3, 2.1, GROUND], act('', { tool: 'shot' })], [10, [-1.13, -.4], wheel('L')], [12, PILE, look], [7, [-1.9, .1], rest]],
    [[16, [-1.1, -5.3, GROUND], look], [14, [.6, -13.6, GROUND], look], [10, [-1.5, -5.6, GROUND], act('gStretch')]],
    [[11, [-3.4, .3], watch], [9, [-1.6, 1.4, M], act('gHands', { face: 'muzzle' })], [10, [-3.3, -4.4], act('gHands', { face: 'gun' })], [10, [1.4, -5.4], act('gWord', { face: 'gun', once: true })], [12, [3.4, .3], watch], [9, [1.1, -1.9, T], act('gHands', { face: 'gun' })]],
  ],
  // it is loaded and run up: laid again and again, until he is content
  aim: [
    [[7, [1.9, -.2, GROUND], has('lever')], [6, [1.5, .9], heave('lever', 1, 'wheel')]], [[9, [-1.2, -.35, V], blow()], [4, [-1.2, -.35, V], has('linstock')]],
    [[8, [1.2, -.2, V], act('gLift', { tool: 'spikeR', face: 'breech' })], [5, [1.2, -.2, V], has('spikeR', 'breech')]], [[8, [-1.2, -.2, V], act('gLift', { tool: 'spikeL', face: 'breech', rate: 1.1 })], [5, [-1.2, -.2, V], has('spikeL', 'breech')]],
    [[7, [1.35, .35, T], heave('spikeTR', 1.2, 'trail')], [6, [.45, -.45, V], act('gPoint', { face: 'vent' })]], [[7, [-1.35, .35, T], heave('spikeTL', 1.3, 'trail')], [6, [-1.35, .35, T], has('spikeTL', 'trail')]],
    [[14, [2.4, -.9], twist], [8, [2.4, -.9], watch]], [[12, PILE, look], [9, [-2.4, -.3], watch]], [[12, [-1.1, -5.3, GROUND], look], [9, [-1.5, -5.6, GROUND], act('gStretch')]],
    [[7, [0, -1.0, T], act('gSight')], [6, [0, -2.2, T], act('gSign', { rate: .8 })]],
  ],
  // nobody to fire at: the match is kept burning, balls and wads are made ready, and the others rest
  wait: [
    [[14, [1.9, -1.1], rest], [8, [.5, -.18, V], act('gVent', { face: 'vent' })], [13, [-1.1, -5.2, GROUND], look]], [[12, [-2.4, -1.9], blow()], [15, [-2.4, -1.9], rest]],
    [[22, [2.0, .2], rest], [9, [1.1, .6, M], act('gWipe', { face: 'muzzle' })]], [[18, [-2.0, .1], rest], [12, PILE, look]], [[16, [2.4, -.3, T], rest], [16, [1.6, -1.2], twist]],
    [[17, [-2.4, -.3, T], rest], [36, [-2.4, 1.7, GROUND], act('', { tool: 'shot' })]], [[18, [2.2, -1.4], twist], [14, [2.4, -.9], rest]], [[15, [-2.4, -.5], watch], [12, [-1.13, -.4], wheel('L')], [16, [-2.4, -.5], rest]],
    [[17, [-1.5, -5.6, GROUND], rest], [13, [.6, -13.6, GROUND], look]], [[14, [-2.7, -1.9], watch], [10, [2.7, -2.6], act('gHands', { face: 'gun' })], [12, [3.4, .3], watch], [9, [-3.4, .3], watch]],
  ],
};

const at = (stage, part) => STAGES.indexOf(stage) + part;
/** The entry of DUTIES that holds for a man: [stage, part, place, task]. time: seconds since the chores of this stage began; then how far he is with this one comes fifth. */
export function duty(role, stage, part, time = 0) {
  if (CHORES[stage]) {
    const list = CHORES[stage][role];
    let t = time % list.reduce((n, q) => n + q[0], 0);
    for (const [secs, place, task] of list) {
      if (t < secs) return [stage, 0, place, task, t / secs];
      t -= secs;
    }
  }
  const list = DUTIES[role],
    now = at(stage, part);
  let d = list[0];
  for (const e of list) if (at(e[0], e[1]) <= now + 1e-6) d = e;
  return d;
}

/** A place by the gun g { x, z, h, back, piece } as a point on the field. */
export function spot(g, [right, ahead, of], o) {
  const p = g.piece,
    f =
      ahead +
      (of === M || of === SPOON
        ? p.barrel * 0.62
        : of === V
          ? -p.barrel * 0.38
          : of === T
            ? -p.trail
            : of === GROUND
              ? g.back
              : 0),
    r = of === SPOON ? right + 0.55 - reachOf(p) : right,
    lies = of === GROUND && g.base !== undefined, // what lies on the ground stays where it is while the gun is turned a little
    back = lies ? g.back : 0,
    h = lies ? g.base : g.h,
    s = Math.sin(h),
    c = Math.cos(h);
  o.x = g.x + Math.sin(g.h) * back - c * r + s * (f - back);
  o.z = g.z + Math.cos(g.h) * back + s * r + c * (f - back);
  return o;
}
/** How far sponge, rammer and ladle go ahead of the middle of the staff, metres. */
export const reachOf = p => (p.barrel > 1.7 ? 2 : 1.75);
/** The way a man turns to take up or lay down a thing, from the place of it. */
export const turned = (g, [right, , , way]) =>
  g.h + (way === OUT ? (right > 0 ? -1 : 1) * (Math.PI / 2) : way === BACK ? Math.PI : 0);

// Nobody stands like a post: a man with nothing in hand shifts, looks about, wipes his face, each in his own time.
const FREE = ['gStand', 'gLook', 'gWipe', 'gStretch', 'gStand', 'gHands'],
  HOLDING = ['gHold', 'gHoldWipe', 'gHold', 'gHoldLook'];
export function restless(seed, t, holding) {
  const list = holding ? HOLDING : FREE,
    k = Math.floor(t / 5.5 + seed * 131),
    r = Math.sin(k * 12.9898 + seed * 78.233) * 43758.5453;
  return list[Math.floor((r - Math.floor(r)) * list.length)];
}
