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
  ['thrustHigh', 1.1, 0], ['thrustUp', 1.1, 0], ['stabDown', 1.2, 0], ['buttStroke', 1, 0],
  ['beatLeft', 0.7, 0], ['beatRight', 0.7, 0], ['coverHead', 0.95, 0], ['giveBack', 0.8, 0], ['wrestle', 1.8, 1], ['fromSaddle', 1.35, 0],
  ['guardStep', 1, 1], ['swordStep', 1, 1], ['clubStep', 1, 1], ['armFight', 2.4, 1],
]; // prettier-ignore
/** Added later, so at the end of the whole lists. */
export const MORE_STEEL_RIDES = [['hStruckHead', 1.6, 0], ['hBeatOff', 0.8, 0]]; // prettier-ignore
export const MORE_STEEL_CLIPS = [
  ['thrustLow', 1.1, 0], ['menace', 1.1, 0], ['beatOff', 0.8, 0], ['beatUp', 0.8, 0], ['swordOff', 0.7, 0], ['clubOff', 0.9, 0],
  ['hitBody', 1.5, 0], ['hitHead', 1.5, 0], ['hitArm', 1.3, 0], ['portStep', 1, 1],
]; // prettier-ignore

/** Seconds from the beginning of a stroke until it arrives. */
export const LANDS = {
  hCut: 0.44, hBackCut: 0.42, hThrust: 0.42, hCutLeft: 0.47, hCutDown: 0.5, hRearCut: 1.37, hShoot: 1.2,
  swordCut: 0.38, swordThrust: 0.38, clubSide: 0.48, club: 0.58, thrust: 0.46, thrustHigh: 0.46, thrustLow: 0.46, thrustUp: 0.48, stabDown: 0.55, buttStroke: 0.46,
}; // prettier-ignore
/** And until a ward is where the blow will be. */
export const WARDS = { hWardHead: 0.22, hWardOut: 0.2, hWardLow: 0.22, hStruck: 0.02, hStruckHead: 0.02, hFaceCut: 0.02, swordWard: 0.2, beatLeft: 0.2, beatRight: 0.2, coverHead: 0.25, giveBack: 0.18, stagger: 0.02, shoved: 0.02, hitBody: 0.02, hitHead: 0.02, hitArm: 0.02 }; // prettier-ignore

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
// hr: the right hand from the seat, x to the left, y up, z ahead; sw: where the blade points. Both are given as from a man who sits upright, and
// turned into those of his leaning body, so that hand and blade are where the other man is. He rides on the right hand, 1.2 to 1.8 metres off.
const inBody = ([x, y, z], { lean = 0, twist = 0, tilt = 0 }) => {
    [x, z] = [x * cos(twist) - z * sin(twist), x * sin(twist) + z * cos(twist)];
    [y, z] = [y * cos(lean) + z * sin(lean), z * cos(lean) - y * sin(lean)];
    return [x * cos(tilt) + y * sin(tilt), y * cos(tilt) - x * sin(tilt), z];
  },
  sits = o => ({ hl: [0.07, 0.15, 0.4], ...o, hr: inBody(o.hr, o), sw: inBody(o.sw, o) }),
  // "the Terce Guard with a sloping point ... lean with your body a little forewards that so you may the better Defend your Horses head" (Hope)
  GUARD = sits({ lean: 0.24, twist: -0.25, tilt: 0.04, hr: [-0.44, 0.5, 0.36], sw: [-0.12, 0.42, 0.9] }),
  HIGH = sits({ lean: 0.02, twist: -0.42, tilt: -0.06, hr: [-0.46, 0.98, -0.12], sw: [0.1, 0.62, -0.78] }),
  ACROSS = sits({ lean: 0.1, twist: 0.42, tilt: 0, hr: [0.06, 0.74, 0.3], sw: [0.66, 0.5, -0.56] }),
  BACK = sits({ lean: 0.08, twist: -0.5, tilt: 0.04, hr: [-0.46, 0.42, -0.16], sw: [-0.6, 0.02, 0.8] });
const RIDER = {
  // at the head: the arm throws the blade, the body leans after it
  hCut: keys([
    [0, GUARD],
    [0.27, HIGH],
    [0.42, sits({ lean: 0.34, twist: 0.12, tilt: 0.26, hr: [-0.63, 0.6, 0.46], sw: [-0.5, 0.08, 0.38] }), 1],
    [0.56, sits({ lean: 0.44, twist: 0.3, tilt: 0.2, hr: [-0.3, 0.16, 0.52], sw: [0.35, -0.7, 0.6] })],
    [1, GUARD],
  ]),
  // backhanded, from over the left shoulder
  hBackCut: keys([
    [0, GUARD],
    [0.27, ACROSS],
    [0.42, sits({ lean: 0.3, twist: -0.02, tilt: 0.24, hr: [-0.6, 0.54, 0.42], sw: [-0.5, 0.04, 0.4] }), 1],
    [0.56, sits({ lean: 0.2, twist: -0.6, tilt: 0.18, hr: [-0.68, 0.5, -0.04], sw: [-0.85, 0.05, -0.4] })],
    [1, GUARD],
  ]),
  // "a plain Thrust beneath the sword", the arm stretched
  hThrust: keys([
    [0, GUARD],
    [0.26, BACK],
    [0.42, sits({ lean: 0.4, twist: 0.2, tilt: 0.24, hr: [-0.66, 0.42, 0.5], sw: [-0.76, 0, 0.62] }), 1],
    [0.52, sits({ lean: 0.4, twist: 0.2, tilt: 0.24, hr: [-0.65, 0.42, 0.49], sw: [-0.76, 0, 0.62] })],
    [0.7, sits({ lean: 0.14, twist: -0.4, tilt: 0.04, hr: [-0.46, 0.46, 0.06], sw: [-0.4, 0.2, 0.9] })],
    [1, GUARD],
  ]),
  // over the bridle hand, at one who has come up on the near side
  hCutLeft: keys([
    [0, GUARD],
    [0.28, sits({ lean: 0.02, twist: 0, tilt: 0, hr: [-0.3, 1, -0.06], sw: [-0.1, 0.6, -0.8] })],
    [0.43, sits({ lean: 0.3, twist: 0.85, tilt: -0.16, hr: [0.34, 0.54, 0.42], sw: [0.62, 0.06, 0.44] }), 1],
    [0.57, sits({ lean: 0.36, twist: 1, tilt: -0.18, hr: [0.42, 0.24, 0.16], sw: [0.7, -0.5, -0.4] })],
    [1, GUARD],
  ]),
  // at a man on foot: he hangs far out of the saddle
  hCutDown: keys([
    [0, GUARD],
    [0.28, HIGH],
    [0.43, sits({ lean: 0.5, twist: 0.1, tilt: 0.5, hr: [-0.7, 0.3, 0.4], sw: [-0.36, -0.42, 0.42] }), 1],
    [0.58, sits({ lean: 0.5, twist: -0.3, tilt: 0.5, hr: [-0.76, 0.06, 0], sw: [-0.2, -0.7, -0.6] })],
    [0.76, sits({ lean: 0.24, twist: -0.4, tilt: 0.2, hr: [-0.62, 0.46, -0.1], sw: [-0.3, 0.7, -0.5] })],
    [1, GUARD],
  ]),
  // "either ... without and above the sword, by striking at your Head ... or ... below the sword at your wrest": the blade stands before the
  // place that is struck at, and the hand goes out to meet the blow
  hWardHead: keys([
    [0, GUARD],
    [0.26, sits({ lean: 0.04, twist: -0.3, tilt: -0.02, hr: [-0.5, 0.56, 0.36], sw: [0.2, 0.92, -0.1] })],
    [0.5, sits({ lean: -0.02, twist: -0.3, tilt: -0.07, hr: [-0.44, 0.54, 0.3], sw: [0.32, 0.9, -0.12] })],
    [1, GUARD],
  ]),
  hWardOut: keys([
    [0, GUARD],
    [0.26, sits({ lean: 0.1, twist: -0.35, tilt: 0.06, hr: [-0.58, 0.42, 0.36], sw: [-0.06, 0.96, 0.06] })],
    [0.5, sits({ lean: 0.06, twist: -0.35, tilt: 0, hr: [-0.52, 0.4, 0.3], sw: [0.06, 0.96, 0] })],
    [1, GUARD],
  ]),
  hWardLow: keys([
    [0, GUARD],
    [0.27, sits({ lean: 0.2, twist: -0.3, tilt: 0.08, hr: [-0.5, 0.62, 0.36], sw: [-0.2, -0.85, 0.3] })],
    [0.5, sits({ lean: 0.16, twist: -0.4, tilt: 0.06, hr: [-0.56, 0.58, 0.26], sw: [-0.42, -0.85, 0.1] })],
    [1, GUARD],
  ]),
  // struck in the body or on the arm, from the right
  hStruck: keys([
    [0, GUARD],
    [0.13, sits({ lean: -0.16, twist: 0.35, tilt: -0.34, hl: [0.1, 0.24, 0.34], hr: [-0.42, 0.24, 0.24], sw: [-0.3, -0.4, 0.8] }), 1],
    [0.42, sits({ lean: 0.4, twist: 0.2, tilt: -0.18, hr: [-0.4, 0.06, 0.3], sw: [-0.3, -0.72, 0.6] })],
    [0.7, sits({ lean: 0.34, twist: 0, tilt: -0.06, hr: [-0.42, 0.24, 0.34], sw: [-0.15, -0.1, 1] })],
    [1, GUARD],
  ]),
  // and on the head: it is thrown over, he sinks on his horse's neck
  hStruckHead: keys([
    [0, GUARD],
    [0.1, sits({ lean: 0.1, twist: 0.1, tilt: -0.3, hl: [0.1, 0.2, 0.36], hr: [-0.46, 0.3, 0.3], sw: [-0.3, -0.2, 0.9] }), 1],
    [0.36, sits({ lean: 0.72, twist: 0.15, tilt: -0.24, hl: [0.08, 0.3, 0.42], hr: [-0.42, 0, 0.44], sw: [-0.3, -0.85, 0.4] })],
    [0.66, sits({ lean: 0.6, twist: 0, tilt: -0.1, hl: [0.08, 0.28, 0.42], hr: [-0.42, 0.1, 0.42], sw: [-0.25, -0.6, 0.7] })],
    [1, GUARD],
  ]),
  // his own blade is thrown off to the outside
  hBeatOff: keys([
    [0, sits({ lean: 0.34, twist: 0.12, tilt: 0.26, hr: [-0.63, 0.58, 0.46], sw: [-0.5, 0.08, 0.38] })],
    [0.24, sits({ lean: 0.18, twist: -0.3, tilt: 0.14, hr: [-0.7, 0.72, 0.1], sw: [-0.85, 0.5, -0.1] })],
    [0.6, sits({ lean: 0.16, twist: -0.4, tilt: 0.04, hr: [-0.52, 0.56, 0.16], sw: [-0.3, 0.7, 0.6] })],
    [1, GUARD],
  ]),
  hFaceCut: keys([
    [0, GUARD],
    [0.2, sits({ lean: 0.36, tilt: 0.1, twist: -0.1, hl: [0.09, 0.3, 0.24], hr: [-0.46, 0.34, 0.34], sw: [-0.2, 0.3, 0.93] })],
    [0.6, { ...GUARD, hl: [0.08, 0.26, 0.22] }],
    [1, GUARD],
  ]),
  // the blow comes down with the horse
  hRearCut: keys([
    [0, GUARD],
    [0.4, sits({ lean: 0.5, twist: -0.3, tilt: 0, hr: [-0.46, 0.98, 0.1], sw: [0.1, 0.62, -0.78] })],
    [0.58, sits({ lean: 0.4, twist: -0.3, tilt: 0.1, hr: [-0.5, 0.96, 0.1], sw: [0, 0.7, -0.7] })],
    [0.72, sits({ lean: 0.5, twist: 0.1, tilt: 0.46, hr: [-0.68, 0.24, 0.44], sw: [-0.36, -0.46, 0.42] }), 1],
    [0.82, sits({ lean: 0.5, twist: -0.2, tilt: 0.4, hr: [-0.68, 0.04, 0.1], sw: [-0.2, -0.9, -0.2] })],
    [1, GUARD],
  ]),
  // the sword hangs from his wrist by its knot meanwhile; the pistol comes from the holster before his right knee
  hShoot: keys([
    [0, GUARD],
    [0.2, sits({ lean: 0.34, twist: -0.1, hr: [-0.33, 0.1, 0.42], sw: [-0.1, -1, 0.1] })],
    [0.36, sits({ lean: 0.02, twist: -0.3, hr: [-0.44, 0.76, 0.2], sw: [-0.05, -1, 0.06] })],
    [0.5, sits({ lean: 0.2, twist: -0.3, tilt: 0.1, hr: [-0.58, 0.52, 0.46], sw: [0, -1, 0.05] })],
    [0.55, sits({ lean: 0.2, twist: -0.3, tilt: 0.1, hr: [-0.58, 0.52, 0.46], sw: [0, -1, 0.05] })],
    [0.59, sits({ lean: 0.1, twist: -0.35, tilt: 0.06, hr: [-0.54, 0.72, 0.36], sw: [0, -1, -0.15] }), 1],
    [0.75, sits({ lean: 0.24, twist: -0.3, hr: [-0.46, 0.24, 0.3], sw: [-0.05, -1, 0.1] })],
    [1, GUARD],
  ]),
}; // prettier-ignore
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
    hBeatOff: on('hBeatOff', t => TREADS(t * 0.5)),
    hStruckHead: on('hStruckHead', t => ({ ...TREADS(t), roll: 0.06 * hump(t, 0, 0.12, 0.6) })),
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
// The musket with the bayonet in it is held as CHARGE says (js/draw/load-poses.js): level at the breast, the butt in the palm of the right hand.
const BUTT = 0.427, // metres from the lock to the end of the butt
  // the end of the butt at a place, the barrel pointing along d
  from = ([x, y, z], [a, b, c]) => {
    const l = Math.hypot(a, b, c);
    return { w: [x + (a / l) * BUTT, y + (b / l) * BUTT, z + (c / l) * BUTT], d: [a, b, c] };
  };
export function steelPoses({ track, breathe, flat, CHARGE, PORT, REST }) {
  // the point of the sword in line, the right foot in front, the body turned aside, the left arm held back out of the way
  const BLADE = {
      root: [0, 0.86, 0],
      rot: [0, 0.35, 0],
      ch: [0.06, 0.4, 0],
      hd: [0.02, -0.7],
      fl: [0.15, 0.07, -0.3],
      fr: [-0.08, 0.07, 0.3],
      hl: [0.36, 1.3, -0.34],
      hr: [-0.2, 1.2, 0.42],
      tip: [0.12, 0.2, 0.97],
      or: 0,
      empty: 1,
    },
    // both hands on the barrel, the butt above the right shoulder
    CLUB = {
      ...PORT,
      root: [0, 0.87, 0],
      rot: [0, -0.25, 0],
      ch: [0.02, -0.4, 0],
      hd: [0.02, 0.6],
      ...from([-0.33, 1.9, -0.26], [0.2, -0.72, 0.66]),
      hl: 1,
      hr: 0.75,
      gl: 0,
      gr: 0,
      fl: [0.11, 0.07, 0.28],
      fr: [-0.15, 0.07, -0.3],
    },
    HATLESS = { hatOff: 1, hatAt: [1.9, 0.06, -1.7], hatTurn: [2.9, 0, 0.15] },
    // the left foot has gone forward on to a bent knee, the right leg is stretched behind: the whole weight goes into the blow
    LUNGE = { fl: [0.1, 0.07, 0.66], fr: [-0.15, 0.09, -0.36], root: [0, 0.77, 0.24] },
    LIFTS = { fl: [0.1, 0.17, 0.5] },
    // He moves so that one foot is always before the other: the foot in front goes first, the other follows. 0.8 m to the round.
    shuffle = (base, front) => t => {
      const go = (at, off) => {
          const f = (t + off) % 1;
          return f < 0.56
            ? [at + 0.224 - (0.448 * f) / 0.56, 0]
            : [at - 0.224 + 0.448 * ease((f - 0.56) / 0.44), 0.08 * sin(((f - 0.56) / 0.44) * PI)];
        },
        l = go(base[front ? 'fr' : 'fl'][2] - 0.02, 0),
        r = go(base[front ? 'fl' : 'fr'][2] + 0.04, 0.5),
        [a, b] = front ? [r, l] : [l, r];
      return flat({
        ...REST,
        ...base,
        root: [0, base.root[1] - 0.02 + 0.018 * sin(t * 4 * PI), 0.02],
        ch: [base.ch[0] + 0.03, base.ch[1], 0],
        fl: [base.fl[0], 0.07 + a[1], a[0]],
        fr: [base.fr[0], 0.07 + b[1], b[0]],
      });
    },
    // a thrust: he draws the piece back over the hind foot, then "push your firelock with both hands", the left knee bent, the body leaning on
    push = (butt, d, more = {}, back = {}) =>
      track([
        [0, CHARGE],
        [0.2, { ...CHARGE, root: [0, 0.83, -0.12], rot: [0, -0.45, 0], ch: [0, -0.85, 0], hd: [0.02, 1.2], ...from([-0.27, 1.25, -0.58], [0.13, 0.01, 1]), hl: 0.12, ...back }],
        [0.32, { ...CHARGE, ...LIFTS, root: [0, 0.82, 0.03], ch: [0.1, -0.72, 0], ...from([-0.26, 1.25, -0.4], [0.12, d[1] * 0.5, 1]), hl: 0.14, ...back }],
        [0.42, { ...CHARGE, ...LUNGE, rot: [0.06, -0.12, 0], ch: [0.24, -0.3, 0], hd: [-0.12, 0.4], ...from(butt, d), hl: 0.02, ...more }, 1],
        [0.5, { ...CHARGE, ...LUNGE, rot: [0.06, -0.12, 0], ch: [0.24, -0.32, 0], hd: [-0.12, 0.4], ...from([butt[0], butt[1], butt[2] - 0.02], d), hl: 0.02, ...more }],
        // he pulls it out again with a jerk and goes back behind his point
        [0.68, { ...CHARGE, root: [0, 0.84, 0.0], ...from([-0.27, 1.27, -0.42], [0.12, 0.04, 1]), fl: [0.1, 0.12, 0.42], ch: [0.04, -0.85, 0] }],
        [1, CHARGE],
      ]); // prettier-ignore
  return {
    guardStep: shuffle(CHARGE),
    swordStep: shuffle(BLADE, 1),
    clubStep: shuffle(CLUB),
    portStep: shuffle({ ...REST, ...PORT, root: [0, 0.9, 0] }), // where there is no room for the point
    thrust: push([-0.2, 1.25, 0.18], [0.09, 0.02, 1]),
    thrustHigh: push([-0.18, 1.28, 0.18], [0.08, 0.13, 1], { hd: [-0.16, 0.3] }),
    thrustLow: push([-0.2, 1.18, 0.16], [0.09, -0.08, 1], { root: [0, 0.74, 0.24], hd: [0.02, 0.4] }),
    // half a thrust and a stamp of the foot, to see what the other will do
    menace: track([
      [0, CHARGE],
      [0.22, { ...CHARGE, ...LIFTS, fl: [0.1, 0.15, 0.36], root: [0, 0.84, -0.03], ...from([-0.27, 1.26, -0.43], [0.12, 0.02, 1]) }],
      [0.36, { ...CHARGE, root: [0, 0.82, 0.08], fl: [0.1, 0.07, 0.42], ch: [0.14, -0.6, 0], ...from([-0.23, 1.24, -0.14], [0.1, 0.05, 1]) }, 1],
      [0.52, { ...CHARGE, root: [0, 0.83, 0.05], fl: [0.1, 0.07, 0.42], ...from([-0.24, 1.25, -0.24], [0.1, 0.06, 1]) }],
      [1, CHARGE],
    ]), // prettier-ignore
    // his thrust has been beaten aside, to his right hand; or lifted over the other's shoulder
    beatOff: track([
      [0, { ...CHARGE, ...LUNGE, ch: [0.24, -0.3, 0], hd: [-0.1, 0.4], ...from([-0.2, 1.25, 0.12], [0.02, 0.04, 1]), hl: 0.04 }],
      [0.2, { ...CHARGE, ...LUNGE, root: [-0.03, 0.78, 0.2], ch: [0.16, -0.55, -0.08], hd: [0, 0.6], ...from([-0.1, 1.22, 0.02], [-0.42, 0.05, 0.9]), hl: 0.12 }],
      [0.5, { ...CHARGE, root: [0, 0.84, 0], fl: [0.1, 0.13, 0.42], ch: [0, -0.8, 0], ...from([-0.2, 1.22, -0.36], [-0.12, 0.2, 1]) }],
      [1, CHARGE],
    ]), // prettier-ignore
    beatUp: track([
      [0, { ...CHARGE, ...LUNGE, ch: [0.24, -0.3, 0], hd: [-0.1, 0.4], ...from([-0.2, 1.25, 0.12], [0.06, 0.1, 1]), hl: 0.04 }],
      [0.22, { ...CHARGE, ...LUNGE, root: [0, 0.8, 0.16], ch: [0.02, -0.45, 0], hd: [-0.15, 0.5], ...from([-0.22, 1.15, 0.02], [0.02, 0.55, 0.85]), hl: 0.12 }],
      [0.5, { ...CHARGE, root: [0, 0.86, -0.02], fl: [0.1, 0.13, 0.42], ch: [-0.02, -0.8, 0], ...from([-0.25, 1.16, -0.34], [0.08, 0.36, 1]) }],
      [1, CHARGE],
    ]), // prettier-ignore
    swordGuard: breathe(BLADE, 0.02),
    swordDraw: track([
      [0, { ...BLADE, rot: [0, 0, 0], ch: [0.1, 0.35, 0], hd: [0.2, 0.1], hr: [0.2, 0.98, 0.16], tip: [-0.1, -0.85, -0.5], fr: [-0.12, 0.07, 0.05] }],
      [0.5, { ...BLADE, rot: [0, 0, 0], ch: [0.02, 0, 0], hd: [0, -0.1], hr: [-0.15, 1.42, 0.38], tip: [0.55, 0.1, -0.6], fr: [-0.1, 0.13, 0.2] }],
      [1, BLADE],
    ]), // prettier-ignore
    // at the head and neck. The arm is raised no higher than it must be, for it is bare meanwhile; the foot comes down with the blow
    swordCut: track([
      [0, BLADE],
      [0.24, { ...BLADE, root: [0, 0.87, -0.05], rot: [0, 0.1, 0], ch: [-0.08, 0.02, 0], hd: [0, -0.1], hr: [-0.34, 1.66, 0.02], tip: [0.1, 0.8, -0.6] }],
      [0.34, { ...BLADE, root: [0, 0.84, 0.06], rot: [0, 0.2, 0], ch: [0.06, 0.2, 0], hd: [0, -0.35], fr: [-0.1, 0.16, 0.5], hr: [-0.32, 1.68, 0.3], tip: [-0.1, 0.95, 0.1] }],
      [0.42, { ...BLADE, root: [0, 0.79, 0.2], rot: [0.05, 0.3, 0], ch: [0.2, 0.42, 0], hd: [-0.1, -0.65], fr: [-0.1, 0.07, 0.64], hr: [-0.18, 1.44, 0.66], tip: [0.1, 0.32, 0.93] }, 1],
      [0.54, { ...BLADE, root: [0, 0.78, 0.2], rot: [0.05, 0.4, 0], ch: [0.3, 0.6, 0], hd: [-0.05, -0.8], fr: [-0.1, 0.07, 0.64], hr: [0.08, 1.02, 0.56], tip: [0.62, -0.5, 0.6] }],
      [0.76, { ...BLADE, root: [0, 0.83, 0.06], fr: [-0.1, 0.13, 0.42], hr: [-0.12, 1.12, 0.4], tip: [0.3, 0.1, 0.95] }],
      [1, BLADE],
    ]), // prettier-ignore
    // the arm goes first, then the foot; the left arm is flung back
    swordThrust: track([
      [0, BLADE],
      [0.2, { ...BLADE, root: [0, 0.84, -0.06], hr: [-0.24, 1.22, 0.24], tip: [0.1, 0.04, 1] }],
      [0.33, { ...BLADE, root: [0, 0.82, 0.06], ch: [0.1, 0.5, 0], fr: [-0.08, 0.15, 0.55], hr: [-0.18, 1.3, 0.58], tip: [0.08, 0, 1] }],
      [0.42, { ...BLADE, root: [0, 0.72, 0.28], rot: [0.08, 0.45, 0], ch: [0.18, 0.6, 0], hd: [-0.12, -1], fr: [-0.08, 0.07, 0.84], fl: [0.17, 0.09, -0.34], hl: [0.42, 1.12, -0.42], hr: [-0.1, 1.3, 0.9], tip: [0.05, 0, 1] }, 1],
      [0.5, { ...BLADE, root: [0, 0.72, 0.28], rot: [0.08, 0.45, 0], ch: [0.18, 0.6, 0], hd: [-0.12, -1], fr: [-0.08, 0.07, 0.84], fl: [0.17, 0.09, -0.34], hl: [0.42, 1.12, -0.42], hr: [-0.1, 1.3, 0.87], tip: [0.05, 0, 1] }],
      [0.74, { ...BLADE, root: [0, 0.82, 0.04], fr: [-0.08, 0.13, 0.45], hr: [-0.2, 1.22, 0.34] }],
      [1, BLADE],
    ]), // prettier-ignore
    swordWard: track([
      [0, BLADE],
      [0.28, { ...BLADE, root: [0, 0.83, -0.08], ch: [-0.06, 0.3, 0], hd: [-0.02, -0.6], hr: [-0.26, 1.42, 0.44], tip: [0.72, 0.45, 0.52] }],
      [0.5, { ...BLADE, root: [0, 0.83, -0.1], ch: [-0.08, 0.28, 0], hd: [-0.02, -0.6], hr: [-0.22, 1.4, 0.4], tip: [0.75, 0.38, 0.52] }],
      [1, BLADE],
    ]), // prettier-ignore
    // his own blade is thrown off
    swordOff: track([
      [0, { ...BLADE, root: [0, 0.79, 0.18], ch: [0.16, 0.42, 0], fr: [-0.1, 0.07, 0.62], hr: [-0.18, 1.4, 0.6], tip: [0.1, 0.25, 0.95] }],
      [0.22, { ...BLADE, root: [0, 0.8, 0.12], rot: [0, 0.2, 0], ch: [0.04, 0.15, 0], hd: [0, -0.35], fr: [-0.1, 0.07, 0.62], hr: [-0.42, 1.38, 0.42], tip: [-0.5, 0.55, 0.65] }],
      [0.55, { ...BLADE, root: [0, 0.84, 0], fr: [-0.1, 0.13, 0.42], hr: [-0.28, 1.22, 0.38], tip: [0, 0.4, 0.92] }],
      [1, BLADE],
    ]), // prettier-ignore
    clubGuard: breathe(CLUB, 0.02),
    // the butt comes round from the right, at the head: the hips turn first, the arms follow
    clubSide: track([
      [0, CLUB],
      [0.22, { ...CLUB, root: [0, 0.86, -0.07], rot: [0, -0.5, 0], ch: [-0.02, -0.7, 0], hd: [0, 1.1], ...from([-0.86, 1.72, -0.42], [0.62, -0.42, 0.62]) }],
      [0.34, { ...CLUB, ...LIFTS, root: [0, 0.83, 0.08], rot: [0, 0, 0], ch: [0.08, -0.55, 0], hd: [0, 0.5], ...from([-1.12, 1.68, 0.46], [0.88, -0.36, 0.05]) }],
      [0.44, { ...CLUB, ...LUNGE, root: [0, 0.8, 0.2], rot: [0.04, 0.25, 0], ch: [0.14, 0.05, 0], hd: [-0.05, -0.2], ...from([-0.12, 1.6, 1.76], [0.02, -0.3, -0.95]) }, 1],
      [0.56, { ...CLUB, ...LUNGE, root: [0, 0.79, 0.22], rot: [0.04, 0.5, 0], ch: [0.2, 0.5, 0], hd: [-0.05, -0.6], ...from([1.05, 1.34, 1.25], [-0.78, -0.1, -0.6]) }],
      [0.78, { ...CLUB, root: [0, 0.84, 0.05], rot: [0, 0.1, 0], ch: [0.08, 0.1, 0], fl: [0.11, 0.12, 0.42], ...from([0.3, 1.8, 0.2], [-0.35, -0.72, 0.4]) }],
      [1, CLUB],
    ]), // prettier-ignore
    // and straight down, with the whole back
    club: track([
      [0, CLUB],
      [0.26, { ...CLUB, root: [0, 0.89, -0.07], rot: [-0.05, -0.2, 0], ch: [-0.2, -0.3, 0], hd: [0.1, 0.5], ...from([-0.2, 1.98, -0.62], [0.16, -0.36, 0.92]) }],
      [0.38, { ...CLUB, ...LIFTS, root: [0, 0.86, 0.08], rot: [0, -0.1, 0], ch: [-0.02, -0.15, 0], hd: [0.05, 0.25], ...from([-0.14, 2.38, 0.34], [0.06, -1, 0.1]) }],
      [0.48, { ...CLUB, ...LUNGE, root: [0, 0.79, 0.2], rot: [0.08, 0, 0], ch: [0.22, 0, 0], hd: [-0.1, 0], ...from([-0.06, 1.8, 1.7], [0.02, -0.46, -0.88]) }, 1],
      [0.58, { ...CLUB, ...LUNGE, root: [0, 0.74, 0.2], rot: [0.15, 0.05, 0], ch: [0.52, 0.1, 0], hd: [0, 0], ...from([0.02, 0.5, 1.6], [-0.05, 0.42, -0.9]) }],
      [0.8, { ...CLUB, root: [0, 0.82, 0.05], ch: [0.2, -0.15, 0], fl: [0.11, 0.12, 0.42], ...from([-0.5, 0.95, 1.05], [0.5, 0.1, -0.5]) }],
      [1, CLUB],
    ]), // prettier-ignore
    clubOff: track([
      [0, { ...CLUB, ...LUNGE, root: [0, 0.8, 0.18], ch: [0.14, 0, 0], hd: [-0.05, -0.1], ...from([-0.12, 1.66, 1.66], [0.02, -0.36, -0.92]) }],
      [0.24, { ...CLUB, ...LUNGE, root: [0, 0.82, 0.1], rot: [-0.04, 0, 0], ch: [-0.08, -0.15, 0], hd: [0, 0.2], ...from([-0.35, 2, 1.15], [0.2, -0.72, -0.5]) }],
      [0.6, { ...CLUB, root: [0, 0.86, 0], fl: [0.11, 0.12, 0.4], ...from([-0.4, 2, 0.05], [0.24, -0.76, 0.35]) }],
      [1, CLUB],
    ]), // prettier-ignore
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
    // at a rider's body, over the horse's shoulder
    thrustUp: track([
      [0, CHARGE],
      [0.24, { ...CHARGE, root: [0, 0.8, -0.05], ch: [0, -0.8, 0], hd: [-0.3, 0.8], ...from([-0.28, 0.98, -0.36], [0.12, 0.42, 0.9]), hl: 0.1 }],
      [0.42, { ...CHARGE, root: [0, 0.89, 0.18], rot: [-0.02, -0.1, 0], fl: [0.1, 0.07, 0.5], fr: [-0.15, 0.12, -0.24], ch: [0.02, -0.3, 0], hd: [-0.45, 0.35], ...from([-0.18, 1.16, 0.06], [0.1, 0.46, 0.88]), hl: 0.08 }, 1],
      [0.52, { ...CHARGE, root: [0, 0.89, 0.17], rot: [-0.02, -0.1, 0], fl: [0.1, 0.07, 0.5], fr: [-0.15, 0.12, -0.24], ch: [0.02, -0.32, 0], hd: [-0.45, 0.35], ...from([-0.18, 1.15, 0.04], [0.1, 0.46, 0.88]), hl: 0.08 }],
      [0.72, { ...CHARGE, root: [0, 0.83, -0.02], fl: [0.1, 0.12, 0.4], hd: [-0.3, 0.8], ...from([-0.27, 1.05, -0.4], [0.12, 0.38, 0.9]) }],
      [1, CHARGE],
    ]), // prettier-ignore
    stabDown: track([
      [0, CHARGE],
      [0.3, { ...CHARGE, root: [0, 0.9, 0.02], rot: [0, -0.2, 0], ch: [0.05, -0.6, 0], hd: [0.4, 0.6], ...from([-0.26, 1.62, -0.12], [0.14, -0.5, 0.85]), hl: 0.12, elb: 0.3 }],
      [0.46, { ...CHARGE, root: [0, 0.78, 0.16], fl: [0.1, 0.07, 0.5], rot: [0.1, -0.1, 0], ch: [0.4, -0.35, 0], hd: [0.25, 0.4], ...from([-0.2, 1.3, 0.24], [0.1, -0.64, 0.77]), hl: 0.1, elb: 0.3 }, 1],
      [0.62, { ...CHARGE, root: [0, 0.78, 0.16], fl: [0.1, 0.07, 0.5], rot: [0.1, -0.1, 0], ch: [0.4, -0.35, 0], hd: [0.25, 0.4], ...from([-0.2, 1.31, 0.22], [0.1, -0.64, 0.77]), hl: 0.1, elb: 0.3 }],
      [0.8, { ...CHARGE, root: [0, 0.86, 0], hd: [0.25, 0.7], ...from([-0.27, 1.45, -0.3], [0.14, -0.3, 0.95]) }],
      [1, CHARGE],
    ]), // prettier-ignore
    // too close for the point: the butt swings up from below, under the jaw, the right foot stepping through
    buttStroke: track([
      [0, CHARGE],
      [0.22, { ...CHARGE, root: [0, 0.82, -0.04], ch: [0.1, -0.75, 0], ...from([-0.4, 0.86, -0.26], [0.32, 0.62, 0.72]), hl: 0.42, hr: -0.02, gr: 0.6 }],
      [0.46, { ...CHARGE, root: [0, 0.86, 0.2], rot: [0, 0.35, 0], fl: [0.12, 0.07, 0.3], fr: [-0.12, 0.09, 0.42], ch: [0.02, 0.45, 0], hd: [-0.05, -0.55], ...from([-0.08, 1.56, 0.78], [0.12, 0.3, -0.93]), hl: 0.42, hr: -0.02, gr: 0.6 }, 1],
      [0.6, { ...CHARGE, root: [0, 0.87, 0.2], rot: [0, 0.4, 0], fl: [0.12, 0.07, 0.3], fr: [-0.12, 0.09, 0.42], ch: [-0.04, 0.55, 0], hd: [-0.05, -0.65], ...from([0, 1.78, 0.6], [0.05, -0.1, -0.98]), hl: 0.42, hr: -0.02, gr: 0.6 }],
      [1, CHARGE],
    ]), // prettier-ignore
    // he strikes the other's piece aside to his left, near the end of his own, and has his point free
    beatLeft: track([
      [0, CHARGE],
      [0.12, { ...CHARGE, ...from([-0.28, 1.2, -0.34], [0.02, 0.0, 1]) }],
      [0.3, { ...CHARGE, root: [-0.03, 0.84, -0.06], ch: [0.04, -0.55, 0], hd: [0, 0.75], ...from([-0.2, 1.18, -0.34], [0.36, 0.1, 0.93]) }],
      [0.52, { ...CHARGE, root: [-0.04, 0.84, -0.06], ch: [0.04, -0.5, 0], hd: [0, 0.7], ...from([-0.18, 1.18, -0.33], [0.44, 0.08, 0.9]) }],
      [1, CHARGE],
    ]), // prettier-ignore
    // or lifts it over his shoulder from below
    beatRight: track([
      [0, CHARGE],
      [0.12, { ...CHARGE, root: [0, 0.83, 0], ...from([-0.26, 1.16, -0.33], [0.13, -0.06, 1]) }],
      [0.3, { ...CHARGE, root: [0, 0.8, -0.05], ch: [-0.02, -0.7, 0], hd: [0.05, 0.9], ...from([-0.26, 1.2, -0.3], [0.2, 0.42, 0.88]) }],
      [0.52, { ...CHARGE, root: [0, 0.8, -0.06], ch: [-0.02, -0.7, 0], hd: [0.05, 0.9], ...from([-0.26, 1.2, -0.3], [0.2, 0.5, 0.84]) }],
      [1, CHARGE],
    ]), // prettier-ignore
    // the musket held up in both hands against a blow from above. It gives under it, and so do his knees
    coverHead: track([
      [0, CHARGE],
      [0.26, { ...CHARGE, gr: null, rot: [0, 0, 0], root: [0, 0.8, -0.04], w: [-0.26, 1.72, 0.36], d: [1, 0.12, 0.06], hl: 0.52, hr: -0.08, ch: [-0.06, -0.1, 0], hd: [-0.2, 0.1] }],
      [0.4, { ...CHARGE, gr: null, rot: [0, 0, 0], root: [0, 0.73, -0.06], w: [-0.26, 1.62, 0.34], d: [1, 0.06, 0.06], hl: 0.52, hr: -0.08, ch: [0.02, -0.1, 0], hd: [-0.08, 0.1] }],
      [0.6, { ...CHARGE, gr: null, rot: [0, 0, 0], root: [0, 0.78, -0.05], w: [-0.26, 1.6, 0.34], d: [1, 0.1, 0.1], hl: 0.52, hr: -0.08, ch: [0, -0.1, 0], hd: [-0.1, 0.1] }],
      [1, CHARGE],
    ]), // prettier-ignore
    // a step back out of reach, the hind foot first
    giveBack: track([
      [0, CHARGE],
      [0.24, { ...CHARGE, root: [0.02, 0.84, -0.14], rot: [-0.12, -0.35, 0], ch: [0.12, -0.75, 0], hd: [0.02, 1], ...from([-0.26, 1.2, -0.5], [0.12, 0.12, 1]), fr: [-0.17, 0.14, -0.56], fl: [0.1, 0.07, 0.36] }],
      [0.5, { ...CHARGE, root: [0.02, 0.84, -0.1], ch: [0.08, -0.8, 0], ...from([-0.26, 1.22, -0.46], [0.12, 0.08, 1]), fr: [-0.17, 0.07, -0.5], fl: [0.1, 0.13, 0.3] }],
      [1, CHARGE],
    ]), // prettier-ignore
    // where he is struck decides what he does. In the body: he folds over the place and gives back
    hitBody: track([
      [0, CHARGE],
      [0.1, { ...CHARGE, root: [0, 0.84, -0.12], rot: [-0.1, -0.2, 0], ch: [0.42, -0.4, 0], hd: [0.3, 0.4], ...from([-0.26, 1.02, -0.3], [0.2, 0.05, 1]), hl: 0.1 }, 1],
      [0.3, { ...CHARGE, root: [0.03, 0.77, -0.2], rot: [0.02, -0.15, 0.04], ch: [0.68, -0.25, 0.08], hd: [0.35, 0.25], ...from([-0.3, 0.86, -0.34], [0.3, -0.36, 0.9]), hl: [0.02, 0.98, 0.16], hr: -0.05, gr: 0.6, fr: [-0.18, 0.07, -0.56] }],
      [0.6, { ...CHARGE, root: [0.03, 0.8, -0.16], rot: [0, -0.2, 0], ch: [0.5, -0.35, 0.05], hd: [0.05, 0.4], ...from([-0.3, 0.92, -0.32], [0.25, -0.2, 0.95]), hl: [0.0, 1.04, 0.16], hr: -0.05, gr: 0.6, fr: [-0.18, 0.07, -0.5] }],
      [1, CHARGE],
    ]), // prettier-ignore
    // On the head, from his left: it is thrown over to his right, a knee gives, a hand goes up to it
    hitHead: track([
      [0, CHARGE],
      [0.09, { ...CHARGE, root: [-0.04, 0.84, -0.03], ch: [0.1, -0.85, -0.22], hd: [0.35, 0.5], ...from([-0.3, 1.18, -0.32], [0.05, 0.1, 1]) }, 1],
      [0.3, { ...CHARGE, root: [-0.1, 0.7, -0.08], rot: [0.05, -0.3, -0.12], ch: [0.32, -0.5, -0.26], hd: [0.5, 0.4], ...from([-0.36, 0.84, -0.26], [0.22, -0.3, 0.95]), hl: [0.02, 1.4, 0.24], hr: -0.05, gr: 0.6, fr: [-0.3, 0.07, -0.34] }],
      [0.62, { ...CHARGE, root: [-0.05, 0.79, -0.05], ch: [0.26, -0.55, -0.1], hd: [0.3, 0.5], ...from([-0.32, 0.96, -0.3], [0.2, -0.1, 1]), hl: [0.03, 1.5, 0.2], hr: -0.05, gr: 0.6, fr: [-0.24, 0.07, -0.36] }],
      [1, CHARGE],
    ]), // prettier-ignore
    // On the arm or shoulder: it is driven back, he lets go with that hand
    hitArm: track([
      [0, CHARGE],
      [0.1, { ...CHARGE, root: [0.02, 0.85, -0.06], rot: [0, 0, 0], ch: [0.04, 0.15, 0.12], hd: [0.15, 0.1], ...from([-0.24, 1.12, -0.24], [0.16, 0, 1]), hr: -0.05, gr: 0.6, hl: [0.42, 1.12, 0.08] }, 1],
      [0.34, { ...CHARGE, root: [0.03, 0.8, -0.1], rot: [0, 0.1, 0], ch: [0.24, 0.3, 0.14], hd: [0.3, 0.2], ...from([-0.26, 0.96, -0.22], [0.12, -0.24, 1]), hr: -0.05, gr: 0.6, hl: [0.26, 0.98, 0.16] }],
      [0.64, { ...CHARGE, root: [0.01, 0.83, -0.05], ch: [0.14, -0.3, 0.06], hd: [0.1, 0.5], ...from([-0.26, 1.06, -0.28], [0.12, -0.08, 1]), hr: -0.05, gr: 0.6, hl: [0.12, 1.06, 0.2] }],
      [1, CHARGE],
    ]), // prettier-ignore
    // breast to breast, musket against musket: they shove, and neither can use his weapon
    wrestle: t => {
      const s = sin(t * 2 * PI),
        q = sin(t * 4 * PI + 0.7);
      return flat({
        ...REST,
        ...PORT,
        root: [0.03 * s, 0.82 - 0.015 * q, 0.02 + 0.04 * s],
        rot: [0.14 + 0.04 * s, 0.1 * q, 0.05 * s],
        ch: [0.1 + 0.04 * q, 0.12 * s, 0],
        hd: [-0.05, 0.12 * q + 0.3],
        w: [-0.18, 1.12 + 0.03 * q, 0.4 + 0.02 * s],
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
