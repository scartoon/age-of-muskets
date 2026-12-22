// Movements of men and horses in a collision. Names and lengths go to clips.js, poses to anim.js.
export const FOOT_CLIPS = [
  ['knockBack', 0.65, 0],
  ['knockFront', 0.65, 0],
  ['knockSide', 0.7, 0],
  ['riseBack', 2.6, 0],
  ['riseFront', 2.2, 0],
  ['shoved', 1.1, 0],
];
export const HORSE_CLIPS = [
  ['hTumble', 1.25, 0],
  ['hCheck', 1.1, 0],
  ['hBarge', 0.7, 0],
];

const { sin, min, max, PI } = Math;
const lerp = (a, b, t) => a + (b - a) * t;
const ease = u => u * u * (3 - 2 * u);

// Lying, with feet and hands given from the body. `lie` makes the feet follow the pelvis.
const LYING = { lie: 1, fl: [0.16, 0.1, 0.05], fr: [-0.14, 0.13, -0.02], w: [-0.7, 0.05, 0.2], d: [0.3, 0, 0.95] };
const ON_BACK = {
  ...LYING,
  root: [0, 0.13, -0.55],
  rot: [-1.55, 0.15, 0],
  hl: [0.55, 0.06, -0.85],
  hr: [-0.5, 0.07, -0.95],
};
const ON_FACE = {
  ...LYING,
  root: [0, 0.13, 0.55],
  rot: [1.52, -0.2, 0],
  hl: [0.32, 0.05, 1.3],
  hr: [-0.34, 0.05, 1.2],
  w: [0.4, 0.05, 0.9],
};
const ON_SIDE = {
  ...LYING,
  root: [0.45, 0.17, -0.1],
  rot: [0, 0.6, -1.5],
  hl: [0.95, 0.05, 0.4],
  hr: [1.1, 0.06, 0.1],
  fl: [0.12, 0.3, 0.18],
  fr: [-0.1, 0.16, -0.1],
};

export function impactFootPoses({ track }) {
  const guard = {
    ch: [0.1, -0.4, 0],
    w: [-0.12, 1.1, 0.2],
    d: [0.3, 0.6, 0.75],
    hl: 0.3,
    hr: -0.08,
    fl: [0.14, 0.07, 0.2],
    fr: [-0.15, 0.07, -0.22],
  };
  const knee = {
    root: [0, 0.5, 0],
    fl: [0.13, 0.07, 0.3],
    fr: [-0.12, 0.1, -0.4],
    ch: [0.35, 0, 0],
    hd: [0.2, 0],
    w: [-0.5, 0.3, 0.4],
    d: [0.4, 0.2, 0.9],
    hl: [0.14, 0.62, 0.34],
    hr: [-0.26, 0.3, 0.36],
  };
  return {
    // The chest is driven back at once, the feet leave the ground behind it, and he lands on his shoulders.
    knockBack: track([
      [0, guard],
      [
        0.14,
        {
          ...guard,
          root: [0, 0.94, -0.12],
          rot: [-0.35, 0.1, 0.05],
          ch: [0.35, 0.2, 0],
          hd: [0.5, 0],
          hl: [0.4, 1.35, 0.55],
          hr: [-0.42, 1.3, 0.55],
          fl: [0.14, 0.12, 0.25],
          fr: [-0.14, 0.1, 0.12],
        },
      ],
      [
        0.45,
        {
          ...ON_BACK,
          root: [0, 0.5, -0.4],
          rot: [-1.15, 0.12, 0.06],
          ch: [0.3, 0, 0],
          hd: [0.4, 0],
          hl: [0.6, 0.95, -0.35],
          hr: [-0.6, 0.9, -0.3],
          fl: [0.17, 0.2, 0.3],
          fr: [-0.15, 0.24, 0.12],
        },
      ],
      [
        0.72,
        {
          ...ON_BACK,
          root: [0, 0.12, -0.55],
          rot: [-1.62, 0.15, 0],
          hd: [-0.25, 0],
          fl: [0.2, 0.2, 0.42],
          fr: [-0.18, 0.16, 0.25],
        },
      ],
      [1, ON_BACK],
    ]),
    knockFront: track([
      [0, guard],
      [
        0.15,
        {
          ...guard,
          root: [0, 0.93, 0.12],
          rot: [0.3, 0, 0],
          ch: [-0.35, 0, 0],
          hd: [-0.55, 0],
          hl: [0.45, 1.2, 0.2],
          hr: [-0.45, 1.2, 0.15],
          fr: [-0.14, 0.1, -0.2],
        },
      ],
      [
        0.5,
        {
          ...ON_FACE,
          root: [0, 0.46, 0.4],
          rot: [1.05, -0.15, 0],
          hd: [-0.4, 0],
          hl: [0.32, 0.3, 1.25],
          hr: [-0.34, 0.25, 1.2],
        },
      ],
      [0.75, { ...ON_FACE, root: [0, 0.12, 0.55], hd: [0.15, 0.3], fl: [0.18, 0.1, -0.25], fr: [-0.15, 0.12, -0.2] }],
      [1, { ...ON_FACE, hd: [0, 0.5] }],
    ]),
    // Caught by the shoulder of the horse: spun round and thrown aside.
    knockSide: track([
      [0, guard],
      [
        0.16,
        {
          ...guard,
          root: [0.1, 0.9, 0],
          rot: [0, 0.7, -0.35],
          ch: [0.1, 0.8, -0.2],
          hl: [0.6, 1.2, 0.3],
          hr: [-0.3, 1.3, 0.35],
          fr: [-0.05, 0.16, -0.1],
        },
      ],
      [0.5, { ...ON_SIDE, root: [0.35, 0.45, -0.05], rot: [0, 0.8, -1.1], hl: [0.95, 0.35, 0.4] }],
      [0.74, { ...ON_SIDE, root: [0.45, 0.15, -0.1], hd: [0.2, 0.2] }],
      [1, ON_SIDE],
    ]),
    // Roll onto an elbow, get a knee under, find the weapon, stand.
    riseBack: track([
      [0, ON_BACK],
      [
        0.22,
        {
          ...ON_BACK,
          root: [0, 0.14, -0.5],
          rot: [-1.2, 0.1, 0.2],
          ch: [0.45, 0, 0],
          hd: [0.45, 0],
          hr: [-0.42, 0.06, -0.75],
          hl: [0.2, 0.5, -0.2],
          fl: [0.16, 0.2, 0.3],
        },
      ],
      [
        0.42,
        {
          root: [0, 0.26, -0.35],
          rot: [-0.25, 0.4, 0.1],
          ch: [0.5, 0, 0],
          hd: [0.2, 0],
          fl: [0.18, 0.07, 0.3],
          fr: [-0.2, 0.09, 0.2],
          hr: [-0.45, 0.06, -0.45],
          hl: [0.2, 0.5, 0.2],
          w: [-0.6, 0.08, 0.2],
          d: [0.3, 0.02, 0.95],
        },
      ],
      [0.65, knee],
      [
        0.85,
        {
          ...knee,
          root: [0, 0.74, 0.02],
          ch: [0.45, 0, 0],
          fr: [-0.13, 0.07, -0.25],
          w: [-0.2, 0.8, 0.3],
          d: [0.2, 0.6, 0.8],
          hl: 0.3,
          hr: -0.08,
        },
      ],
      [1, guard],
    ]),
    riseFront: track([
      [0, ON_FACE],
      [
        0.25,
        {
          ...ON_FACE,
          root: [0, 0.24, 0.35],
          rot: [1.15, 0, 0],
          ch: [-0.2, 0, 0],
          hd: [-0.3, 0],
          hl: [0.26, 0.05, 0.85],
          hr: [-0.26, 0.05, 0.85],
        },
      ],
      [0.55, knee],
      [
        0.8,
        {
          ...knee,
          root: [0, 0.72, 0.02],
          ch: [0.45, 0, 0],
          fr: [-0.13, 0.07, -0.25],
          w: [-0.2, 0.8, 0.3],
          d: [0.2, 0.6, 0.8],
          hl: 0.3,
          hr: -0.08,
        },
      ],
      [1, guard],
    ]),
    // Driven back but keeps his feet: two hurried steps behind him, arms out, then recovers.
    shoved: track([
      [0, guard],
      [
        0.13,
        {
          ...guard,
          root: [0, 0.88, -0.14],
          rot: [-0.22, 0, 0.04],
          ch: [0.3, 0.25, 0],
          hd: [0.35, 0],
          hr: [-0.45, 1.15, 0.3],
          fl: [0.15, 0.07, 0.3],
          fr: [-0.16, 0.18, -0.1],
        },
      ],
      [
        0.32,
        {
          ...guard,
          root: [0, 0.8, -0.08],
          rot: [-0.12, 0, -0.05],
          ch: [0.22, 0.1, 0.08],
          hr: [-0.42, 1.05, 0.2],
          fl: [0.16, 0.16, 0.1],
          fr: [-0.17, 0.07, -0.42],
        },
      ],
      [
        0.55,
        { ...guard, root: [0.02, 0.8, -0.03], ch: [0.3, -0.1, 0], fl: [0.17, 0.07, -0.05], fr: [-0.16, 0.07, -0.36] },
      ],
      [1, guard],
    ]),
  };
}

export function impactHorsePoses() {
  const carry = [-0.3, 0.28, 0.2],
    up = [0.05, 0.96, 0.28],
    down = [-0.02, 0.95, 0.1];
  return {
    // Forelegs go, neck and shoulder strike the ground, the quarters come up and over, and he comes to rest on his side.
    hTumble: t => {
      const a = ease(min(1, t / 0.3)),
        b = ease(min(1, max(0, (t - 0.2) / 0.55)));
      const hump = sin(min(1, t / 0.7) * PI);
      return {
        y: lerp(lerp(1.2, 0.72, a), 0.38, b),
        pitch: 0.62 * hump,
        roll: 1.45 * b,
        yaw: 0.25 * b,
        neck: lerp(0.85, 1.7, a) - 0.4 * b,
        head: lerp(0.65, 0.2, a) + 0.4 * b,
        tail: 0.9 - 0.8 * b,
        legs: [
          [-1.1 * a + 0.6 * b, 1.7 * a - 1.1 * b],
          [-0.9 * a + 0.7 * b, 1.9 * a - 1.0 * b],
          [0.75 * hump + 0.3 * b, 0.3],
          [0.6 * hump + 0.1 * b, 0.5],
        ],
        fall: b * -0.35,
        lean: 0.75 * a * (1 - b),
        tilt: 0.1 * b,
        hr: [-0.35, lerp(0.55, 0.3, b), 0.4],
        sw: down,
      };
    },
    // Pulled up hard: quarters sink, forelegs braced out in front, head thrown up against the bit.
    hCheck: t => {
      const s = sin(min(1, t / 0.75) * PI),
        j = 0.05 * sin(t * 26) * s;
      return {
        y: 1.2 - 0.17 * s,
        pitch: -0.24 * s + j,
        neck: 0.55 - 0.42 * s,
        head: 0.75 + 0.3 * s,
        tail: 0.2 + 0.3 * s,
        legs: [
          [-0.55 * s, 0.05],
          [-0.42 * s, 0.1],
          [-0.55 * s, 0.75 * s + 0.05],
          [-0.42 * s, 0.65 * s + 0.05],
        ],
        lean: 0.3 * s - 0.1,
        hl: [0.07, 0.13 + 0.14 * s, 0.44 - 0.22 * s],
        hr: carry,
        sw: up,
      };
    },
    // Shoulder to shoulder: knocked sideways, legs crossing under him.
    hBarge: t => {
      const s = sin(ease(min(1, t)) * PI);
      return {
        y: 1.2 - 0.06 * s,
        roll: -0.2 * s,
        yaw: 0.16 * s,
        pitch: -0.06 * s,
        neck: 0.55 - 0.2 * s,
        head: 0.75 + 0.2 * s,
        tail: 0.3,
        legs: [
          [0.35 * s, 0.5 * s],
          [-0.45 * s, 0.1],
          [0.3 * s, 0.2],
          [-0.35 * s, 0.5 * s],
        ],
        tilt: 0.22 * s,
        lean: 0.15 * s,
        hr: [-0.32, 0.6, 0.1],
        sw: [-0.1, 0.9, 0.3],
      };
    },
  };
}
