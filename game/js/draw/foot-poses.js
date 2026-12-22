// The movements of men on foot, by the names in js/content/clips.js. Written by hand from the sources named beside them.
// js/sound/drill.js times its sounds by the steps of load, clearMatch, clearFlint and fixBayonet, and js/sound/fight.js by thrust,
// club and pikeThrust: change both together.
import { sin, cos, PI } from '../core/maths.js';
import { gunnerPoses } from '../cannon/clips.js';
import { impactFootPoses } from '../impact/clips.js';
import { REST, flat, track, lerp } from './pose.js';

const PRESENT = {
  root: [0, 0.92, 0],
  ch: [0.03, -0.7, 0],
  hd: [0.06, 0.62],
  fl: [0.13, 0.07, 0.2],
  fr: [-0.14, 0.07, -0.2],
  w: [-0.1, 1.42, 0.4],
  d: [0.02, 0, 1],
  hl: 0.2,
  hr: -0.07,
  elb: 0.9,
};
const RECOVER = { ch: [0, -0.12, 0], w: [-0.06, 1.2, 0.24], d: [0.1, 0.97, 0.2], hl: 0.12, hr: -0.1 };
// Postures from L'Art Militaire François (Giffart, 1697): muzzle up to the left with the lock at the right hip (figs 22-28),
// laid flat across the body to prime (fig 36), butt down past the sword with the muzzle by the right hand to load (figs 39-52).
const PORT = {
  ch: [0, -0.12, 0],
  w: [-0.13, 1.04, 0.2],
  d: [0.66, 0.7, 0.2],
  hl: 0.3,
  hr: -0.1,
  fl: [0.16, 0.07, 0.1],
  fr: [-0.16, 0.07, -0.06],
};
const LEVEL = {
  ch: [0.05, 0, 0],
  hd: [0.3, 0],
  w: [-0.02, 1.0, 0.27],
  d: [0.96, 0.06, 0.2],
  hl: 0.3,
  hr: -0.04,
  fl: [0.16, 0.07, 0.1],
  fr: [-0.16, 0.07, -0.06],
};
const CAST = {
  ch: [0.03, 0.12, 0],
  hd: [0.02, -0.28],
  w: [0.25, 0.82, 0.24],
  d: [-0.6, 0.78, 0.14],
  hl: 0.06,
  hr: 1.08,
  fl: [0.17, 0.07, 0.1],
  fr: [-0.17, 0.07, -0.08],
};
const KNEEL = p => ({
  ...p,
  root: [0, 0.52, -0.02],
  fl: [0.13, 0.07, 0.32],
  fr: [-0.12, 0.1, -0.42],
  w: [p.w[0], p.w[1] - 0.4, p.w[2]],
});
const withHand = (p, hr, o = {}) => ({ ...p, hr, ...o });
const hat = [-0.15, 1.7, 0.1];
const ramming = (t0, t1, n) => {
  const o = [];
  for (let k = 0; k < n; k++) {
    const a = lerp(t0, t1, k / n),
      b = lerp(t0, t1, (k + 0.5) / n);
    o.push(
      [a, withHand(CAST, 1.38, { rod: [1, 0.6], ch: [-0.03, 0.1, 0.06] })],
      [b, withHand(CAST, 1.12, { rod: [1, 0.14], ch: [0.08, 0.1, -0.03] })],
    );
  }
  return o;
};
const load = match =>
  track([
    [0, { ...PRESENT, w: [-0.1, 1.36, 0.4] }],
    [0.04, PORT],
    ...(match
      ? [
          [0.07, withHand(PORT, [-0.04, 1.22, 0.3], { hd: [0.25, 0] })],
          [0.1, withHand(PORT, [0.06, 1.2, 0.3])], // prenez la mesche, remettez-la en son lieu
          [0.12, withHand({ ...PORT, w: [-0.06, 1.4, 0.24] }, -0.1, { hd: [0.1, 0] })], // soufflez dans le bassinet
          [0.15, withHand(PORT, [-0.24, 0.86, 0.14])],
          [0.19, withHand(LEVEL, [0, 1.13, 0.3])],
          [0.225, withHand(LEVEL, [0, 1.12, 0.3])], // prenez le poulverin, amorcez
          [0.24, withHand(LEVEL, 0.02)],
          [0.265, withHand({ ...PORT, w: [-0.06, 1.4, 0.24] }, -0.1, { hd: [0.1, 0] })],
        ] // fermez le bassinet, soufflez dessus
      : [
          [0.08, withHand(LEVEL, 0.03)],
          [0.12, withHand(LEVEL, [-0.24, 0.9, 0.12])],
          [0.17, withHand(LEVEL, [0, 1.14, 0.3])],
          [0.22, withHand(LEVEL, [0, 1.12, 0.3])],
          [0.25, withHand(LEVEL, 0.02)],
        ]),
    [0.3, CAST],
    [0.33, withHand(CAST, [-0.24, 0.92, 0.16], { hd: [0.2, -0.1] })],
    [0.36, withHand(CAST, 1.14)], // passez le mousquet du costé de l'épée, prenez le fourniment
    [0.39, withHand(CAST, 1.3, { ch: [-0.03, 0.1, 0.05] })],
    [0.42, withHand(CAST, 1.3, { ch: [-0.03, 0.1, 0.05] })], // laissez tomber la poudre
    [0.45, withHand(CAST, [-0.22, 0.9, 0.12], { hd: [0.2, -0.1] })],
    [0.48, withHand(CAST, 1.13)],
    [0.5, withHand(CAST, hat)],
    [0.525, withHand(CAST, 1.13)], // ball, then wad
    [0.55, withHand(CAST, 0.85, { rod: [0, 0.07] })],
    [0.575, withHand(CAST, 1.38, { rod: [0, 0.66] })],
    [0.6, withHand(CAST, 1.38, { rod: [1, 0.8] })], // tirez la baguette
    ...ramming(0.62, 0.76, 4),
    [0.775, withHand(CAST, 1.38, { rod: [1, 0.8] })],
    [0.79, withHand(CAST, 1.38, { rod: [0, 0.66] })],
    [0.825, withHand(CAST, 0.85, { rod: [0, 0.07] })], // bourez
    [0.86, PORT],
    ...(match
      ? [
          [0.885, withHand(PORT, [0.06, 1.2, 0.3])],
          [0.91, withHand(PORT, [-0.1, 1.45, 0.26], { hd: [0.1, 0.1] })],
          [0.94, withHand(PORT, 0.03, { hd: [0.3, -0.1] })],
          [0.96, withHand(PORT, 0.03, { hd: [0.3, -0.1] })],
        ]
      : [[0.9, withHand(PORT, 0.02, { hd: [0.3, -0.1] })]]),
    [1, RECOVER],
  ]);

const stride = (t, A, lift, off) => {
  const f = (t + off) % 1;
  return f < 0.5 ? [lerp(A, -A, f * 2), 0] : [lerp(-A, A, (f - 0.5) * 2), sin((f - 0.5) * 2 * PI) * lift];
};
const gait = (base, A, lift, lean, bob, swing) => t => {
  const [zl, yl] = stride(t, A, lift, 0),
    [zr, yr] = stride(t, A, lift, 0.5),
    b = { ...REST, ...base };
  const q = {
    ...b,
    root: [0, b.root[1] - 0.03 + bob * Math.abs(sin(t * 2 * PI)), 0],
    rot: [lean, 0.07 * cos(t * 2 * PI), 0],
    ch: [b.ch[0] + lean * 0.5, b.ch[1] - 0.1 * cos(t * 2 * PI), 0],
    fl: [0.09, 0.07 + yl, zl],
    fr: [-0.09, 0.07 + yr, zr],
  };
  const wob = 0.015 * sin(t * 4 * PI);
  q.w = [b.w[0], b.w[1] + wob, b.w[2] + lean * 0.4];
  if (swing) q.hr = [-0.25, 0.86, 0.05 + swing * cos(t * 2 * PI)];
  if (swing && base.empty) q.hl = [0.25, 0.9, 0.08 - swing * cos(t * 2 * PI)];
  return flat(q);
};
const CHARGE = {
  ch: [0.12, -0.55, 0],
  hd: [0, 0.5],
  w: [-0.17, 1.06, 0.1],
  d: [0.12, 0.12, 1],
  hl: 0.38,
  hr: -0.08,
  fl: [0.13, 0.07, 0.26],
  fr: [-0.14, 0.07, -0.26],
  root: [0, 0.86, 0],
};
const PIKE = { w: [-0.2, 1.3, 0.16], d: [0.0, 1, -0.03], hr: 0, hl: [0.22, 0.84, 0.05] };
const PLEVEL = {
  ch: [0.05, -0.8, 0],
  hd: [0, 0.72],
  w: [-0.12, 1.38, -0.1],
  d: [0.03, -0.02, 1],
  hl: 0.42,
  hr: -0.22,
  fl: [0.12, 0.07, 0.3],
  fr: [-0.14, 0.07, -0.28],
  root: [0, 0.87, 0],
};
const PBRACE = {
  ch: [0.35, -0.4, 0],
  hd: [-0.2, 0.35],
  root: [0, 0.72, 0],
  w: [-0.14, 0.72, 0.5],
  d: [0, 0.42, 0.9],
  hl: 0.2,
  hr: -0.15,
  fl: [0.13, 0.07, 0.42],
  fr: [-0.12, 0.07, -0.35],
};
const dead = o => ({
  lie: 1,
  fl: [0.16, 0.1, 0.05],
  fr: [-0.14, 0.13, -0.02],
  hl: [0.55, 0.06, 0],
  hr: [-0.5, 0.07, 0.2],
  w: [-0.7, 0.05, 0.2],
  d: [0.3, 0, 0.95],
  ...o,
});
const breathe =
  (p, a = 0.008) =>
  t =>
    flat({
      ...REST,
      ...p,
      ch: [(p.ch || REST.ch)[0] + a * 2 * sin(t * 2 * PI), (p.ch || REST.ch)[1], 0],
      hd: [(p.hd || [0, 0])[0], (p.hd || [0, 0])[1] + 0.22 * sin(t * 2 * PI) * sin(t * PI)],
    });
const hitB = {
  ch: [-0.25, 0.3, 0],
  hd: [-0.4, 0],
  w: [-0.2, 1.25, 0.35],
  d: [0.4, 0.4, 0.8],
  hl: 0.2,
  hr: [-0.4, 1.4, 0.1],
  root: [0, 0.9, -0.1],
};
export const FOOT_POSES = {
  ...impactFootPoses({ track }),
  stand: breathe({}),
  ready: breathe(RECOVER),
  walk: gait({}, 0.36, 0.1, 0.03, 0.025, 0.16),
  run: gait(PORT, 0.5, 0.2, 0.16, 0.05),
  present: track([
    [0, RECOVER],
    [1, PRESENT],
  ]),
  stoopPresent: track([
    [0, RECOVER],
    [1, { ...PRESENT, root: [0, 0.8, 0], w: [-0.1, 1.3, 0.4], fl: [0.15, 0.07, 0.26], fr: [-0.15, 0.07, -0.26] }],
  ]),
  kneel: track([
    [0, RECOVER],
    [1, { ...KNEEL(RECOVER), root: [0, 0.5, 0] }],
  ]),
  kneelPresent: track([
    [0, RECOVER],
    [1, KNEEL(PRESENT)],
  ]),
  fire: track([
    [0, PRESENT],
    [0.06, { ...PRESENT, w: [-0.1, 1.45, 0.33], d: [0.02, 0.09, 1], ch: [-0.05, -0.75, 0] }],
    [0.4, PRESENT],
    [1, { ...PRESENT, w: [-0.1, 1.36, 0.4], d: [0.02, 0.03, 1] }],
  ]),
  kneelFire: track([
    [0, KNEEL(PRESENT)],
    [0.06, { ...KNEEL(PRESENT), w: [-0.1, 1.05, 0.33], d: [0.02, 0.09, 1] }],
    [0.4, KNEEL(PRESENT)],
    [1, KNEEL(PRESENT)],
  ]),
  // Misfire. The charge is still in the barrel: wait, blow on the match, prick the touch-hole, blow the pan clear, prime, shut the pan,
  // match back in the cock. Hands follow Giffart's match and pan figures (22-36); the order after a misfire is our reconstruction.
  clearMatch: track([
    [0, PRESENT],
    [0.12, PRESENT],
    [0.2, PORT],
    [0.25, withHand(PORT, [0.04, 1.2, 0.3], { hd: [0.25, 0] })],
    [0.31, withHand(PORT, [-0.03, 1.5, 0.24], { hd: [0.12, 0] })],
    [0.36, withHand(PORT, [-0.03, 1.5, 0.24], { hd: [0.12, 0] })],
    [0.42, withHand(LEVEL, [0, 1.08, 0.3])],
    [0.45, withHand(LEVEL, [0, 1.15, 0.3])],
    [0.48, withHand(LEVEL, [0, 1.07, 0.3])],
    [0.51, withHand(LEVEL, [0, 1.15, 0.3])],
    [0.56, withHand({ ...PORT, w: [-0.06, 1.4, 0.24] }, -0.1, { hd: [0.1, 0] })],
    [0.63, withHand(PORT, [-0.24, 0.86, 0.14])],
    [0.7, withHand(LEVEL, [0, 1.13, 0.3])],
    [0.77, withHand(LEVEL, [0, 1.12, 0.3])],
    [0.81, withHand(LEVEL, 0.02)],
    [0.88, withHand(PORT, [0.06, 1.2, 0.3])],
    [0.94, withHand(PORT, 0.03, { hd: [0.3, -0.1] })],
    [1, RECOVER],
  ]),
  clearFlint: track([
    [0, PRESENT],
    [0.14, PRESENT],
    [0.24, PORT],
    [0.31, withHand(LEVEL, 0.03)],
    [0.38, withHand(LEVEL, [0, 1.08, 0.3])],
    [0.43, withHand(LEVEL, [0, 1.15, 0.3])],
    [0.48, withHand(LEVEL, [0, 1.07, 0.3])],
    [0.57, withHand(LEVEL, [-0.24, 0.9, 0.12])],
    [0.67, withHand(LEVEL, [0, 1.14, 0.3])],
    [0.76, withHand(LEVEL, [0, 1.12, 0.3])],
    [0.82, withHand(LEVEL, 0.02)],
    [0.91, withHand(PORT, 0.02, { hd: [0.3, -0.1] })],
    [1, RECOVER],
  ]),
  // Hits. A ball in the head drops a man where he stands; in the body he folds; in the arm or leg he may still get himself to the rear.
  dieKnees: track([
    [0, RECOVER],
    [0.12, { ...hitB, ch: [0.35, 0, 0], hd: [0.4, 0], root: [0, 0.84, 0] }],
    [
      0.36,
      {
        ...KNEEL(RECOVER),
        root: [0, 0.46, 0.02],
        fr: [-0.12, 0.1, -0.36],
        fl: [0.13, 0.1, -0.34],
        ch: [0.3, 0.1, 0.05],
        hd: [0.45, 0],
        hl: [0.1, 0.85, 0.2],
        hr: [-0.06, 0.84, 0.2],
      },
    ],
    [
      0.6,
      {
        ...KNEEL(RECOVER),
        root: [0, 0.44, 0.04],
        fr: [-0.12, 0.1, -0.36],
        fl: [0.13, 0.1, -0.34],
        ch: [0.5, 0.1, 0.12],
        hd: [0.5, 0.1],
        hl: [0.12, 0.7, 0.22],
        hr: [-0.05, 0.72, 0.22],
      },
    ],
    [
      0.85,
      dead({
        root: [0, 0.16, 0.3],
        rot: [1.4, 0.35, 0],
        hl: [0.3, 0.06, 0.7],
        hr: [-0.35, 0.06, 1],
        w: [-0.5, 0.05, 0.7],
      }),
    ],
    [
      1,
      dead({
        root: [0, 0.13, 0.3],
        rot: [1.52, 0.35, 0],
        hl: [0.3, 0.05, 0.7],
        hr: [-0.35, 0.05, 1],
        w: [-0.5, 0.05, 0.7],
      }),
    ],
  ]),
  dieDrop: track([
    [0, PRESENT],
    [0.15, { ...hitB, hd: [-0.6, 0.2], root: [0, 0.8, -0.04] }],
    [
      0.55,
      dead({
        root: [-0.12, 0.24, -0.18],
        rot: [-1.1, -0.4, 0.3],
        hl: [0.4, 0.1, -0.5],
        hr: [-0.6, 0.1, -0.5],
        w: [-0.5, 0.06, 0.3],
      }),
    ],
    [
      1,
      dead({
        root: [-0.12, 0.14, -0.22],
        rot: [-1.5, -0.4, 0.25],
        hl: [0.4, 0.05, -0.6],
        hr: [-0.65, 0.05, -0.5],
        w: [-0.5, 0.05, 0.3],
      }),
    ],
  ]),
  lieHurt: t => {
    const s = sin(t * 2 * PI),
      c = cos(t * 2 * PI),
      k = 0.5 - 0.5 * c;
    return flat({
      ...REST,
      ...dead({
        root: [0, 0.13, -0.5],
        rot: [-1.55 + 0.05 * k, 0.2 + 0.06 * s, 0.08 * s],
        ch: [0.12 * k, 0, 0],
        hd: [0.25 * k, 0.35 * s],
        hl: [0.12 + 0.06 * s, 0.3 + 0.05 * k, -0.55],
        hr: [-0.12, 0.29 + 0.04 * k, -0.5],
        fl: [0.16, 0.1, -0.02 - 0.22 * k],
        fr: [-0.14, 0.13, -0.02],
      }),
    });
  },
  stagger: track([
    [0, RECOVER],
    [
      0.14,
      { ...RECOVER, ch: [-0.18, 0.5, 0.12], hd: [-0.25, 0.3], root: [0.03, 0.88, -0.08], fr: [-0.16, 0.07, -0.3] },
    ],
    [
      0.4,
      {
        ...RECOVER,
        ch: [0.32, 0.2, 0.08],
        hd: [0.35, 0.1],
        root: [0.04, 0.8, -0.05],
        fr: [-0.16, 0.07, -0.3],
        w: [-0.08, 1.02, 0.28],
      },
    ],
    [0.7, { ...RECOVER, ch: [0.2, 0.05, 0], hd: [0.25, 0], root: [0, 0.86, 0], w: [-0.07, 1.1, 0.26] }],
    [1, RECOVER],
  ]),
  limp: t => {
    const g = gait(
      { empty: 1, ch: [0.28, 0.1, 0.14], hd: [0.2, 0], hl: [0.24, 0.95, 0.1], hr: [-0.13, 0.72, 0.12] },
      0.24,
      0.06,
      0.05,
      0.06,
      0,
    );
    return g(t);
  },
  armHurt: gait(
    { empty: 1, ch: [0.16, 0.1, 0], hd: [0.15, 0], hl: [-0.06, 1.12, 0.2], hr: [-0.14, 1.0, 0.19] },
    0.33,
    0.1,
    0.04,
    0.025,
    0,
  ),
  reloadMatch: load(true),
  reloadFlint: load(false),
  fixBayonet: track([
    [0, RECOVER],
    [0.15, CAST],
    [0.35, withHand(CAST, [0.14, 0.95, 0.16], { ch: [0.08, 0.2, 0] })],
    [0.5, withHand(CAST, 1.38)],
    [0.62, withHand(CAST, 1.16)],
    [0.7, withHand(CAST, 1.2)],
    [0.76, withHand(CAST, 1.14)],
    [1, CHARGE],
  ]),
  chargeRun: gait(CHARGE, 0.5, 0.18, 0.14, 0.05),
  guard: breathe(CHARGE, 0.02),
  thrust: track([
    [0, CHARGE],
    [0.22, { ...CHARGE, w: [-0.2, 1.08, -0.06], ch: [0.02, -0.8, 0] }],
    [
      0.42,
      {
        ...CHARGE,
        w: [-0.08, 1.12, 0.55],
        ch: [0.28, -0.15, 0],
        hd: [-0.1, 0.1],
        fl: [0.13, 0.07, 0.55],
        root: [0, 0.8, 0.16],
      },
    ],
    [0.6, { ...CHARGE, w: [-0.08, 1.1, 0.5], ch: [0.26, -0.2, 0], fl: [0.13, 0.07, 0.55], root: [0, 0.8, 0.14] }],
    [1, CHARGE],
  ]),
  club: track([
    [0, PORT],
    [
      0.3,
      { ch: [-0.12, -0.5, 0], w: [-0.25, 1.75, -0.05], d: [0.2, -0.75, -0.6], hl: 0.75, hr: 0.4, root: [0, 0.9, 0] },
    ],
    [
      0.5,
      {
        ch: [0.35, 0.2, 0],
        w: [0, 1.0, 0.75],
        d: [0.05, 0.35, -0.95],
        hl: 0.75,
        hr: 0.45,
        fl: [0.13, 0.07, 0.4],
        root: [0, 0.85, 0.1],
      },
    ],
    [1, PORT],
  ]),
  flee: gait({ empty: 1, w: [0.17, 1.2, 0.1] }, 0.52, 0.24, 0.2, 0.05, 0.3),
  // the knees go first, he sinks, then rolls onto his back: a ball stops a man, it does not throw him
  dieBack: track([
    [0, PRESENT],
    [0.14, { ...hitB, ch: [0.18, 0.2, 0], hd: [0.3, 0], root: [0, 0.87, -0.02] }],
    [
      0.42,
      {
        ...hitB,
        root: [0, 0.46, -0.16],
        ch: [0.38, 0.15, 0.06],
        hd: [0.4, 0.1],
        fl: [0.15, 0.07, 0.16],
        fr: [-0.14, 0.07, 0.04],
        w: [-0.3, 0.7, 0.35],
        d: [0.5, 0.1, 0.8],
        hl: [0.12, 0.8, 0.24],
        hr: [-0.12, 0.78, 0.22],
      },
    ],
    [0.78, dead({ root: [0, 0.15, -0.26], rot: [-1.35, 0.15, 0.05], hl: [0.5, 0.08, -0.6], hr: [-0.1, 0.3, -0.3] })],
    [1, dead({ root: [0, 0.13, -0.28], rot: [-1.55, 0.2, 0], hl: [0.58, 0.05, -0.7], hr: [-0.12, 0.27, -0.32] })],
  ]),
  dieFront: track([
    [0, RECOVER],
    [0.3, { ...KNEEL(RECOVER), ch: [0.5, 0, 0], hd: [0.4, 0], hr: [0.02, 0.9, 0.2] }],
    [
      0.75,
      dead({
        root: [0, 0.16, 0.35],
        rot: [1.45, -0.3, 0],
        hl: [0.35, 0.06, 1.1],
        hr: [-0.3, 0.06, 0.8],
        w: [0.4, 0.05, 0.9],
      }),
    ],
    [
      1,
      dead({
        root: [0, 0.13, 0.35],
        rot: [1.52, -0.3, 0],
        hl: [0.35, 0.05, 1.1],
        hr: [-0.3, 0.05, 0.8],
        w: [0.4, 0.05, 0.9],
      }),
    ],
  ]),
  dieSide: track([
    [0, PRESENT],
    [0.22, { ...hitB, ch: [0.2, 0.8, 0.3], rot: [0, 0.5, 0] }],
    [
      0.75,
      dead({
        root: [0.4, 0.2, 0],
        rot: [0, 0.5, -1.4],
        hl: [0.9, 0.06, 0.4],
        hr: [1.1, 0.1, 0.1],
        w: [-0.3, 0.05, 0.6],
        fl: [0.12, 0.3, 0.18],
        fr: [-0.1, 0.16, -0.1],
      }),
    ],
    [
      1,
      dead({
        root: [0.4, 0.17, 0],
        rot: [0, 0.5, -1.5],
        hl: [0.9, 0.05, 0.4],
        hr: [1.1, 0.06, 0.1],
        w: [-0.3, 0.05, 0.6],
        fl: [0.12, 0.3, 0.18],
        fr: [-0.1, 0.16, -0.1],
      }),
    ],
  ]),
  cheer: t =>
    flat({
      ...REST,
      w: [-0.25, 1.75 + 0.1 * sin(t * 2 * PI), 0.1],
      d: [0.15, 1, 0],
      hr: 0,
      hl: [0.3, 0.9, 0.1],
      hd: [-0.3, 0],
    }),
  pikeStand: breathe(PIKE),
  pikeWalk: gait(PIKE, 0.36, 0.1, 0.02, 0.02),
  pikeLevel: track([
    [0, PIKE],
    [1, PLEVEL],
  ]),
  pikeBrace: track([
    [0, PIKE],
    [1, PBRACE],
  ]),
  pikeRun: gait(PLEVEL, 0.45, 0.15, 0.08, 0.04),
  pikeThrust: track([
    [0, PLEVEL],
    [0.25, { ...PLEVEL, w: [-0.14, 1.38, -0.35], ch: [-0.02, -1, 0] }],
    [0.45, { ...PLEVEL, w: [-0.08, 1.35, 0.4], ch: [0.22, -0.3, 0], hd: [0, 0.25] }],
    [1, PLEVEL],
  ]),
};
Object.assign(FOOT_POSES, gunnerPoses({ track, gait, flat, REST }));
