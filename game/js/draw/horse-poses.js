// The movements of horse and rider. js/sound/fight.js times its blows by hSlash.
import { sin, cos, min, max, PI } from '../core/maths.js';
import { impactHorsePoses } from '../impact/clips.js';
import { aliveRides } from '../alive/clips.js';
import { riderPoses } from '../regiment/clips.js';
import { steelRides } from '../steel/clips.js';
import { E, M, V, lerp, limb, segment } from './pose.js';

export function solveHorse(c) {
  // c: body, neck, head, tail angles, legs, rider
  const B = [],
    R = (x, y = 0, z = 0) => M().makeRotationFromEuler(E.set(x, y, z, 'YXZ')),
    T = (x, y, z) => M().makeTranslation(x, y, z);
  const body = T(c.x || 0, c.y, c.z || 0).multiply(R(c.pitch || 0, c.yaw || 0, c.roll || 0));
  B[0] = body;
  // the modelled horse already bends his neck by .6 and carries his head at .75
  B[1] = body
    .clone()
    .multiply(T(0, 0.2, 0.62))
    .multiply(R(c.neck - 0.6));
  B[2] = B[1]
    .clone()
    .multiply(T(0, 0.5825, 0.4591))
    .multiply(R(c.head - 0.75));
  B[3] = body
    .clone()
    .multiply(T(0, 0.2, -0.78))
    .multiply(R(c.tail));
  [
    [0.17, 0.55],
    [-0.17, 0.55],
    [0.17, -0.58],
    [-0.17, -0.58],
  ].forEach(([x, z], k) => {
    const [u, l] = c.legs[k],
      hind = k > 1,
      up = body
        .clone()
        .multiply(T(x, -0.08, z))
        .multiply(R(u));
    B[4 + k * 2] = up;
    B[5 + k * 2] = up
      .clone()
      .multiply(T(0, -0.55, 0))
      .multiply(R(hind ? l : l));
  });
  const t = body
    .clone()
    .multiply(T(c.fall ? c.fall * 0.5 : 0, 0.42, -0.02))
    .multiply(R(c.lean || 0, c.twist || 0, c.tilt || 0));
  B[12] = t;
  B[13] = t
    .clone()
    .multiply(T(0, 0.62, 0))
    .multiply(R(-(c.lean || 0) * 0.6, -(c.twist || 0) * 0.5));
  B[19] = B[13]; // his hat: see HAND.hat in pose.js
  const P = v => V(...v).applyMatrix4(t),
    fw = V(0, 0, 1).transformDirection(t),
    sd = V(1, 0, 0).transformDirection(t);
  for (const [s, h, a] of [
    [1, c.hl || [0.07, 0.13, 0.44], 14],
    [-1, c.hr, 16],
  ]) {
    const S = P([0.185 * s, 0.49, 0]),
      [k, e] = limb(
        S,
        P(h),
        0.29,
        0.27,
        V(0, -1, 0)
          .addScaledVector(sd, 0.5 * s)
          .addScaledVector(fw, -0.5),
      );
    B[a] = segment(S, k, fw);
    B[a + 1] = segment(k, e, fw);
    if (s < 0) {
      const d = V(...c.sw).transformDirection(t),
        X = V(0, 1, 0.01).cross(d).normalize();
      B[18] = M().makeBasis(X, d.clone().cross(X), d).setPosition(e);
    }
  }
  return B;
}
const REIN = [-0.1, 0.24, 0.34],
  DOWN = [-0.02, 0.95, 0.1],
  CARRY = [-0.3, 0.28, 0.2],
  UPW = [0.05, 0.96, 0.28],
  POINT = [-0.24, 0.55, 0.52];
const leg4 = (t, off, A, Bk, bias = 0) =>
  off.map((o, k) => {
    const a = (t + o) * 2 * PI,
      hind = k > 1;
    return [A * sin(a) + bias, max(0, cos(a)) * Bk * (hind ? 1 : 1) + 0.04];
  });
const SALUTE = [-0.14, 0.8, 0.1], // where the right hand goes
  GIVES = [-0.25, 0.3, 0.6];

export const HORSE_POSES = {
  ...impactHorsePoses(),
  hStand: t => ({
    y: 1.2,
    neck: 0.55 + 0.05 * sin(t * 2 * PI),
    head: 0.75,
    tail: 0.1 + 0.1 * sin(t * 4 * PI),
    legs: [
      [0, 0],
      [0, 0],
      [-0.02, 0.05],
      [0.02, 0.05],
    ],
    hr: CARRY,
    sw: UPW,
  }),
  hWalk: t => ({
    y: 1.2 + 0.012 * sin(t * 4 * PI),
    neck: 0.6 + 0.06 * sin(t * 4 * PI),
    head: 0.75,
    tail: 0.15,
    legs: leg4(t, [0, 0.5, 0.75, 0.25], 0.32, 0.55),
    hr: CARRY,
    sw: UPW,
  }),
  hTrot: t => ({
    y: 1.2 + 0.035 * sin(t * 4 * PI),
    neck: 0.5,
    head: 0.8,
    tail: 0.35,
    legs: leg4(t, [0, 0.5, 0.5, 0], 0.42, 0.95),
    lean: 0.05,
    hr: CARRY,
    sw: UPW,
  }),
  hGallop: t => ({
    y: 1.2 + 0.06 * sin(t * 2 * PI),
    pitch: 0.06 * cos(t * 2 * PI),
    neck: 0.85 + 0.1 * sin(t * 2 * PI),
    head: 0.65,
    tail: 0.9,
    legs: leg4(t, [0, 0.13, 0.55, 0.68], 0.8, 1.2),
    lean: 0.28,
    hr: CARRY,
    sw: UPW,
  }),
  hCharge: t => ({ ...HORSE_POSES.hGallop(t), hr: POINT, sw: [0, 0.18, 1], lean: 0.4 }),
  hMelee: t => ({ ...HORSE_POSES.hWalk((t * 1) % 1), hr: [-0.32, 0.75, 0.12], sw: [-0.1, 0.9, 0.3] }),
  hSlash: t => {
    const u = min(1, max(0, (t - 0.3) / 0.3));
    return {
      ...HORSE_POSES.hStand(t),
      neck: 0.45,
      twist: lerp(0.3, -0.45, u),
      lean: 0.15 + 0.2 * u,
      hr: [lerp(-0.3, -0.42, u), lerp(0.98, 0.3, u), lerp(-0.05, 0.5, u)],
      sw: [-0.2, lerp(0.9, -0.35, u), lerp(-0.4, 0.9, u)],
    };
  },
  // the sword to the face, then forward with the order
  hSalute: t => {
    const up = min(1, t / 0.12) * (1 - min(1, max(0, (t - 0.4) / 0.15))),
      out = min(1, max(0, (t - 0.45) / 0.15)) * (1 - min(1, max(0, (t - 0.85) / 0.15))),
      at = k => CARRY[k] + (SALUTE[k] - CARRY[k]) * up + (GIVES[k] - CARRY[k]) * out;
    return { ...HORSE_POSES.hStand(t), lean: 0.12 * up + 0.2 * out, hr: [at(0), at(1), at(2)] };
  },
  hRear: t => {
    const u = sin(min(1, t) * PI);
    return {
      y: 1.2 + 0.3 * u,
      pitch: -0.62 * u,
      neck: 0.3,
      head: 0.9,
      tail: 0.3,
      legs: [
        [-0.9 * u, 1.5 * u],
        [-0.6 * u, 1.3 * u],
        [0.6 * u, 0.1],
        [0.6 * u, 0.1],
      ],
      lean: 0.5 * u,
      hr: CARRY,
      sw: UPW,
    };
  },
  hDie: t => {
    const u = min(1, t / 0.75),
      v = u * u * (3 - 2 * u);
    return {
      y: lerp(1.2, 0.38, v),
      roll: 1.45 * v,
      pitch: 0.25 * sin(u * PI),
      neck: lerp(0.55, 1.25, v),
      head: 0.6,
      tail: 0.1,
      legs: [
        [-0.4 * v, 0.5 * v],
        [-0.1, 0.8 * v],
        [0.3 * v, 0.3 * v],
        [0.1 * v, 0.5 * v],
      ],
      fall: v * 0.8,
      tilt: 0.5 * v,
      hr: [-0.3, 0.3, 0.3],
      sw: DOWN,
    };
  },
  // Struck in the quarters: they give way at once, he sits, still up on his forelegs with his head high, and then goes over on his side.
  hHaunch: t => {
    const ease = u => u * u * (3 - 2 * u),
      a = ease(min(1, t / 0.2)), // the quarters are down
      b = ease(min(1, max(0, (t - 0.5) / 0.4))), // he goes over
      tries = sin(min(1, max(0, (t - 0.2) / 0.35)) * PI * 2) * (1 - b) * a;
    return {
      y: lerp(lerp(1.2, 0.84, a), 0.38, b),
      pitch: -0.52 * a * (1 - b) - 0.05 * tries,
      roll: 1.45 * b,
      neck: lerp(lerp(0.55, 0.3, a), 1.25, b) - 0.12 * tries,
      head: lerp(lerp(0.75, 1, a), 0.6, b),
      tail: 0.1,
      legs: [
        [lerp(0.12 * a - 0.12 * tries, -0.4, b), lerp(0.1 * a, 0.5, b)],
        [lerp(0.35 * a + 0.12 * tries, -0.1, b), lerp(0.05 * a, 0.8, b)],
        [lerp(-0.75 * a, 0.3, b), lerp(1.75 * a, 0.3, b)],
        [lerp(-0.6 * a, 0.1, b), lerp(1.65 * a, 0.5, b)],
      ],
      lean: 0.42 * a * (1 - b),
      fall: b * 0.8,
      tilt: 0.5 * b,
      hl: [0.07, 0.2, 0.42],
      hr: [-0.3, 0.3, 0.3],
      sw: DOWN,
    };
  },
};
Object.assign(HORSE_POSES, riderPoses(HORSE_POSES), aliveRides(HORSE_POSES), steelRides(HORSE_POSES));
