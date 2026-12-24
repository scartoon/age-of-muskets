// The movements of men who fight hand to hand, on horseback and on foot. Names and lengths go to js/content/clips.js. LANDS says when a
// stroke arrives, so that the other man's ward, and the sound, can meet it. Where the postures come from is in README.md.
// On horseback everything is told for an enemy ahead and to the right, which is where a rider tries to have him.
import { cos, max, min, PI, sin } from '../core/maths.js';

export const STEEL_RIDES = [
  ['hOnGuard', 2.4, 1], ['hOnGuardWalk', 1.1, 1], ['hOnGuardTrot', 0.72, 1],
  ['hCut', 1.05, 0], ['hBackCut', 1, 0], ['hThrust', 1, 0], ['hCutLeft', 1.1, 0], ['hCutDown', 1.15, 0],
  ['hWardHead', 0.8, 0], ['hWardOut', 0.75, 0], ['hWardLow', 0.8, 0], ['hStruck', 1.3, 0], ['hFaceCut', 1.4, 0],
  ['hRearCut', 1.9, 0], ['hShoot', 2.2, 0],
]; // prettier-ignore
export const STEEL_CLIPS = [
  ['swordGuard', 1.6, 1], ['swordCut', 0.9, 0], ['swordThrust', 0.9, 0], ['swordWard', 0.7, 0], ['swordDraw', 1.1, 0],
  ['clubGuard', 1.6, 1], ['clubSide', 1.1, 0],
  ['thrustHigh', 1, 0], ['thrustUp', 1.1, 0], ['stabDown', 1.2, 0], ['buttStroke', 1, 0],
  ['beatLeft', 0.7, 0], ['beatRight', 0.7, 0], ['coverHead', 0.95, 0], ['giveBack', 0.8, 0], ['wrestle', 1.8, 1], ['fromSaddle', 1.35, 0],
  ['guardStep', 1, 1], ['swordStep', 1, 1], ['clubStep', 1, 1], ['armFight', 2.4, 1],
]; // prettier-ignore

/** Seconds from the beginning of a stroke until it arrives. */
export const LANDS = {
  hCut: 0.44, hBackCut: 0.42, hThrust: 0.42, hCutLeft: 0.47, hCutDown: 0.5, hRearCut: 0.95, hShoot: 1.2,
  swordCut: 0.38, swordThrust: 0.38, clubSide: 0.48, club: 0.58, thrust: 0.46, thrustHigh: 0.44, thrustUp: 0.48, stabDown: 0.55, buttStroke: 0.46,
}; // prettier-ignore
/** And until a ward is where the blow will be. */
export const WARDS = { hWardHead: 0.22, hWardOut: 0.2, hWardLow: 0.22, hStruck: 0.02, hFaceCut: 0.02, swordWard: 0.2, beatLeft: 0.2, beatRight: 0.2, coverHead: 0.25, giveBack: 0.18, stagger: 0.02, shoved: 0.02 }; // prettier-ignore

const ease = u => u * u * (3 - 2 * u),
  hump = (t, a, b, c) => (t < a ? 0 : t < b ? ease((t - a) / (b - a)) : t < c ? 1 - ease((t - b) / (c - b)) : 0);

/** [[moment, pose], ...] to a pose for any moment; numbers and lists of numbers are blended. A key marked 'hard' is reached with gathering speed, as a blow is. */
function keys(list) {
  const mix = (a, b, u) => (Array.isArray(a) ? a.map((v, i) => mix(v, b[i], u)) : a + (b - a) * u);
  return t => {
    let i = 0;
    while (i < list.length - 2 && t > list[i + 1][0]) i++;
    const [a, A] = list[i],
      [b, B, hard] = list[i + 1],
      x = min(1, max(0, (t - a) / (b - a))),
      u = hard ? x * x : ease(x);
    return Object.fromEntries(Object.keys({ ...A, ...B }).map(k => [k, mix(A[k] ?? B[k], B[k] ?? A[k], u)]));
  };
}

// ---------- on horseback ----------
// hr: the right hand from the seat, x to the left, y up, z ahead; sw: where the blade points.
// "the Terce Guard with a sloping point ... lean with your body a little forewards that so you may the better Defend your Horses head" (Hope)
const GUARD = {
    lean: 0.24,
    twist: -0.32,
    tilt: 0.02,
    hl: [0.07, 0.15, 0.4],
    hr: [-0.38, 0.44, 0.42],
    sw: [0.12, 0.5, 0.86],
  },
  HIGH = { ...GUARD, lean: 0.06, twist: 0.12, tilt: -0.04, hr: [-0.33, 0.97, -0.1], sw: [0.25, 0.45, -0.86] },
  ACROSS = { ...GUARD, lean: 0.1, twist: 0.42, hr: [0.12, 0.66, 0.26], sw: [0.7, 0.45, -0.55] },
  BACK = { ...GUARD, lean: 0.05, twist: -0.05, hr: [-0.44, 0.45, -0.24], sw: [0.05, 0.08, 1] };
const RIDER = {
  hCut: keys([
    [0, GUARD],
    [0.27, HIGH],
    [0.42, { ...GUARD, lean: 0.42, twist: -0.72, tilt: 0.16, hr: [-0.34, 0.5, 0.5], sw: [-0.1, 0.08, 1] }, 1],
    [0.55, { ...GUARD, lean: 0.46, twist: -0.7, tilt: 0.18, hr: [-0.16, 0.12, 0.42], sw: [0.4, -0.6, 0.7] }],
    [1, GUARD],
  ]),
  hBackCut: keys([
    [0, GUARD],
    [0.27, ACROSS],
    [0.42, { ...GUARD, lean: 0.34, twist: -0.62, tilt: 0.14, hr: [-0.4, 0.52, 0.48], sw: [-0.35, 0.16, 0.92] }, 1],
    [0.56, { ...GUARD, lean: 0.26, twist: -0.9, tilt: 0.1, hr: [-0.66, 0.5, 0.08], sw: [-0.9, 0.05, -0.2] }],
    [1, GUARD],
  ]),
  // "a plain Thrust beneath the sword"
  hThrust: keys([
    [0, GUARD],
    [0.26, BACK],
    [0.42, { ...GUARD, lean: 0.56, twist: -0.86, tilt: 0.12, hr: [-0.27, 0.42, 0.53], sw: [-0.04, 0.02, 1] }, 1],
    [0.54, { ...GUARD, lean: 0.54, twist: -0.84, tilt: 0.12, hr: [-0.27, 0.4, 0.53], sw: [-0.04, 0, 1] }],
    [1, GUARD],
  ]),
  // over the bridle hand, at one who has come up on the near side
  hCutLeft: keys([
    [0, GUARD],
    [0.28, { ...HIGH, twist: -0.1 }],
    [0.43, { ...GUARD, lean: 0.36, twist: 0.62, tilt: -0.2, hr: [0.12, 0.5, 0.42], sw: [0.55, 0.05, 0.83] }, 1],
    [0.57, { ...GUARD, lean: 0.4, twist: 0.7, tilt: -0.22, hr: [0.2, 0.2, 0.32], sw: [0.85, -0.45, 0.2] }],
    [1, GUARD],
  ]),
  // at a man on foot: he hangs far out of the saddle
  hCutDown: keys([
    [0, GUARD],
    [0.28, { ...HIGH, tilt: 0.05 }],
    [0.43, { ...GUARD, lean: 0.62, twist: -0.62, tilt: 0.42, hr: [-0.42, 0.16, 0.42], sw: [-0.12, -0.5, 0.86] }, 1],
    [0.58, { ...GUARD, lean: 0.62, twist: -0.8, tilt: 0.46, hr: [-0.52, 0.02, 0.02], sw: [-0.1, -0.75, -0.65] }],
    [0.75, { ...GUARD, lean: 0.3, twist: -0.5, tilt: 0.2, hr: [-0.55, 0.4, -0.1], sw: [-0.2, 0.7, -0.6] }],
    [1, GUARD],
  ]),
  // "either ... without and above the sword, by striking at your Head ... or ... below the sword at your wrest"
  hWardHead: keys([
    [0, GUARD],
    [0.26, { ...GUARD, lean: 0.02, twist: -0.4, tilt: -0.06, hr: [-0.34, 0.9, 0.3], sw: [0.86, -0.12, 0.5] }],
    [0.5, { ...GUARD, lean: -0.04, twist: -0.36, tilt: -0.1, hr: [-0.33, 0.86, 0.26], sw: [0.86, -0.2, 0.46] }],
    [1, GUARD],
  ]),
  hWardOut: keys([
    [0, GUARD],
    [0.26, { ...GUARD, lean: 0.1, twist: -0.55, tilt: -0.03, hr: [-0.56, 0.46, 0.34], sw: [-0.2, 0.93, 0.3] }],
    [0.5, { ...GUARD, lean: 0.08, twist: -0.5, tilt: -0.05, hr: [-0.58, 0.44, 0.28], sw: [-0.26, 0.93, 0.24] }],
    [1, GUARD],
  ]),
  hWardLow: keys([
    [0, GUARD],
    [0.27, { ...GUARD, lean: 0.34, twist: -0.6, tilt: 0.12, hr: [-0.5, 0.4, 0.42], sw: [-0.12, -0.75, 0.65] }],
    [0.5, { ...GUARD, lean: 0.3, twist: -0.62, tilt: 0.1, hr: [-0.58, 0.36, 0.3], sw: [-0.3, -0.75, 0.55] }],
    [1, GUARD],
  ]),
  hStruck: keys([
    [0, GUARD],
    [
      0.13,
      {
        ...GUARD,
        lean: -0.24,
        twist: 0.4,
        tilt: -0.34,
        hl: [0.1, 0.24, 0.34],
        hr: [-0.42, 0.2, 0.2],
        sw: [-0.2, -0.45, 0.85],
      },
      1,
    ],
    [0.42, { ...GUARD, lean: 0.36, twist: 0.2, tilt: -0.2, hr: [-0.36, 0.06, 0.24], sw: [-0.1, -0.75, 0.65] }],
    [0.7, { ...GUARD, lean: 0.34, twist: 0, tilt: -0.06, hr: [-0.36, 0.2, 0.34], sw: [0, -0.1, 1] }],
    [1, GUARD],
  ]),
  hFaceCut: keys([
    [0, GUARD],
    [
      0.2,
      {
        ...GUARD,
        lean: 0.36,
        tilt: 0.1,
        twist: -0.1,
        hl: [0.09, 0.3, 0.24],
        hr: [-0.42, 0.3, 0.28],
        sw: [-0.2, 0.3, 0.93],
      },
    ],
    [0.6, { ...GUARD, lean: 0.02, hl: [0.08, 0.26, 0.22] }],
    [1, GUARD],
  ]),
  hRearCut: keys([
    [0, GUARD],
    [0.36, { ...HIGH, lean: 0.5 }],
    [0.5, { ...GUARD, lean: 0.66, twist: -0.6, tilt: 0.24, hr: [-0.38, 0.3, 0.5], sw: [-0.1, -0.3, 0.95] }, 1],
    [0.64, { ...GUARD, lean: 0.5, twist: -0.7, tilt: 0.26, hr: [-0.4, 0, 0.3], sw: [-0.1, -0.9, 0.4] }],
    [1, GUARD],
  ]),
  // the sword hangs from his wrist by its knot meanwhile; the pistol comes from the holster before his right knee
  hShoot: keys([
    [0, GUARD],
    [0.2, { ...GUARD, lean: 0.34, twist: -0.1, hr: [-0.27, 0.05, 0.36], sw: [-0.1, -1, 0.1] }],
    [0.36, { ...GUARD, lean: 0.02, twist: -0.3, hr: [-0.36, 0.72, 0.28], sw: [-0.05, -1, 0.06] }],
    [0.5, { ...GUARD, lean: 0.2, twist: -0.78, hr: [-0.2, 0.46, 0.55], sw: [0, -1, 0.05] }],
    [0.55, { ...GUARD, lean: 0.2, twist: -0.78, hr: [-0.2, 0.46, 0.55], sw: [0, -1, 0.05] }],
    [0.59, { ...GUARD, lean: 0.1, twist: -0.74, hr: [-0.22, 0.66, 0.48], sw: [0, -1, -0.15] }, 1],
    [0.75, { ...GUARD, lean: 0.24, twist: -0.4, hr: [-0.4, 0.2, 0.3], sw: [-0.05, -1, 0.1] }],
    [1, GUARD],
  ]),
};
const LEGS = (t, off, A, lift) =>
    off.map(o => {
      const a = (t + o) * 2 * PI;
      return [A * sin(a), max(0, cos(a)) * lift + 0.04];
    }),
  WALK = [0, 0.5, 0.75, 0.25],
  // a horse in a fight never stands like one in the ranks: he treads, tosses his head and gathers himself for each blow
  TREADS = (t, k = 1) => ({
    y: 1.19 + 0.014 * sin(t * 4 * PI),
    pitch: -0.03 * k + 0.02 * sin(t * 2 * PI),
    roll: 0.018 * sin(t * 2 * PI + 1),
    neck: 0.36 + 0.14 * sin(t * 2 * PI) + 0.05 * sin(t * 6 * PI),
    head: 0.92 + 0.12 * sin(t * 2 * PI + 0.9),
    tail: 0.35 + 0.28 * sin(t * 4 * PI),
    legs: LEGS(t, WALK, 0.13, 0.5 * k),
  }),
  // for a blow he surges forward from his quarters
  SURGE = (t, at) => {
    const g = hump(t, 0, at * 0.6, at),
      s = hump(t, at * 0.5, at, 1);
    return {
      y: 1.19 - 0.05 * g + 0.02 * s,
      pitch: -0.13 * g + 0.05 * s,
      neck: 0.42 - 0.16 * g + 0.22 * s,
      head: 0.9 + 0.1 * g - 0.1 * s,
      tail: 0.3 + 0.4 * g,
      legs: [
        [-0.35 * g - 0.12 * s, 0.75 * g],
        [0.18 * g - 0.2 * s, 0.1 + 0.3 * s],
        [-0.22 * g + 0.25 * s, 0.35 * g + 0.05],
        [-0.12 * g + 0.32 * s, 0.25 * g + 0.05],
      ],
    };
  };

export function steelRides(POSES) {
  const on = (name, horse) => t => ({ ...horse(t), ...RIDER[name](t) }),
    guard = horse => t => {
      const h = horse(t),
        s = sin(t * 2 * PI);
      return {
        ...h,
        ...GUARD,
        lean: GUARD.lean + 0.03 * s,
        twist: GUARD.twist + 0.07 * sin(t * 2 * PI + 1),
        hr: [GUARD.hr[0] + 0.03 * s, GUARD.hr[1] + 0.045 * sin(t * 4 * PI), GUARD.hr[2]],
        sw: [GUARD.sw[0] + 0.12 * sin(t * 4 * PI + 1), GUARD.sw[1] + 0.12 * s, GUARD.sw[2]],
      };
    };
  return {
    hOnGuard: guard(TREADS),
    hOnGuardWalk: guard(t => ({ ...POSES.hWalk(t), neck: 0.45 + 0.09 * sin(t * 4 * PI), head: 0.9, tail: 0.35 })),
    hOnGuardTrot: guard(POSES.hTrot),
    hCut: on('hCut', t => SURGE(t, 0.42)),
    hBackCut: on('hBackCut', t => SURGE(t, 0.42)),
    hThrust: on('hThrust', t => SURGE(t, 0.42)),
    hCutLeft: on('hCutLeft', t => SURGE(t, 0.43)),
    hCutDown: on('hCutDown', t => SURGE(t, 0.43)),
    hWardHead: on('hWardHead', t => TREADS(t * 0.5)),
    hWardOut: on('hWardOut', t => TREADS(t * 0.5)),
    hWardLow: on('hWardLow', t => TREADS(t * 0.5)),
    hStruck: on('hStruck', t => ({ ...TREADS(t), roll: 0.09 * hump(t, 0, 0.15, 0.6) })),
    // "when once a horse getteth a smart blow in the face, it maketh him afterwards insteed of advancing, to retire" (Hope)
    hFaceCut: on('hFaceCut', t => {
      const s = hump(t, 0, 0.16, 0.75),
        b = min(1, t / 0.2) * (1 - ease(max(0, (t - 0.75) / 0.25)));
      return {
        y: 1.2 - 0.08 * s,
        pitch: -0.2 * s,
        roll: 0.07 * s,
        neck: 0.42 - 0.5 * s + 0.12 * sin(t * 5 * PI) * b,
        head: 0.9 + 0.36 * s,
        tail: 0.2 + 0.6 * s,
        legs: LEGS(-t * 1.5, WALK, 0.26 * b, 0.6 * b).map(([a, k], i) => [
          a - (i < 2 ? 0.34 : 0.3) * s,
          k + (i > 1 ? 0.3 * s : 0),
        ]),
      };
    }),
    hRearCut: on('hRearCut', t => {
      const u = sin(ease(min(1, t / 0.86)) * PI),
        p = sin(t * 9 * PI) * 0.25 * u;
      return {
        y: 1.2 + 0.27 * u,
        pitch: -0.6 * u,
        neck: 0.3 + 0.2 * u,
        head: 0.95,
        tail: 0.4 * u + 0.2,
        legs: [
          [-0.8 * u + p, 1.45 * u - p],
          [-0.62 * u - p, 1.25 * u + p],
          [0.58 * u, 0.12],
          [0.62 * u, 0.1],
        ],
      };
    }),
    hShoot: on('hShoot', t => TREADS(t, 0.8 + hump(t, 0.55, 0.62, 0.9))),
  };
}

// ---------- on foot ----------
export function steelPoses({ track, breathe, flat, gait, CHARGE, PORT, REST }) {
  const BLADE = {
      root: [0, 0.86, 0],
      rot: [0, -0.35, 0],
      ch: [0.12, 0.25, 0],
      hd: [0, 0.12],
      fl: [0.17, 0.07, -0.24],
      fr: [-0.13, 0.07, 0.3],
      hl: [0.36, 1.12, 0.06],
      hr: [-0.24, 1.14, 0.42],
      tip: [0.12, 0.42, 0.9],
      or: 0,
      empty: 1,
    }, // sword foot forward, the left arm held clear
    CLUB = { ...PORT, root: [0, 0.88, 0], ch: [0, -0.45, 0], hd: [0.02, 0.42], w: [-0.22, 1.6, 0], d: [0.14, -0.74, 0.64], hl: 0.72, hr: 0.42, fl: [0.14, 0.07, 0.26], fr: [-0.15, 0.07, -0.24] }, // prettier-ignore
    HATLESS = { hatOff: 1, hatAt: [1.9, 0.06, -1.7], hatTurn: [2.9, 0, 0.15] },
    LUNGE = { fl: [0.13, 0.07, 0.62], root: [0, 0.78, 0.2] };
  return {
    guardStep: gait({ ...CHARGE }, 0.2, 0.07, 0.03, 0.012),
    swordStep: gait({ ...REST, ...BLADE, rot: [0, 0, 0] }, 0.2, 0.07, 0.03, 0.012),
    clubStep: gait({ ...CLUB }, 0.2, 0.07, 0.03, 0.012),
    swordGuard: breathe(BLADE, 0.02),
    swordDraw: track([
      [
        0,
        {
          ...BLADE,
          rot: [0, 0, 0],
          ch: [0.1, 0.3, 0],
          hr: [0.2, 0.98, 0.16],
          tip: [-0.1, -0.85, -0.5],
          fr: [-0.12, 0.07, 0.05],
        },
      ],
      [0.5, { ...BLADE, rot: [0, -0.1, 0], ch: [0.05, 0, 0], hr: [-0.15, 1.35, 0.4], tip: [0.55, 0.1, -0.6] }],
      [1, BLADE],
    ]),
    swordCut: track([
      [0, BLADE],
      [0.26, { ...BLADE, ch: [-0.06, -0.35, 0], hr: [-0.36, 1.72, -0.06], tip: [0.2, 0.55, -0.8] }],
      [
        0.42,
        {
          ...BLADE,
          root: [0, 0.8, 0.16],
          fr: [-0.13, 0.07, 0.62],
          ch: [0.32, 0.5, 0],
          hr: [-0.1, 1.28, 0.62],
          tip: [0.02, 0.15, 1],
        },
      ],
      [
        0.56,
        {
          ...BLADE,
          root: [0, 0.8, 0.14],
          fr: [-0.13, 0.07, 0.62],
          ch: [0.36, 0.62, 0],
          hr: [0.12, 0.98, 0.48],
          tip: [0.6, -0.5, 0.6],
        },
      ],
      [1, BLADE],
    ]),
    swordThrust: track([
      [0, BLADE],
      [0.24, { ...BLADE, ch: [0.02, -0.25, 0], hr: [-0.34, 1.16, 0.06], tip: [0.08, 0.05, 1] }],
      [
        0.42,
        {
          ...BLADE,
          root: [0, 0.74, 0.24],
          fr: [-0.13, 0.07, 0.8],
          ch: [0.24, 0.55, 0],
          hl: [0.45, 1.1, -0.3],
          hr: [-0.1, 1.24, 0.82],
          tip: [0, 0.03, 1],
        },
      ],
      [
        0.56,
        {
          ...BLADE,
          root: [0, 0.75, 0.22],
          fr: [-0.13, 0.07, 0.8],
          ch: [0.24, 0.5, 0],
          hl: [0.45, 1.1, -0.3],
          hr: [-0.1, 1.22, 0.78],
          tip: [0, 0, 1],
        },
      ],
      [1, BLADE],
    ]),
    swordWard: track([
      [0, BLADE],
      [
        0.28,
        { ...BLADE, root: [0, 0.84, -0.06], ch: [-0.08, 0.1, 0], hr: [-0.22, 1.55, 0.36], tip: [0.86, 0.1, 0.45] },
      ],
      [0.5, { ...BLADE, root: [0, 0.84, -0.08], ch: [-0.1, 0.05, 0], hr: [-0.24, 1.5, 0.32], tip: [0.86, 0, 0.45] }],
      [1, BLADE],
    ]),
    clubGuard: breathe(CLUB, 0.02),
    // the butt comes round from the right, at the head
    clubSide: track([
      [0, CLUB],
      [0.24, { ...CLUB, ch: [-0.05, -0.85, 0], w: [-0.5, 1.48, -0.08], d: [0.55, -0.42, 0.6] }],
      [
        0.44,
        {
          ...CLUB,
          ...LUNGE,
          root: [0, 0.83, 0.12],
          ch: [0.16, 0.35, 0],
          hd: [0, -0.1],
          w: [-0.12, 1.42, 0.86],
          d: [0.32, -0.12, -0.92],
        },
      ],
      [
        0.62,
        {
          ...CLUB,
          ...LUNGE,
          root: [0, 0.83, 0.12],
          ch: [0.22, 0.85, 0],
          hd: [0, -0.4],
          w: [0.6, 1.22, 0.62],
          d: [-0.55, 0.05, -0.6],
        },
      ],
      [1, CLUB],
    ]),
    thrustHigh: track([
      [0, CHARGE],
      [0.24, { ...CHARGE, w: [-0.2, 1.3, -0.06], d: [0.1, 0.02, 1], ch: [0, -0.8, 0] }],
      [
        0.42,
        { ...CHARGE, ...LUNGE, w: [-0.06, 1.38, 0.56], d: [0.02, 0.1, 1], ch: [0.18, -0.15, 0], hd: [-0.05, 0.1] },
      ],
      [0.58, { ...CHARGE, ...LUNGE, w: [-0.06, 1.34, 0.5], d: [0.02, 0.08, 1], ch: [0.18, -0.2, 0] }],
      [1, CHARGE],
    ]),
    // an officer with his esponton, a sergeant with his halberd
    armFight: t => {
      const u = hump(t, 0.9, 1.25, 1.75),
        back = hump(t, 0.55, 0.9, 1.15),
        sway = 0.02 * Math.sin((t / 2.4) * 4 * Math.PI);
      return flat({
        ...CHARGE,
        root: [0, 0.86 - 0.05 * u + sway * 0.4, 0.1 * u - 0.05 * back],
        fl: [0.13, 0.07, 0.24 + 0.22 * u],
        w: [-0.12 + 0.05 * u, 1.12 + 0.12 * u + sway, 0.3 + 0.36 * u - 0.2 * back],
        d: [0.06 - 0.03 * u, 0.12, 1],
        hr: -0.42,
        hl: 0.1,
        ch: [0.05 + 0.12 * u, -0.75 + 0.55 * u - 0.15 * back, 0],
        hd: [-0.03, 0.6 - 0.45 * u],
      });
    },
    thrustUp: track([
      [0, CHARGE],
      [
        0.24,
        {
          ...CHARGE,
          root: [0, 0.8, -0.04],
          w: [-0.2, 1.02, 0],
          d: [0.04, 0.55, 0.85],
          ch: [0.05, -0.75, 0],
          hd: [-0.3, 0.5],
        },
      ],
      [
        0.42,
        {
          ...CHARGE,
          root: [0, 0.9, 0.16],
          fl: [0.13, 0.07, 0.46],
          w: [-0.06, 1.48, 0.44],
          d: [0, 0.68, 0.74],
          ch: [-0.08, -0.25, 0],
          hd: [-0.45, 0.1],
        },
      ],
      [
        0.58,
        {
          ...CHARGE,
          root: [0, 0.9, 0.14],
          fl: [0.13, 0.07, 0.46],
          w: [-0.06, 1.42, 0.4],
          d: [0, 0.68, 0.74],
          ch: [-0.06, -0.3, 0],
          hd: [-0.45, 0.1],
        },
      ],
      [1, CHARGE],
    ]),
    stabDown: track([
      [0, CHARGE],
      [0.3, { ...CHARGE, root: [0, 0.9, 0], w: [-0.12, 1.5, 0.2], d: [0.05, -0.55, 0.85], hd: [0.35, 0.3] }],
      [
        0.46,
        {
          ...CHARGE,
          root: [0, 0.76, 0.14],
          fl: [0.13, 0.07, 0.45],
          w: [-0.06, 1.06, 0.55],
          d: [0.02, -0.74, 0.68],
          ch: [0.42, -0.2, 0],
          hd: [0.3, 0.1],
        },
      ],
      [
        0.68,
        {
          ...CHARGE,
          root: [0, 0.77, 0.12],
          fl: [0.13, 0.07, 0.45],
          w: [-0.06, 1.08, 0.53],
          d: [0.02, -0.74, 0.68],
          ch: [0.42, -0.2, 0],
          hd: [0.3, 0.1],
        },
      ],
      [1, CHARGE],
    ]),
    // too close for the point: the butt swings up under the jaw
    buttStroke: track([
      [0, CHARGE],
      [0.25, { ...CHARGE, w: [-0.3, 0.98, 0.02], d: [0.2, 0.75, 0.62], ch: [0.1, -0.7, 0] }],
      [
        0.46,
        {
          ...CHARGE,
          root: [0, 0.84, 0.16],
          fl: [0.14, 0.07, 0.36],
          fr: [-0.14, 0.07, 0.22],
          w: [-0.06, 1.42, 0.5],
          d: [0.18, 0.72, -0.66],
          ch: [0.1, 0.5, 0],
          hd: [0, -0.2],
        },
      ],
      [
        0.6,
        {
          ...CHARGE,
          root: [0, 0.85, 0.14],
          fl: [0.14, 0.07, 0.36],
          fr: [-0.14, 0.07, 0.22],
          w: [-0.02, 1.46, 0.46],
          d: [0.2, 0.6, -0.76],
          ch: [0.06, 0.6, 0],
          hd: [0, -0.3],
        },
      ],
      [1, CHARGE],
    ]),
    beatLeft: track([
      [0, CHARGE],
      [
        0.28,
        {
          ...CHARGE,
          root: [0, 0.85, -0.06],
          w: [-0.1, 1.16, 0.22],
          d: [0.62, 0.36, 0.7],
          ch: [0.04, -0.15, 0],
          hd: [0, 0.2],
        },
      ],
      [
        0.5,
        {
          ...CHARGE,
          root: [0, 0.85, -0.06],
          w: [-0.08, 1.16, 0.2],
          d: [0.66, 0.32, 0.66],
          ch: [0.04, -0.1, 0],
          hd: [0, 0.15],
        },
      ],
      [1, CHARGE],
    ]),
    beatRight: track([
      [0, CHARGE],
      [0.28, { ...CHARGE, root: [0, 0.85, -0.05], w: [-0.2, 1.12, 0.2], d: [-0.42, 0.42, 0.8], ch: [0.04, -0.7, 0] }],
      [0.5, { ...CHARGE, root: [0, 0.85, -0.05], w: [-0.2, 1.12, 0.18], d: [-0.48, 0.38, 0.8], ch: [0.04, -0.75, 0] }],
      [1, CHARGE],
    ]),
    // the musket held up in both hands against a sword from above
    coverHead: track([
      [0, CHARGE],
      [
        0.26,
        {
          ...CHARGE,
          root: [0, 0.78, -0.04],
          w: [-0.2, 1.76, 0.24],
          d: [1, 0.16, 0.08],
          hl: 0.5,
          hr: -0.06,
          ch: [-0.06, -0.1, 0],
          hd: [-0.3, 0.1],
          fl: [0.16, 0.07, 0.24],
        },
      ],
      [
        0.58,
        {
          ...CHARGE,
          root: [0, 0.72, -0.05],
          w: [-0.2, 1.67, 0.23],
          d: [1, 0.1, 0.08],
          hl: 0.5,
          hr: -0.06,
          ch: [0.02, -0.1, 0],
          hd: [-0.2, 0.1],
          fl: [0.16, 0.07, 0.24],
        },
      ],
      [1, CHARGE],
    ]),
    giveBack: track([
      [0, CHARGE],
      [
        0.24,
        {
          ...CHARGE,
          root: [0.02, 0.84, -0.18],
          ch: [-0.16, -0.4, 0],
          hd: [-0.12, 0.3],
          w: [-0.18, 1.08, 0],
          d: [0.2, 0.4, 0.9],
          fr: [-0.15, 0.1, -0.5],
        },
      ],
      [0.6, { ...CHARGE, root: [0.02, 0.84, -0.12], ch: [0.05, -0.5, 0], fr: [-0.15, 0.07, -0.42] }],
      [1, CHARGE],
    ]),
    // breast to breast, musket against musket: they shove, and neither can use his weapon
    wrestle: t => {
      const s = sin(t * 2 * PI),
        q = sin(t * 4 * PI + 0.7);
      return flat({
        ...REST,
        ...PORT,
        root: [0.03 * s, 0.82 - 0.015 * q, 0.1 + 0.05 * s],
        rot: [0.16 + 0.05 * s, 0.1 * q, 0.05 * s],
        ch: [0.2 + 0.05 * q, 0.12 * s, 0],
        hd: [0.05, 0.12 * q],
        w: [-0.18, 1.12 + 0.03 * q, 0.42],
        d: [0.72, 0.66 + 0.1 * s, 0.12],
        hl: 0.42,
        hr: -0.06,
        fl: [0.16, 0.07, 0.3],
        fr: [-0.17, 0.07, -0.42],
      });
    },
    // out of the saddle, over the horse's near side, on to his shoulder. He starts where the rider sat
    fromSaddle: track([
      [
        0,
        {
          root: [0, 1.62, 0],
          rot: [0, 0, -0.2],
          ch: [-0.1, 0.3, -0.2],
          hd: [-0.3, 0.2],
          fl: [0.36, 0.95, 0.2],
          fr: [-0.36, 0.95, 0.2],
          hl: [0.4, 2.1, 0.3],
          hr: [-0.45, 1.95, 0.2],
          w: [-0.7, 0.05, 0.2],
          d: [0.3, 0, 0.95],
        },
      ],
      [
        0.24,
        {
          root: [0.4, 1.5, -0.1],
          rot: [-0.3, 0.2, -0.85],
          ch: [0.05, 0.2, -0.3],
          hd: [0.2, 0.2],
          lie: 1,
          fl: [0.2, 0.3, 0.3],
          fr: [-0.32, 0.35, 0.2],
          hl: [1, 1.5, 0.3],
          hr: [0.35, 2.05, 0.35],
          w: [-0.7, 0.05, 0.2],
          d: [0.3, 0, 0.95],
        },
      ],
      [
        0.5,
        {
          root: [0.95, 0.55, -0.35],
          rot: [-0.7, 0.3, -1.45],
          ch: [0.25, 0.1, -0.1],
          hd: [0.35, 0],
          lie: 1,
          fl: [0.2, 0.32, 0.3],
          fr: [-0.2, 0.2, 0.36],
          hl: [1.45, 0.25, -0.2],
          hr: [1.2, 0.85, 0.2],
          w: [-0.7, 0.05, 0.2],
          d: [0.3, 0, 0.95],
          ...HATLESS,
        },
      ],
      [
        0.64,
        {
          root: [1.05, 0.16, -0.42],
          rot: [-1.05, 0.35, -1.1],
          ch: [0.2, 0.1, 0],
          hd: [0.1, 0.2],
          lie: 1,
          fl: [0.18, 0.28, 0.2],
          fr: [-0.2, 0.3, 0.3],
          hl: [1.65, 0.08, -0.5],
          hr: [0.95, 0.35, -0.6],
          w: [-0.7, 0.05, 0.2],
          d: [0.3, 0, 0.95],
          ...HATLESS,
        },
      ],
      [
        1,
        {
          root: [1.12, 0.13, -0.5],
          rot: [-1.5, 0.45, -0.2],
          ch: [0, 0, 0],
          hd: [-0.1, 0.4],
          lie: 1,
          fl: [0.17, 0.12, 0.1],
          fr: [-0.16, 0.2, -0.05],
          hl: [1.7, 0.05, -0.9],
          hr: [0.6, 0.06, -0.95],
          w: [-0.7, 0.05, 0.2],
          d: [0.3, 0, 0.95],
          ...HATLESS,
        },
      ],
    ]),
  };
}
