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
      const f = gait({ ch: [0.06, 0, 0], hl: [0.12, 0.98, 0.3], hr: [-0.12, 0.98, 0.3] }, 0.3, 0.08, 0.05, 0.02, 0);
      return f(t);
    },
    gSponge: track([
      [0, HOLD],
      [0.12, lift],
      [0.2, rod(0)],
      [0.38, rod(0.98)],
      ...[0, 1, 2, 3].map(k => [0.42 + k * 0.07, rod(k % 2 ? 0.98 : 0.82, { ch: [0.28, k % 2 ? 0.6 : 0.2, 0] })]),
      [0.68, rod(0.98)],
      [0.84, rod(0)],
      [0.92, lift],
      [1, HOLD],
    ]),
    gLadle: track([
      [0, HOLD],
      [0.18, { ...lift, w: [-0.5, 1.02, 0.4], d: [0.98, 0.1, 0.1] }],
      [0.34, { ...lift, w: [-0.5, 1.02, 0.4], d: [0.98, 0.06, 0.1] }],
      [0.42, rod(0)],
      [0.64, rod(0.98)],
      [0.7, rod(0.98, { ch: [0.28, 0.75, -0.15] })],
      [0.76, rod(0.98, { ch: [0.28, 0.2, -0.05] })],
      [0.9, rod(0)],
      [1, HOLD],
    ]),
    gRam: track([
      [0, HOLD],
      [0.08, lift],
      [0.14, rod(0)],
      [0.28, rod(0.98)],
      ...blows(0.3, 0.84, 8),
      [0.86, rod(0.98)],
      [0.95, rod(0)],
      [1, HOLD],
    ]), // eight blows on the powder
    gRam4: track([
      [0, HOLD],
      [0.1, lift],
      [0.18, rod(0)],
      [0.36, rod(0.98)],
      ...blows(0.4, 0.8, 4),
      [0.82, rod(0.98)],
      [0.94, rod(0)],
      [1, HOLD],
    ]), // four on the ball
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
  };
  return S;
}
