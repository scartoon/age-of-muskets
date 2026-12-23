// How the gunners move. Tasks and order follow Saint-Remy (Chandler, pp. 206 to 207); the postures are ours. The tool is always
// held on the weapon bone: w is its middle, d the way it points. A man at the muzzle stands to one side, facing the barrel, and
// pushes the rammer along it, so for the man on the right the breech lies to his left (+x).
export const GUN_CLIPS = [
  ['gHold', 4, 1],
  ['gVent', 2.4, 1],
  ['gPoint', 3.2, 1],
  ['gFire', 1.4, 0],
  ['gHeave', 1.8, 1],
  ['gLift', 2.2, 1],
  ['gPush', 1.5, 1],
  ['gCarry', 1.2, 1],
  ['gSponge', 9, 0],
  ['gLadle', 10, 0],
  ['gFill', 5, 0],
  ['gServe', 3, 0],
  ['gWad', 1.6, 0],
  ['gRamR', 11, 0],
  ['gRam4R', 7, 0],
  // the left man of the pair at the muzzle, his hands on the same staff
  ['gSpongeL', 9, 0],
  ['gRamL', 11, 0],
  ['gRam4L', 7, 0],
  // small tasks
  ['gPrick', 4, 0],
  ['gPrime', 4.5, 0],
  ['gPour', 5, 0],
  ['gDip', 3, 1],
  ['gTwist', 2, 1],
  ['gHug', 4, 1],
  ['gBall', 4, 1],
  ['gBallWalk', 1.2, 1],
  ['gBlow', 4.5, 1],
  ['gEars', 1.5, 0],
  // the man who lays the gun
  ['gSight', 5, 1],
  ['gSign', 2.4, 1],
  ['gWord', 1.6, 0],
  // rest, with empty hands and with a tool, and walking with empty hands
  ['gStand', 4, 1],
  ['gLook', 5, 1],
  ['gWipe', 4, 1],
  ['gStretch', 5, 1],
  ['gHands', 5, 1],
  ['gHoldWipe', 4, 1],
  ['gHoldLook', 5, 1],
  ['gWalk', 1.1, 1],
  ['gStep', 1.1, 1],
  ['gRun', 0.72, 1],
  // taking a thing up from where it lies; played backwards he lays it down
  ['gTakeStaff', 1.3, 0],
  ['gTakeSpike', 1.4, 0],
  ['gTakeMatch', 1.1, 0],
  ['gTakeSack', 1.2, 0],
  ['gTakeBall', 1.4, 0],
  ['gTakeWad', 1.5, 0],
];
/** Later ones, last of all in the list of clips: the number of a clip is part of the recorded battles in tests/. */
export const MORE_GUN_CLIPS = [
  ['gVent3', 2.4, 1],
  ['gFire3', 1.4, 0],
  ['gPullR', 1.5, 1],
  ['gPullL', 1.5, 1],
  ['gWheelR', 1.5, 1],
  ['gWheelL', 1.5, 1],
  ['gPrick3', 4, 0],
  ['gPrime3', 4.5, 0],
];
/** The clips with a 3 after their name are for a 3-pounder, whose vent is so much lower. */
const LOWER = -0.062;
/** Part of a gTake movement at which his hands close on the thing. */
export const GRIP = 0.45;
const { sin, cos, PI } = Math;
export function gunnerPoses({ track, gait, flat, REST }) {
  const HOLD = { w: [-0.27, 1.1, 0.16], d: [0, 1, 0.04], hr: 0.12, hl: [0.24, 0.885, 0.06], hd: [0, 0] };
  // the rod: in = 0 outside the bore, 1 at the bottom. Hands slide back along it as it goes in.
  const rod = (n, o = {}) => ({
    root: [0.02 + 0.16 * n, 0.9 - 0.03 * n, 0],
    ch: [0.3 + 0.08 * n, 0.12 + 0.2 * n, -0.1 * n],
    hd: [0.12, 0.35],
    fl: [0.26 + 0.08 * n, 0.07, 0.06],
    fr: [-0.24, 0.07, -0.04],
    w: [-1.65 + 1.6 * n, 1.03, 0.42],
    d: [1, 0, 0],
    hl: 1.72 - 1.5 * n,
    hr: 1.32 - 1.52 * n,
    elb: 0.3,
    ...o,
  });
  const lift = {
    ch: [0.1, -0.2, 0],
    hd: [0.1, 0.2],
    w: [-0.75, 1.05, 0.42],
    d: [0.86, 0.5, 0],
    hl: 0.75,
    hr: 0.3,
    elb: 0.2,
  };
  const blows = (a, b, n) => {
    const o = [];
    for (let k = 0; k < n; k++) {
      o.push([a + ((b - a) * k) / n, rod(0.76)], [a + ((b - a) * (k + 0.55)) / n, rod(0.98)]);
    }
    return o;
  };
  const bend = {
    root: [0, 0.84, -0.1],
    ch: [0.5, 0, 0],
    hd: [-0.1, 0],
    fl: [0.14, 0.07, 0.14],
    fr: [-0.14, 0.07, -0.16],
    w: [-0.3, 1, 0.3],
    d: [0, 1, 0],
  };
  const flip = ([x, y, z]) => [-x, y, z],
    hand = h => (typeof h === 'number' ? h : flip(h));
  // the same movement for a man on the other side of the barrel
  const mirror = p => {
    const q = { ...REST, ...p };
    return {
      ...q,
      root: flip(q.root),
      ch: [q.ch[0], -q.ch[1], -q.ch[2]],
      hd: [q.hd[0], -q.hd[1]],
      fl: flip(q.fr),
      fr: flip(q.fl),
      w: flip(q.w),
      d: flip(q.d),
      hl: hand(q.hr),
      hr: hand(q.hl),
    };
  };
  // a handspike with its far end at a fixed place near the ground, raised by so many radians
  const lever = a => ({ w: [0, 0.14 + 0.85 * sin(a), 1.22 - 0.85 * cos(a)], d: [0, -sin(a), cos(a)] });
  const FREE = { w: [-0.3, 0.8, 0], d: [0, 1, 0], hl: [0.24, 0.885, 0.05], hr: [-0.24, 0.885, 0.05] };
  // The other man of the pair takes hold once the staff is at the muzzle, and lets go when it is out.
  const partner = (list, side) =>
      track([[0, FREE], ...list.filter(([, p]) => p !== HOLD && p !== lift).map(([t, p]) => [t, side(p)]), [1, FREE]]),
    same = p => p,
    left = list => track(list.map(([t, p]) => [t, p === HOLD ? HOLD : mirror(p)])); // the man on the left with a staff of his own
  const wheelman = (t, side) => {
    const k = 0.5 - 0.5 * cos(t * 2 * PI); // a heave at a time
    return flat(
      side({
        root: [0.02, 0.84 - 0.03 * k, 0.06 * k],
        rot: [0.2 + 0.12 * k, 0.4, 0],
        ch: [0.12, 0.5, 0.1],
        hd: [-0.25, -0.2],
        fl: [0.12, 0.07, 0.22],
        fr: [-0.16, 0.07, -0.38],
        w: [0.38, 1.0, 0.36 + 0.08 * k],
        d: [0, 0.86, 0.5],
        hl: 0.14,
        hr: -0.12,
      }),
    );
  };
  const wave = (t, n = 1) => sin(t * n * 2 * PI),
    swell = (t, a, b, c, d) => {
      const e = (x, y) => {
        const u = Math.min(1, Math.max(0, (t - x) / (y - x)));
        return u * u * (3 - 2 * u);
      };
      return e(a, b) * (1 - e(c, d)); // up from a to b, down from c to d
    };
  const between = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  const SPONGE = [
      [0, HOLD],
      [0.12, lift],
      [0.2, rod(0)],
      [0.38, rod(0.98)],
      ...[0, 1, 2, 3].map(k => [0.42 + k * 0.07, rod(k % 2 ? 0.98 : 0.82, { ch: [0.38, k % 2 ? 0.4 : 0.1, 0] })]),
      [0.68, rod(0.98)],
      [0.84, rod(0)],
      [0.92, lift],
      [1, HOLD],
    ],
    RAM = [
      [0, HOLD],
      [0.08, lift],
      [0.14, rod(0)],
      [0.28, rod(0.98)],
      ...blows(0.3, 0.84, 8),
      [0.86, rod(0.98)],
      [0.95, rod(0)],
      [1, HOLD],
    ], // eight blows on the powder
    RAM4 = [
      [0, HOLD],
      [0.1, lift],
      [0.18, rod(0)],
      [0.36, rod(0.98)],
      ...blows(0.4, 0.8, 4),
      [0.82, rod(0.98)],
      [0.94, rod(0)],
      [1, HOLD],
    ]; // four on the ball
  // the ladle is held out past the muzzle, its spoon towards the man with the sack
  const spoon = { ch: [0.08, 0.1, 0], hd: [0.2, 0], w: [-0.16, 1.02, 0.12], d: [-0.02, -0.02, 1], hl: 0.1, hr: -0.14 };
  // Taking things up: down to where it lies, hands round it, up with it.
  const low = (y, z) => {
      const k = Math.min(1, Math.max(0, (0.95 - y) / 0.9)); // how far he has to go down
      return {
        root: [0, 0.9 - 0.52 * k, -0.06 - 0.06 * k],
        ch: [0.42 + 1.05 * k, 0, 0],
        hd: [0.05 - 0.35 * k, 0],
        fl: [0.17, 0.07, 0.14 + 0.06 * k],
        fr: [-0.17, 0.07, -0.08 - 0.12 * k],
        w: [0, y, z],
      };
    },
    take = (down, up) =>
      track([
        [0, FREE],
        [GRIP - 0.05, down],
        [GRIP + 0.05, down],
        [1, up],
      ]),
    BALL = { ch: [0.04, 0, 0], w: [0, 1.0, 0.27], d: [0, 1, 0], hl: [0.05, 0.96, 0.26], hr: [-0.05, 0.96, 0.26] }, // 8 pounds against the chest
    CARRY = { ch: [0.02, 0, 0], w: [0, 0.98, 0.3], d: [0, 1, 0], hl: [0.12, 0.95, 0.29], hr: [-0.12, 0.95, 0.29] },
    HORN = [-0.21, 0.95, 0.12],
    // The touch-hole, from a man who stands half a metre beside the breech and looks at it; it is as high as his lowest ribs
    HOLE = y => ({ hr: [0, 1.2 + y, 0.56], tip: [0, -1, 0.05] }), // where the priming horn and the pricker hang
    HAUL = {
      ch: [0.1, 0.35, 0],
      hd: [-0.3, -0.3],
      root: [0, 0.87, 0],
      w: [0.27, 0.96, 0.1],
      d: [0, 0.03, 1],
      hl: 0.2,
      hr: -0.02,
    }, // a drag rope, on his left
    VENT = { ...bend, root: [0, 0.86, -0.06], ch: [0.36, 0, 0], hd: [0.3, 0], hl: [0.21, 1.12, 0.43], ol: 0.7 };
  // At the touch-hole, which lies lower on a small gun: low, in metres.
  const atVent = low => ({
    gVent: t =>
      flat({
        ...REST,
        ...VENT,
        ...HOLE(0.035 + low),
        pin: 1,
        hd: [0.32, 0.05 * sin(t * 2 * PI)],
      }), // he presses the peg into the touch-hole, so that no draught fans a spark while they load
    // pricker and horn hang at his belt: he takes them, uses them over the vent and lets them hang again
    gPrick: track([
      [0, FREE],
      [0.15, { ...FREE, hd: [0.25, -0.2], ch: [0.1, 0, 0], hr: HORN, pin: 1 }],
      [0.35, { ...VENT, ...HOLE(0.17 + low), pin: 1 }],
      ...[0.03, 0.12, 0.03, 0.12, 0.04, 0.17].map((y, k) => [0.42 + 0.075 * k, { ...VENT, ...HOLE(y + low), pin: 1 }]),
      [0.93, { ...FREE, hd: [0.15, -0.1], ch: [0.1, 0, 0], hr: HORN, pin: 1 }],
      [1, FREE],
    ]),
    gPrime: track([
      [0, FREE],
      [0.15, { ...FREE, hd: [0.25, -0.2], ch: [0.1, 0, 0], hr: HORN, tip: [0, 1, 0.15] }],
      [0.35, { ...VENT, hr: [-0.03, 1.33 + low, 0.46], tip: [0.1, 0.4, 0.8] }],
      [0.45, { ...VENT, hr: [-0.05, 1.33 + low, 0.49], tip: [0.25, -0.85, 0.45] }],
      [0.7, { ...VENT, hr: [-0.04, 1.32 + low, 0.5], tip: [0.25, -0.85, 0.4] }],
      [0.76, { ...VENT, hr: [-0.03, 1.33 + low, 0.46], tip: [0.1, 0.4, 0.8] }],
      [0.93, { ...FREE, hd: [0.15, -0.1], ch: [0.1, 0, 0], hr: HORN, tip: [0, 1, 0.15] }],
      [1, FREE],
    ]),
    gFire: track([
      [0, HOLD],
      [0.35, { ...HOLD, ch: [0.1, -0.3, 0], w: [-0.2, 1.25, 0.3], d: [0.1, 0.75, 0.6], hr: 0 }],
      [
        0.7,
        {
          ch: [0.3, -0.5, 0],
          hd: [-0.05, 0.4],
          root: [0, 0.88, 0.02],
          fl: [0.13, 0.07, 0.22],
          fr: [-0.14, 0.07, -0.26],
          w: [-0.14, 1.36 + low, 0.55],
          d: [0.1, -0.08, 1],
          hr: -0.1,
          hl: [0.24, 0.9, -0.1],
        },
      ],
      [
        0.86,
        {
          ch: [0.3, -0.5, 0],
          hd: [-0.05, 0.4],
          root: [0, 0.88, 0.02],
          fl: [0.13, 0.07, 0.22],
          fr: [-0.14, 0.07, -0.26],
          w: [-0.14, 1.31 + low, 0.55],
          d: [0.1, -0.12, 1],
          hr: -0.1,
          hl: [0.24, 0.9, -0.1],
        },
      ],
      [1, { ...HOLD, ch: [-0.12, 0.5, 0], hd: [0.1, 0.5], root: [0, 0.87, -0.1], hr: 0 }],
    ]),
  });
  const S = {
    ...atVent(0),
    ...Object.fromEntries(Object.entries(atVent(LOWER)).map(([k, pose]) => [k + '3', pose])),
    gHold: t =>
      flat({ ...REST, ...HOLD, ch: [0.015 * sin(t * 2 * PI), 0, 0], hd: [0, 0.25 * sin(t * 2 * PI) * sin(t * PI)] }),
    gPoint: t =>
      flat({
        ...REST,
        root: [0, 0.66, -0.14],
        ch: [0.55, 0.05 * sin(t * 2 * PI), 0],
        hd: [-0.35, 0.05 * sin(t * 2 * PI)],
        fl: [0.17, 0.07, 0.24],
        fr: [-0.16, 0.07, -0.26],
        hl: [0.1, 0.84, 0.5],
        hr: [-0.08, 0.86 + 0.02 * sin(t * 4 * PI), 0.52 + 0.03 * sin(t * 4 * PI)],
        w: [-0.3, 1, 0.3],
        d: [0, 1, 0],
      }),
    gHeave: t => {
      const k = 0.5 - 0.5 * cos(t * 2 * PI);
      return flat({
        ...REST,
        root: [0, 0.78 + 0.04 * k, -0.06 - 0.06 * k],
        ch: [0.72 - 0.4 * k, 0, 0],
        hd: [-0.2, 0],
        fl: [0.17, 0.07, 0.2],
        fr: [-0.17, 0.07, -0.2],
        ...lever(0.62 + 0.26 * k),
        hl: -0.12,
        hr: -0.45,
      });
    }, // the end stays under the wheel or the trail, the man lifts the other
    gLift: t => {
      const k = 0.5 - 0.5 * cos(t * 2 * PI);
      return flat({
        ...REST,
        root: [0, 0.86, -0.06],
        ch: [0.3 - 0.06 * k, 0, 0],
        hd: [0.05, 0],
        fl: [0.17, 0.07, 0.2],
        fr: [-0.17, 0.07, -0.2],
        w: [0, 0.98 - 0.05 * k, 0.4],
        d: [0, -0.1 + 0.07 * k, 1],
        hl: -0.04,
        hr: -0.36,
      });
    }, // the breech raised on the end of the handspike, for the wedge
    // behind the wheel, his hands on the tyre one above the other, so that he turns it as he walks
    gPush: gait({ ch: [0.12, 0, 0], hd: [-0.35, 0], root: [0, 0.86, 0], hl: [0.03, 1.12, 0.62], hr: [-0.03, 0.9, 0.55], ol: 0.5, or: 0.5 }, 0.3, 0.07, 0.3, 0.015, 0), // prettier-ignore
    gPullR: gait(HAUL, 0.3, 0.07, 0.3, 0.015, 0),
    gPullL: gait(mirror(HAUL), 0.3, 0.07, 0.3, 0.015, 0),
    // beside the wheel, both hands on a spoke
    gWheelR: t => wheelman(t, same),
    gWheelL: t => wheelman(t, mirror),
    gCarry: t => {
      const f = gait(CARRY, 0.3, 0.08, 0, 0.02, 0);
      return f(t);
    },
    gBallWalk: gait(BALL, 0.3, 0.08, 0, 0.02, 0),
    gSponge: track(SPONGE),
    gSpongeL: partner(SPONGE, mirror),
    // he holds the ladle out and it is filled
    gFill: track([
      [0, HOLD],
      [0.2, spoon],
      [0.95, { ...spoon, w: [-0.16, 1.0, 0.12] }],
      [1, spoon],
    ]),
    // to the bottom of the bore, half a turn, and out empty
    gLadle: track([
      [0, spoon],
      [0.11, { ch: [0.2, 0.1, 0], hd: [0.2, 0.1], w: [-0.77, 1.04, -0.1], d: [0.87, 0, 0.5], hl: 1, hr: 0.6 }],
      [0.22, rod(0)],
      [0.48, rod(0.98)],
      [0.56, rod(0.98, { ch: [0.38, 0.45, -0.15] })],
      [0.64, rod(0.98, { ch: [0.38, 0.1, -0.05] })],
      [0.86, rod(0)],
      [1, HOLD],
    ]),
    gRamL: left(RAM),
    gRamR: partner(RAM, same),
    gRam4L: left(RAM4),
    gRam4R: partner(RAM4, same),
    // the ball from his arms into the muzzle, which lies a little to his right, and pushed in with the flat of the hand
    gServe: track([
      [0, BALL],
      [
        0.3,
        { ch: [0.32, -0.1, 0], hd: [0.2, -0.1], w: [0.02, 1.05, 0.42], hl: [0.1, 1.02, 0.41], hr: [-0.05, 1.0, 0.4] },
      ],
      [
        0.6,
        { ch: [0.34, -0.2, 0], hd: [0.2, -0.3], w: [-0.11, 1.05, 0.42], hl: [0, 1.04, 0.42], hr: [-0.13, 0.98, 0.38] },
      ],
      [
        0.78,
        {
          ch: [0.34, -0.35, 0],
          hd: [0.2, -0.4],
          w: [-0.26, 1.05, 0.42],
          hl: [-0.07, 1.05, 0.42],
          hr: [-0.17, 0.95, 0.34],
        },
      ],
      [1, FREE],
    ]),
    gWad: track([
      [0, { ...CARRY, w: [0, 1.02, 0.32], d: [1, 0, 0], hl: [0.07, 1.0, 0.31], hr: [-0.07, 1.0, 0.31] }],
      [
        0.4,
        {
          ch: [0.32, 0.1, 0],
          hd: [0.2, 0.2],
          w: [0.12, 1.05, 0.42],
          d: [1, 0, 0],
          hl: [0.17, 1.0, 0.38],
          hr: [0.05, 1.04, 0.41],
        },
      ],
      [
        0.65,
        {
          ch: [0.34, 0.3, 0],
          hd: [0.2, 0.35],
          w: [0.32, 1.05, 0.42],
          d: [1, 0, 0],
          hl: [0.2, 0.97, 0.36],
          hr: [0.15, 1.05, 0.42],
        },
      ],
      [1, FREE],
    ]),
    // ---- small tasks ----
    // the sack tipped over the ladle, held by the neck and the bottom
    gPour: t => {
      const k = swell(t, 0.05, 0.3, 0.8, 0.97);
      return flat({
        ...REST,
        ch: [0.02 + 0.2 * k, 0, 0],
        hd: [0.1 + 0.15 * k, 0],
        fl: [0.13, 0.07, 0.16],
        fr: [-0.13, 0.07, -0.14],
        w: [0, 0.98 + 0.28 * k, 0.3 + 0.14 * k],
        d: [0, 1 - 1.85 * k, 0.75 * k],
        hl: between([0.12, 0.95, 0.29], [0.1, 1.33, 0.38], k),
        hr: between([-0.12, 0.95, 0.29], [-0.1, 1.2, 0.46], k),
      });
    },
    gDip: t => {
      const k = 0.5 + 0.5 * wave(t);
      return flat({
        ...REST,
        root: [0, 0.8, -0.08],
        ch: [0.5 + 0.08 * k, 0.12 * wave(t, 2), 0],
        hd: [0, 0],
        fl: [0.15, 0.07, 0.16],
        fr: [-0.15, 0.07, -0.16],
        w: [0, 2.06 + 0.14 * k, 0.06],
        d: [0.02 * wave(t, 2), -1, 0.2],
        hl: 0.8 + 0.14 * k,
        hr: 1.12 + 0.14 * k,
      });
    }, // the sponge head up and down in the bucket
    gTwist: t =>
      flat({
        ...REST,
        ch: [0.16, 0.06 * wave(t), 0],
        hd: [0.35, 0],
        w: [0, 1.06, 0.33],
        d: [1, 0, 0],
        hl: [0.08 + 0.02 * wave(t), 1.06 + 0.05 * wave(t), 0.33],
        hr: [-0.08 + 0.02 * wave(t), 1.06 - 0.05 * wave(t), 0.33],
      }),
    gBall: t => flat({ ...REST, ...BALL, ch: [0.02, 0.05 * wave(t), 0.02 * wave(t)], hd: [0.1, 0.25 * wave(t)] }),
    gHug: t =>
      flat({
        ...REST,
        ch: [-0.04, 0.05 * wave(t), 0.02 * wave(t)],
        hd: [0.1, 0.25 * wave(t)],
        w: [0, 0.98 + 0.01 * wave(t, 2), 0.3],
        d: [0, 1, 0],
        hl: [0.12, 0.95, 0.29],
        hr: [-0.12, 0.95, 0.29],
      }),
    gBlow: t => {
      const k = swell(t, 0.05, 0.25, 0.6, 0.8);
      return flat({
        ...REST,
        ch: [0.05 + 0.1 * k, 0, 0],
        hd: [0.05 + 0.15 * k, -0.2 * k],
        w: between([-0.27, 1.1, 0.16], [-0.05, 0.79, 0.34], k),
        d: [0, 1, 0.04],
        hr: 0.12,
        hl: between([0.24, 0.885, 0.06], [0.08, 1.43, 0.36], k),
        ol: 0.4 + 0.3 * k,
      });
    }, // the match brought to his mouth, the other hand round it
    gEars: track([
      [0, FREE],
      [
        0.25,
        {
          ...FREE,
          ch: [0.18, 0.3, 0],
          hd: [0.2, 0.2],
          root: [0, 0.88, 0],
          hl: [0.14, 1.62, 0.04],
          hr: [-0.14, 1.62, 0.04],
          ol: 0.7,
          or: 0.7,
        },
      ],
      [
        0.8,
        {
          ...FREE,
          ch: [0.18, 0.3, 0],
          hd: [0.2, 0.2],
          root: [0, 0.88, 0],
          hl: [0.14, 1.62, 0.04],
          hr: [-0.14, 1.62, 0.04],
          ol: 0.7,
          or: 0.7,
        },
      ],
      [1, FREE],
    ]),
    gSight: t => {
      const l = swell(t, 0.1, 0.2, 0.32, 0.42),
        r = swell(t, 0.55, 0.65, 0.77, 0.87);
      return flat({
        ...REST,
        ...FREE,
        root: [0, 0.68, -0.1],
        ch: [0.42, 0.12 * (l - r), 0],
        hd: [-0.35, 0],
        fl: [0.16, 0.07, 0.26],
        fr: [-0.17, 0.07, -0.26],
        hl: between([0.16, 0.76, 0.3], [0.7, 1.12, 0.2], l),
        hr: between([-0.16, 0.76, 0.3], [-0.7, 1.12, 0.2], r),
        ol: 0.4 + 0.5 * l,
        or: 0.4 + 0.5 * r,
      });
    }, // his eye along the barrel, his arm showing which way the trail must go
    gSign: t => {
      const k = 0.5 - 0.5 * Math.cos(t * 2 * PI);
      return flat({
        ...REST,
        ...FREE,
        ch: [0.06, 0.1, 0],
        hl: [0.24, 1.05 + 0.4 * k, 0.5 - 0.12 * k],
        hr: [-0.24, 0.98, -0.05],
        ol: 0.9,
        hd: [0.05, 0],
      });
    }, // on, on!
    gWord: track([
      [0, FREE],
      [0.3, { ...FREE, ch: [-0.05, 0, 0.05], hr: [-0.28, 1.95, 0.12], or: 0.9 }],
      [0.8, { ...FREE, ch: [-0.05, 0, 0.05], hr: [-0.28, 1.95, 0.12], or: 0.9 }],
      [1, { ...FREE, ch: [0.12, 0.1, 0], hr: [-0.3, 0.98, 0.45] }],
    ]),
    // ---- rest ----
    gStand: t =>
      flat({
        ...REST,
        ...FREE,
        root: [0.035 * wave(t), 0.925, 0],
        ch: [0.02, 0.03 * wave(t), -0.03 * wave(t)],
        hd: [0.02, 0.2 * wave(t)],
        hl: [0.24, 0.885, 0.05 + 0.02 * wave(t)],
      }),
    gLook: t => {
      const k = swell(t, 0.08, 0.2, 0.75, 0.9);
      return flat({
        ...REST,
        ...FREE,
        ch: [0.05 * k, 0.15 * wave(t), 0],
        hd: [-0.05 * k, 0.35 * wave(t)],
        root: [0, 0.93, 0.02 * k],
        hr: between([-0.24, 0.885, 0.05], [-0.07, 1.66, 0.2], k),
        or: 0.4 + 0.5 * k,
      });
    }, // a hand over his eyes
    gWipe: t => {
      const k = swell(t, 0.1, 0.3, 0.65, 0.85);
      return flat({
        ...REST,
        ...FREE,
        ch: [0.06 * k, 0, 0],
        hd: [0.2 * k, 0.1 * k],
        hl: between([0.24, 0.885, 0.05], [0.05 + 0.07 * wave(t, 2), 1.63, 0.16], k),
      });
    },
    gStretch: t => {
      const k = swell(t, 0.1, 0.3, 0.7, 0.9);
      return flat({
        ...REST,
        ...FREE,
        ch: [-0.28 * k, 0, 0],
        hd: [-0.15 * k, 0],
        root: [0, 0.93, 0.05 * k],
        hl: between([0.24, 0.885, 0.05], [0.15, 1.02, -0.16], k),
        hr: between([-0.24, 0.885, 0.05], [-0.15, 1.02, -0.16], k),
      });
    },
    gHands: t =>
      flat({
        ...REST,
        ...FREE,
        root: [0.03 * wave(t), 0.925, 0],
        ch: [0.02, 0.08 * wave(t), 0],
        hd: [0.08, 0.3 * wave(t)],
        hl: [0.24, 1.0, 0.02],
        hr: [-0.24, 1.0, 0.02],
      }), // on his hips
    gHoldWipe: t => {
      const k = swell(t, 0.1, 0.3, 0.65, 0.85);
      return flat({
        ...REST,
        ...HOLD,
        hd: [0.2 * k, 0.1 * k],
        hl: between([0.24, 0.885, 0.06], [0.05 + 0.07 * wave(t, 2), 1.63, 0.16], k),
      });
    },
    gHoldLook: t =>
      flat({
        ...REST,
        ...HOLD,
        root: [0.04 * wave(t), 0.925, 0],
        ch: [0.04, 0.22 * wave(t), 0],
        hd: [0, 0.45 * wave(t)],
        hl: [0.24, 0.98, 0.02],
      }),
    gWalk: gait({ ...FREE, empty: 1 }, 0.3, 0.08, 0.04, 0.02, 0.2),
    gRun: gait(
      { ...FREE, ch: [0.1, 0, 0], hl: [0.24, 1.05, 0.2], hr: [-0.24, 1.05, 0.2], empty: 1 },
      0.5,
      0.2,
      0.18,
      0.05,
      0.3,
    ),
    gStep: gait({ ...HOLD, w: [-0.27, 1.16, 0.16] }, 0.3, 0.08, 0.04, 0.02, 0), // a staff upright in the right hand
    // ---- taking up and laying down ----
    gTakeStaff: take({ ...low(0.47, 0.42), w: [-0.4, 0.47, 0.42], d: [1, 0, 0], hl: 0.58, hr: 0.2 }, HOLD),
    gTakeSpike: take({ ...low(0.05, 0.45), w: [-0.1, 0.05, 0.45], d: [1, 0, 0], hl: 0.24, hr: -0.1 }, HOLD),
    gTakeMatch: take(
      { ch: [0.12, 0.1, 0], hd: [0.15, 0], w: [-0.14, 0.62, 0.42], d: [0, 1, 0], hr: 0.42, hl: [0.24, 0.9, 0.05] },
      HOLD,
    ),
    gTakeSack: take({ ...low(0.74, 0.5), d: [0, 1, 0], hl: [0.12, 0.72, 0.47], hr: [-0.12, 0.72, 0.47] }, CARRY),
    gTakeBall: take({ ...low(0.2, 0.46), d: [0, 1, 0], hl: [0.07, 0.17, 0.45], hr: [-0.07, 0.17, 0.45] }, BALL),
    gTakeWad: take(
      { ...low(0.26, 0.46), d: [1, 0, 0], hl: [0.08, 0.25, 0.45], hr: [-0.08, 0.25, 0.45] },
      {
        ...CARRY,
        w: [0, 1.06, 0.33],
        d: [1, 0, 0],
        hl: [0.08, 1.06, 0.33],
        hr: [-0.08, 1.06, 0.33],
      },
    ),
  };
  return S;
}
