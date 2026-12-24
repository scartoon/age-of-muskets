// How the wounded lie: writhing, holding the wound, trying to sit up, turning over and crawling, and at last lying still. That men lay so and
// called out is told of many battles; the movements themselves are OURS. Each begins as dieBack in js/draw/foot-poses.js ends: on his back,
// his head the way his back was. The wounded leg is the right one, as in 'limp', and the wounded arm the left, as in 'armHurt'.
import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { PI, cos, max, min, sin } from '../core/maths.js';

// prettier-ignore
export const LYING_CLIPS = [
  ['writheBelly', 4.6, 1], ['writheChest', 5.2, 1], ['writheLeg', 4, 1], ['writheArm', 4.4, 1], ['lieStill', 6, 1],
  ['sitUp', 8, 0], ['turnOver', 2.6, 0], ['crawl', 2.6, 1], ['lieFront', 6, 1],
];
export const LONG = 0.42; // metres from the place where he stood back to the middle of his body

const AXIS = { x: new Vector3(1, 0, 0), y: new Vector3(0, 1, 0), z: new Vector3(0, 0, 1) },
  turn = (axis, a) => new Quaternion().setFromAxisAngle(AXIS[axis], a);

/** dead, off: from foot-poses.js. */
export function lyingPoses({ flat, REST, dead, off }) {
  /**
   * One who lies. lift: how far his back is raised from the ground, radians; roll: over on to his left side; hands and feet are given from the middle
   * of his body: to the left, towards the head, towards the front of him. A foot with 'towards the head' -0.85 is a leg stretched out.
   */
  const lies = ({
    lift = 0,
    roll = 0,
    yaw = 0.2,
    high = 0.13,
    at = 0,
    ch = [0, 0, 0],
    hd = [0, 0],
    left,
    right,
    footL,
    footR,
    ground = {},
  }) => {
    const Q = turn('y', yaw)
        .multiply(turn('z', -roll))
        .multiply(turn('x', lift - 1.55)),
      e = new Euler().setFromQuaternion(Q, 'YXZ'),
      root = new Vector3(0, high, at - LONG),
      M = new Matrix4().compose(root, Q, new Vector3(1, 1, 1)),
      on = (q, low = 0.05) => {
        const v = new Vector3(...q).applyMatrix4(M);
        return [v.x, max(low, v.y), v.z];
      };
    return flat({
      ...REST,
      ...dead({
        ...off(0.3, -1.42),
        root: root.toArray(),
        rot: [e.x, e.y, e.z],
        ch,
        hd,
        hl: ground.left ?? on(left),
        hr: ground.right ?? on(right),
        fl: [footL[0], footL[1] + 0.93, footL[2]],
        fr: [footR[0], footR[1] + 0.93, footR[2]],
      }),
    });
  };
  const wave = (t, n = 1, on = 0) => sin((t * n + on) * 2 * PI),
    pulse = (t, n = 1, on = 0) => 0.5 - 0.5 * cos((t * n + on) * 2 * PI),
    ease = u => {
      const k = min(1, max(0, u));
      return k * k * (3 - 2 * k);
    };
  return {
    // hit in the belly he draws up his knees and folds over his hands, on his side
    writheBelly: t => {
      const a = wave(t),
        k = pulse(t, 2);
      return lies({
        roll: 0.95 + 0.3 * a,
        high: 0.17,
        lift: 0.05,
        ch: [0.42 + 0.2 * k, 0, 0.05 * a],
        hd: [0.35 - 0.5 * pulse(t, 1, 0.2), 0.25 * a],
        left: [0.07, 0.1, 0.17],
        right: [-0.03, 0.05 + 0.03 * k, 0.17],
        footL: [0.13, -0.42 + 0.1 * k, 0.2 + 0.08 * a],
        footR: [-0.1, -0.5 + 0.16 * pulse(t, 1, 0.3), 0.24],
      });
    },
    // in the chest: short of breath, one hand on it, the other feels about
    writheChest: t => {
      const a = wave(t),
        k = pulse(t, 4);
      return lies({
        roll: 0.16 * a,
        ch: [0.1 + 0.1 * k, 0, 0.06 * a],
        hd: [-0.25 + 0.3 * pulse(t, 1, 0.4), 0.55 * wave(t, 1, 0.1)],
        left: [-0.02, 0.36 + 0.02 * k, 0.16],
        right: [-0.42 - 0.12 * a, 0.3 + 0.2 * pulse(t), 0.06 + 0.22 * pulse(t, 1, 0.25)],
        footL: [0.16, -0.8 + 0.3 * pulse(t), 0.02 + 0.14 * pulse(t)],
        footR: [-0.15, -0.82, 0.02],
      });
    },
    // both hands round the thigh, half up from the ground and down again, the sound leg pushing
    writheLeg: t => {
      const k = pulse(t),
        a = wave(t, 1, 0.15);
      return lies({
        lift: 0.28 * k,
        roll: -0.2 + 0.1 * a,
        ch: [0.35 + 0.35 * k, 0, 0],
        hd: [-0.35 + 0.55 * k, 0.3 * a],
        left: [-0.04, -0.2, 0.2],
        right: [-0.2, -0.16, 0.18],
        footL: [0.17, -0.78 + 0.34 * pulse(t, 2), 0.02 + 0.13 * pulse(t, 2)],
        footR: [-0.14, -0.66 + 0.06 * a, 0.16],
      });
    },
    // the arm held against him, rocking from side to side
    writheArm: t => {
      const a = wave(t),
        k = pulse(t, 2);
      return lies({
        roll: -0.55 + 0.35 * a,
        high: 0.15,
        ch: [0.3 + 0.08 * k, 0, 0],
        hd: [0.1 - 0.35 * pulse(t, 1, 0.3), 0.35 * a],
        left: [-0.03, 0.18, 0.2],
        right: [0.13, 0.22 + 0.02 * k, 0.17],
        footL: [0.14, -0.55 + 0.12 * k, 0.17],
        footR: [-0.13, -0.8 + 0.2 * pulse(t, 1, 0.2), 0.08],
      });
    },
    // only his breath
    lieStill: t => {
      const k = pulse(t, 2);
      return lies({
        roll: 0.08,
        ch: [0.05 + 0.025 * k, 0, 0],
        hd: [0.02, 0.4 + 0.05 * wave(t)],
        left: [0.0, 0.14 + 0.012 * k, 0.17],
        right: [-0.36, 0.05, 0.02],
        footL: [0.17, -0.82, 0.02],
        footR: [-0.15, -0.7, 0.1],
      });
    },
    // he raises himself on one arm, looks round for help, and lets himself down
    sitUp: t => {
      const k = ease(t / 0.28) * (1 - ease((t - 0.74) / 0.26)),
        n = ease((t - 0.28) / 0.1) * (1 - ease((t - 0.66) / 0.08));
      return lies({
        lift: 0.72 * k,
        roll: -0.12 * k,
        ch: [0.05 + 0.3 * k, 0, 0],
        hd: [0.02 - 0.15 * k, 0.4 * (1 - k) + 0.75 * n * wave((t - 0.3) / 0.42)],
        left: [0.0, 0.14 - 0.1 * k, 0.17],
        ground: { right: [-0.36 + 0.02 * k, 0.06, -LONG - 0.05 - 0.17 * k] },
        right: [0, 0, 0],
        footL: [0.17, -0.82 + 0.28 * k, 0.02 + 0.12 * k],
        footR: [-0.15, -0.7, 0.1],
      });
    },
    // over his left side on to his face
    turnOver: t => {
      const k = ease(t),
        m = sin(k * PI);
      return lies({
        roll: PI * k,
        yaw: 0.2 * (1 - k),
        high: 0.13 + 0.07 * m,
        lift: 0,
        ch: [0.05 + 0.25 * m - 0.12 * k, 0, 0],
        hd: [0.02 + 0.2 * m - 0.35 * k, 0.4 * (1 - k)],
        left: [0.2 + 0.1 * k, 0.14 + 0.45 * k, 0.17 - 0.1 * k],
        right: [-0.36 + 0.5 * m, 0.05 + 0.45 * k, 0.02 + 0.3 * m + 0.05 * k],
        footL: [0.17, -0.82 + 0.25 * m, 0.02 + 0.1 * m],
        footR: [-0.15, -0.7 - 0.1 * k, 0.1 * (1 - k)],
      });
    },
    // on his elbows, one after the other; one leg helps, the other is dragged
    crawl: t => {
      const a = wave(t),
        b = wave(t, 1, 0.25);
      return lies({
        roll: PI + 0.12 * a,
        yaw: 0.09 * b,
        high: 0.14,
        lift: 0,
        ch: [-0.24, 0, 0.08 * a],
        hd: [-0.42, 0.15 * b],
        left: [0.2, 0.55 + 0.17 * b, 0.08],
        right: [-0.2, 0.55 - 0.17 * b, 0.08],
        footL: [0.2 + 0.06 * pulse(t), -0.78 + 0.26 * pulse(t), 0.0],
        footR: [-0.13, -0.84, 0],
      });
    },
    lieFront: t => {
      const k = pulse(t, 2);
      return lies({
        roll: PI,
        yaw: 0,
        high: 0.12,
        ch: [-0.03 + 0.02 * k, 0, 0],
        hd: [-0.05, 0.9],
        left: [0.27, 0.5, 0.04],
        right: [-0.3, 0.2, 0.04],
        footL: [0.17, -0.8, 0],
        footR: [-0.14, -0.84, 0],
      });
    },
  };
}
