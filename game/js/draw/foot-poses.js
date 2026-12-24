// The movements of men on foot, by the names in js/content/clips.js. Written by hand from the sources named beside them.
// Loading and the bayonet are in load-poses.js, with the moments of their sounds. js/sound/fight.js times its sounds by the steps of
// thrust, club and pikeThrust: change both together.
import { sin, cos, PI } from '../core/maths.js';
import { afootPoses } from '../afoot/clips.js';
import { carePoses } from '../alive/care-clips.js';
import { alivePoses } from '../alive/clips.js';
import { gunnerPoses } from '../cannon/clips.js';
import { grenadierPoses } from '../grenadiers/clips.js';
import { impactFootPoses } from '../impact/clips.js';
import { lyingPoses } from '../minds/lying-poses.js';
import { peoplePoses } from '../regiment/clips.js';
import { CHARGE, LOADING, PAN, PORT } from './load-poses.js';
import { steelPoses } from '../steel/clips.js';
import { pikePoses } from './pike-poses.js';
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
  cord: [0, 1], // the match is in the serpentine
  lock: [1, 1, 1, 0], // the pan of a matchlock is opened at the last moment; the steel of a flintlock keeps his shut
};
const FELL = [0, 1, 0, 1], // the coal is in the powder, the flint has struck the steel
  SPENT = [1, 1, 0, 1]; // he lets go of the trigger, and the serpentine rises
const RECOVER = { cord: [0, 1], ch: [0, -0.12, 0], w: [-0.06, 1.2, 0.24], d: [0.1, 0.97, 0.2], hl: 0.12, hr: -0.1 };
const WAIT = { ...PORT, hr: PAN, hd: [0.05, 0], cord: [0, 1], lock: [1, 0, 1, 0] }, // "apprestez-vous" (fig. 57)
  BLOW = { ...WAIT, w: [-0.07, 1.42, 0.25], hr: -0.1 },
  HIGH = { ch: [0.02, -0.35, 0], hd: [0.02, 0.3], w: [-0.1, 1.42, 0.3], d: [0.12, 0.8, 0.6], hl: 0.2, hr: -0.08, elb: 0.4, cord: [0, 1], lock: [1, 0, 1, 0] }; // prettier-ignore
const KNEEL = p => ({
  ...p,
  root: [0, 0.52, -0.02],
  fl: [0.13, 0.07, 0.32],
  fr: [-0.12, 0.1, -0.42],
  w: [p.w[0], p.w[1] - 0.4, p.w[2]],
});
const STOOP = p => ({
  ...p,
  root: [0, 0.8, 0],
  fl: [0.15, 0.07, 0.26],
  fr: [-0.15, 0.07, -0.26],
  w: [p.w[0], p.w[1] - 0.12, p.w[2]],
});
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
  if (swing && typeof b.hr !== 'number') q.hr = [-0.25, 0.86, 0.05 + swing * cos(t * 2 * PI)];
  if (swing && base.empty) q.hl = [0.25, 0.9, 0.08 - swing * cos(t * 2 * PI)];
  return flat(q);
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
// his hat comes off as he goes down, and lies where it rolled: x to his left, z ahead
const off = (x, z, y = 0.06, turn = [2.9, 0, 0.15]) => ({ hatOff: 1, hatAt: [x, y, z], hatTurn: turn });
const hitB = {
  ch: [-0.25, 0.3, 0],
  hd: [-0.4, 0],
  w: [-0.2, 1.25, 0.35],
  d: [0.4, 0.4, 0.8],
  hl: 0.2,
  hr: [-0.4, 1.4, 0.1],
  root: [0, 0.9, -0.1],
};
// Those who hold a staff, a pike or a tool instead of a musket: the thumb lies as comes easiest.
const STAFF = {
  flat: p => flat({ ...p, staff: 1 }),
  track: keys => track(keys.map(([t, p]) => [t, { ...p, staff: 1 }])),
  gait: (p, ...how) => gait({ ...p, staff: 1 }, ...how),
  breathe: (p, a) => breathe({ ...p, staff: 1 }, a),
};
export const FOOT_POSES = {
  ...impactFootPoses({ track }),
  stand: breathe({}),
  ready: breathe(WAIT),
  // waiting with a loaded matchlock: he looks about, blows on his coal so that it stays alight (fig. 28), looks again
  await: track([
    [0, WAIT],
    [0.12, { ...WAIT, hd: [0.02, 0.4] }],
    [0.26, { ...WAIT, hd: [0.02, 0.35], root: [0.03, 0.925, 0] }],
    [0.34, WAIT],
    [0.42, BLOW],
    [0.5, { ...BLOW, hd: [0.18, 0] }],
    [0.56, { ...BLOW, hd: [0.1, 0] }],
    [0.64, WAIT],
    [0.76, { ...WAIT, hd: [0.02, -0.35], root: [-0.03, 0.925, 0] }],
    [0.9, { ...WAIT, hd: [0.25, -0.05] }],
    [1, WAIT],
  ]),
  walk: gait({}, 0.36, 0.1, 0.03, 0.025, 0.16),
  run: gait(PORT, 0.5, 0.2, 0.16, 0.05),
  // in two times: the piece raised high, the pan before his mouth; then to the shoulder, elbows up (fig. 29)
  present: track([
    [0, WAIT],
    [0.4, HIGH],
    [0.55, HIGH],
    [1, PRESENT],
  ]),
  stoopPresent: track([
    [0, WAIT],
    [0.4, HIGH],
    [0.55, HIGH],
    [1, STOOP(PRESENT)],
  ]),
  kneel: track([
    [0, WAIT],
    [1, { ...KNEEL(RECOVER), root: [0, 0.5, 0] }],
  ]),
  kneelPresent: track([
    [0, KNEEL(RECOVER)],
    [1, KNEEL(PRESENT)],
  ]),
  fire: track([
    [0, PRESENT],
    [0.02, { ...PRESENT, lock: FELL }],
    [0.06, { ...PRESENT, w: [-0.1, 1.45, 0.33], lock: FELL, d: [0.02, 0.09, 1], ch: [-0.05, -0.75, 0] }],
    [0.2, { ...PRESENT, lock: FELL }],
    [0.4, { ...PRESENT, lock: SPENT }],
    [1, { ...PRESENT, w: [-0.1, 1.36, 0.4], d: [0.02, 0.03, 1], lock: SPENT }],
  ]),
  stoopFire: track([
    [0, STOOP(PRESENT)],
    [0.02, { ...STOOP(PRESENT), lock: FELL }],
    [0.06, STOOP({ ...PRESENT, w: [-0.1, 1.45, 0.33], lock: FELL, d: [0.02, 0.09, 1], ch: [-0.05, -0.75, 0] })],
    [0.2, { ...STOOP(PRESENT), lock: FELL }],
    [0.4, { ...STOOP(PRESENT), lock: SPENT }],
    [1, { ...STOOP(PRESENT), lock: SPENT }],
  ]),
  kneelFire: track([
    [0, KNEEL(PRESENT)],
    [0.02, { ...KNEEL(PRESENT), lock: FELL }],
    [0.06, { ...KNEEL(PRESENT), w: [-0.1, 1.05, 0.33], lock: FELL, d: [0.02, 0.09, 1] }],
    [0.2, { ...KNEEL(PRESENT), lock: FELL }],
    [0.4, { ...KNEEL(PRESENT), lock: SPENT }],
    [1, { ...KNEEL(PRESENT), lock: SPENT }],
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
        w: [-0.22, 0.47, 0.42], // the butt strikes the ground, and the piece falls over
        d: [-0.15, 0.95, 0.3],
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
        w: [-0.42, 0.24, 0.6],
        d: [-0.35, 0.4, 0.85],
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
        ...off(0.5, -1.0, 0.4, [1.2, 0.8, 0]),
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
        ...off(0.72, -1.25),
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
        ...off(0.72, -1.25), // where dieBack left it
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
  ...Object.fromEntries(Object.entries(LOADING).map(([name, { keys }]) => [name, track(keys)])),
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
  // his musket trailed in the right hand
  flee: t => {
    const z = 0.02 + 0.24 * cos(t * 2 * PI);
    return gait({ empty: 1, w: [-0.27, 0.9, z], d: [0.05, 0.22, 1], hr: 0.05 }, 0.52, 0.24, 0.2, 0.05, 0.3)(t);
  },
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
    [
      0.78,
      dead({
        ...off(0.12, -1.2, 0.22, [1.6, 0.4, 0]),
        root: [0, 0.15, -0.26],
        rot: [-1.35, 0.15, 0.05],
        hl: [0.5, 0.08, -0.6],
        hr: [-0.1, 0.3, -0.3],
      }),
    ],
    [
      1,
      dead({
        ...off(0.3, -1.42),
        root: [0, 0.13, -0.28],
        rot: [-1.55, 0.2, 0],
        hl: [0.58, 0.05, -0.7],
        hr: [-0.12, 0.27, -0.32],
      }),
    ],
  ]),
  dieFront: track([
    [0, RECOVER],
    [0.3, { ...KNEEL(RECOVER), ch: [0.5, 0, 0], hd: [0.4, 0], hr: [0.02, 0.9, 0.2] }],
    [
      0.75,
      dead({
        ...off(-0.2, 1.25, 0.3, [2, 0, 0]),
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
        ...off(-0.34, 1.6),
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
};
Object.assign(
  FOOT_POSES,
  gunnerPoses({ ...STAFF, REST }),
  peoplePoses({ gait, flat, REST }),
  pikePoses({ ...STAFF, REST }),
  alivePoses({ track, gait, flat, REST }),
  carePoses({ track, gait, flat, REST }),
  lyingPoses({ flat, REST, dead, off }),
  steelPoses({ track, breathe, flat, gait, CHARGE, PORT, REST }),
  afootPoses({ track, gait, flat, REST }),
  grenadierPoses({ track, REST }),
);
