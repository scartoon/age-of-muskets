// How the gunners move. Tasks and order follow Saint-Remy (Chandler, pp. 206 to 207); the postures are ours. The tool is always
// held on the weapon bone: w is its middle, d the way it points. A man at the muzzle stands to one side, facing the barrel, and
// pushes the rammer along it, so for the man on the right the breech lies to his left (+x).
export const GUN_CLIPS = [
  ['gHold', 4, 1],
  ['gVent', 2.4, 1],
  ['gPoint', 3.2, 1],
  ['gFire', 1.4, 0],
  ['gHeave', 1.8, 1],
  ['gPush', 1.5, 1],
  ['gCarry', 1.2, 1],
  ['gSponge', 9, 0],
  ['gLadle', 10, 0],
  ['gRam', 11, 0],
  ['gRam4', 7, 0],
  ['gServe', 6, 0],
  // the left man of the pair at the muzzle, his hands on the same staff
  ['gSpongeL', 9, 0],
  ['gRamL', 11, 0],
  ['gRam4L', 7, 0],
  // small tasks
  ['gPrick', 2.4, 1],
  ['gPrime', 3.2, 1],
  ['gStoop', 4, 1],
  ['gPour', 5, 1],
  ['gDip', 3, 1],
  ['gTwist', 2, 1],
  ['gGive', 3, 1],
  ['gHug', 4, 1],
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
];
const { sin, cos, PI } = Math;
export function gunnerPoses({ track, gait, flat, REST }) {
  const HOLD = { w: [-0.27, 1.1, 0.16], d: [0, 1, 0.04], hr: 0.12, hl: [0.24, 0.84, 0.06], hd: [0, 0] };
  // the rod: in = 0 outside the bore, 1 at the bottom. Hands slide back along it as it goes in.
  const rod = (n, o = {}) => ({
    root: [0.02 + 0.16 * n, 0.9 - 0.03 * n, 0],
    ch: [0.2 + 0.08 * n, 0.15 + 0.3 * n, -0.1 * n],
    hd: [0.12, 0.35],
    fl: [0.26 + 0.08 * n, 0.07, 0.06],
    fr: [-0.24, 0.07, -0.04],
    w: [-1.65 + 1.6 * n, 1.02, 0.5],
    d: [1, 0, 0],
    hl: 1.62 - 1.38 * n,
    hr: 1.12 - 1.42 * n,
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
  const FREE = { w: [-0.3, 0.8, 0], d: [0, 1, 0], hl: [0.25, 0.82, 0.05], hr: [-0.25, 0.82, 0.05] };
  // the man on the left takes hold once the staff is at the muzzle, and lets go when it is out
  const partner = list =>
    track([[0, FREE], ...list.filter(([, p]) => p !== HOLD && p !== lift).map(([t, p]) => [t, mirror(p)]), [1, FREE]]);
  const wave = (t, n = 1) => sin(t * n * 2 * PI),
    swell = (t, a, b, c, d) => {
      const e = (x, y) => {
        const u = Math.min(1, Math.max(0, (t - x) / (y - x)));
        return u * u * (3 - 2 * u);
      };
      return e(a, b) * (1 - e(c, d)); // up from a to b, down from c to d
    };
  const between = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  const stooped = {
    root: [0, 0.6, -0.18],
    ch: [0.95, 0, 0],
    hd: [-0.15, 0],
    fl: [0.15, 0.07, 0.16],
    fr: [-0.15, 0.07, -0.18],
  };
  const SPONGE = [
      [0, HOLD],
      [0.12, lift],
      [0.2, rod(0)],
      [0.38, rod(0.98)],
      ...[0, 1, 2, 3].map(k => [0.42 + k * 0.07, rod(k % 2 ? 0.98 : 0.82, { ch: [0.28, k % 2 ? 0.6 : 0.2, 0] })]),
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
  const spoon = { ch: [0.08, 0.1, 0], hd: [0.2, 0], w: [-0.3, 1.02, 0.12], d: [-0.08, 0.02, 1], hl: 0.42, hr: -0.02 };
  const S = {
    gHold: t =>
      flat({ ...REST, ...HOLD, ch: [0.015 * sin(t * 2 * PI), 0, 0], hd: [0, 0.25 * sin(t * 2 * PI) * sin(t * PI)] }),
    gVent: t =>
      flat({
        ...REST,
        ...bend,
        hr: [-0.02 + 0.015 * sin(t * 4 * PI), 1.08, 0.5],
        hl: [0.18, 0.8, 0.16],
        hd: [0.25, 0.04 * sin(t * 2 * PI)],
      }), // thumb on the touch-hole, or pricking and priming it
    gPoint: t =>
      flat({
        ...REST,
        root: [0, 0.66, -0.14],
        ch: [0.55, 0.05 * sin(t * 2 * PI), 0],
        hd: [-0.35, 0.05 * sin(t * 2 * PI)],
        fl: [0.17, 0.07, 0.24],
        fr: [-0.16, 0.07, -0.26],
        hl: [0.14, 0.78, 0.4],
        hr: [-0.12, 0.8 + 0.03 * sin(t * 4 * PI), 0.42],
        w: [-0.3, 1, 0.3],
        d: [0, 1, 0],
      }),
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
          w: [-0.14, 1.2, 0.5],
          d: [0.05, -0.08, 1],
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
          w: [-0.14, 1.16, 0.5],
          d: [0.05, -0.14, 1],
          hr: -0.1,
          hl: [0.24, 0.9, -0.1],
        },
      ],
      [1, { ...HOLD, ch: [-0.12, 0.5, 0], hd: [0.1, 0.5], root: [0, 0.87, -0.1], hr: 0 }],
    ]),
    gHeave: t => {
      const k = 0.5 - 0.5 * cos(t * 2 * PI);
      return flat({
        ...REST,
        root: [0, 0.82 - 0.06 * k, -0.08 - 0.06 * k],
        ch: [0.45 - 0.2 * k, 0, 0],
        hd: [-0.2, 0],
        fl: [0.17, 0.07, 0.2],
        fr: [-0.17, 0.07, -0.2],
        w: [0, 0.72 + 0.14 * k, 0.46],
        d: [0, -0.32 - 0.1 * k, 1],
        hl: 0.08,
        hr: -0.32,
      });
    },
    gPush: t => {
      const f = gait(
        { ch: [0.2, 0, 0], hd: [-0.3, 0], root: [0, 0.86, 0], hl: [0.2, 1.02, 0.58], hr: [-0.2, 1.02, 0.58] },
        0.3,
        0.07,
        0.34,
        0.015,
        0,
      );
      return f(t);
    },
    gCarry: t => {
      const f = gait(
        { ch: [0.04, 0, 0], w: [0, 1, 0.34], d: [1, 0, 0], hl: [0.13, 0.96, 0.32], hr: [-0.13, 0.96, 0.32] },
        0.3,
        0.08,
        0.05,
        0.02,
        0,
      );
      return f(t);
    },
    gSponge: track(SPONGE),
    gSpongeL: partner(SPONGE),
    gLadle: track([
      [0, HOLD],
      [0.14, spoon],
      [0.46, { ...spoon, w: [-0.3, 0.99, 0.12] }],
      [0.56, rod(0)],
      [0.74, rod(0.98)],
      [0.79, rod(0.98, { ch: [0.28, 0.75, -0.15] })],
      [0.84, rod(0.98, { ch: [0.28, 0.2, -0.05] })],
      [0.94, rod(0)],
      [1, HOLD],
    ]),
    gRam: track(RAM),
    gRamL: partner(RAM),
    gRam4: track(RAM4),
    gRam4L: partner(RAM4),
    gServe: track([
      [0, {}],
      [
        0.2,
        {
          ...bend,
          root: [0, 0.62, -0.16],
          ch: [0.95, 0, 0],
          hl: [0.09, 0.3, 0.42],
          hr: [-0.09, 0.3, 0.42],
          w: [0, 0.3, 0.42],
          d: [0, 0, 1],
        },
      ],
      [
        0.3,
        {
          ...bend,
          root: [0, 0.62, -0.16],
          ch: [0.95, 0, 0],
          hl: [0.09, 0.22, 0.42],
          hr: [-0.09, 0.22, 0.42],
          w: [0, 0.22, 0.42],
          d: [0, 0, 1],
        },
      ],
      [0.55, { ch: [0.1, 0, 0], hl: [0.09, 1, 0.34], hr: [-0.09, 1, 0.34], w: [0, 1, 0.34], d: [0, 0, 1] }],
      [
        0.75,
        {
          ch: [0.25, -0.3, 0],
          root: [-0.05, 0.9, 0.02],
          hl: [-0.02, 1.04, 0.5],
          hr: [-0.2, 1.04, 0.5],
          w: [-0.12, 1.04, 0.5],
          d: [0, 0, 1],
        },
      ],
      [
        0.88,
        {
          ch: [0.25, -0.5, 0],
          root: [-0.1, 0.9, 0.02],
          hl: [-0.12, 1.04, 0.5],
          hr: [-0.3, 1.04, 0.5],
          w: [-0.4, 1.04, 0.52],
          d: [0, 0, 1],
        },
      ],
      [1, { w: [0, 0.9, 0.1], d: [0, 0, 1] }],
    ]),
    // ---- small tasks ----
    gPrick: t =>
      flat({
        ...REST,
        ...bend,
        hr: [-0.02, 1.12 + 0.09 * wave(t, 3), 0.5],
        hl: [0.1, 1.0, 0.42],
        hd: [0.3, 0.03 * wave(t)],
      }), // the pricker goes down the vent and up again
    gPrime: t => {
      const k = swell(t, 0, 0.25, 0.75, 1);
      return flat({
        ...REST,
        ...bend,
        ch: [0.42 + 0.08 * k, 0, 0],
        w: [-0.02, 1.16 + 0.05 * k + 0.012 * wave(t, 6), 0.46],
        d: [0.2, 0.7 - 1.3 * k, 0.6],
        hr: 0,
        hl: [0.09, 1.06, 0.48],
        hd: [0.3, 0],
      });
    }, // fine powder poured into it
    gStoop: t => {
      const k = swell(t, 0, 0.22, 0.6, 0.85),
        q = 0.05 * wave(t, 3) * k;
      return flat({
        ...REST,
        root: between([0, 0.9, 0], stooped.root, k),
        ch: [0.15 + 0.8 * k, 0.1 * wave(t), 0],
        hd: [0.2 - 0.3 * k, 0.1 * wave(t)],
        fl: stooped.fl,
        fr: stooped.fr,
        hl: between([0.15, 0.92, 0.3], [0.12 + q, 0.34, 0.46], k),
        hr: between([-0.15, 0.92, 0.3], [-0.12, 0.32 + q, 0.48], k),
        w: between([0, 0.92, 0.32], [0, 0.32, 0.46], k),
        d: [1, 0, 0],
      });
    },
    gPour: t => {
      const k = swell(t, 0.05, 0.3, 0.7, 0.95);
      return flat({
        ...REST,
        root: [0, 0.88, 0],
        ch: [0.22 + 0.12 * k, 0, 0],
        hd: [0.25, 0],
        fl: [0.13, 0.07, 0.16],
        fr: [-0.13, 0.07, -0.14],
        w: [0, 1.12 + 0.12 * k, 0.42],
        d: [0.35, 0.94 - 1.7 * k, 0.35],
        hl: [0.12, 1.08 + 0.16 * k, 0.4],
        hr: [-0.12, 1.02 + 0.08 * k, 0.42],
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
        w: [0, 1.95 + 0.14 * k, 0.06],
        d: [0.02 * wave(t, 2), -1, 0.32],
        hl: 0.72 + 0.14 * k,
        hr: 1.06 + 0.14 * k,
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
    gGive: t => {
      const k = swell(t, 0.05, 0.35, 0.65, 0.95);
      return flat({
        ...REST,
        root: [0, 0.9, 0.04 * k],
        ch: [0.1 + 0.2 * k, 0, 0],
        fl: [0.12, 0.07, 0.18],
        fr: [-0.13, 0.07, -0.1],
        w: [0, 1.02, 0.32 + 0.24 * k],
        d: [1, 0, 0],
        hl: [0.08, 1.0, 0.31 + 0.22 * k],
        hr: [-0.08, 1.0, 0.31 + 0.22 * k],
      });
    },
    gHug: t =>
      flat({
        ...REST,
        ch: [-0.04, 0.05 * wave(t), 0.02 * wave(t)],
        hd: [0.1, 0.25 * wave(t)],
        w: [0, 0.98 + 0.01 * wave(t, 2), 0.3],
        d: [0, 0, 1],
        hl: [0.09, 0.95, 0.3],
        hr: [-0.09, 0.95, 0.3],
      }),
    gBlow: t => {
      const k = swell(t, 0.05, 0.25, 0.6, 0.8);
      return flat({
        ...REST,
        ch: [0.05 + 0.1 * k, 0, 0],
        hd: [0.05 + 0.15 * k, -0.2 * k],
        w: between([-0.27, 1.1, 0.16], [-0.06, 0.86, 0.34], k),
        d: [0, 1, 0.04],
        hr: 0.12,
        hl: between([0.24, 0.84, 0.06], [0.06, 1.44, 0.34], k),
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
        hd: [0.05, 0],
      });
    }, // on, on!
    gWord: track([
      [0, FREE],
      [0.3, { ...FREE, ch: [-0.05, 0, 0.05], hr: [-0.28, 1.95, 0.12] }],
      [0.8, { ...FREE, ch: [-0.05, 0, 0.05], hr: [-0.28, 1.95, 0.12] }],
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
        hl: [0.25, 0.82, 0.05 + 0.02 * wave(t)],
      }),
    gLook: t => {
      const k = swell(t, 0.08, 0.2, 0.75, 0.9);
      return flat({
        ...REST,
        ...FREE,
        ch: [0.05 * k, 0.15 * wave(t), 0],
        hd: [-0.05 * k, 0.35 * wave(t)],
        root: [0, 0.93, 0.02 * k],
        hr: between([-0.25, 0.82, 0.05], [-0.07, 1.66, 0.2], k),
      });
    }, // a hand over his eyes
    gWipe: t => {
      const k = swell(t, 0.1, 0.3, 0.65, 0.85);
      return flat({
        ...REST,
        ...FREE,
        ch: [0.06 * k, 0, 0],
        hd: [0.2 * k, 0.1 * k],
        hl: between([0.25, 0.82, 0.05], [0.05 + 0.07 * wave(t, 2), 1.63, 0.16], k),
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
        hl: between([0.25, 0.82, 0.05], [0.15, 1.02, -0.16], k),
        hr: between([-0.25, 0.82, 0.05], [-0.15, 1.02, -0.16], k),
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
        hl: between([0.24, 0.84, 0.06], [0.05 + 0.07 * wave(t, 2), 1.63, 0.16], k),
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
  };
  return S;
}
