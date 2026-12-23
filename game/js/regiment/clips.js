// How the people of a regiment move who are not in its ranks: ensigns, officers, sergeants, drummers, a fifer; cornets, trumpeters and
// kettledrummers on horseback. From Giffart, L'Art militaire françois (1697): the captain with his esponton (figs I and V), the ensign
// on parade and marching with the colour on his left shoulder (IX, X), in battle with its heel on his left hip and his sword drawn
// (XI), the sergeant's halberd planted and trailed, the iron before him (XII, XIII). No drummer is drawn there: how the drummers,
// the fifer and all the riders hold themselves is ours.
export const PEOPLE_CLIPS = [
  ['colShoulder', 4, 1], ['colMarch', 1.1, 1], ['colHip', 4, 1], ['colHipWalk', 1.1, 1], ['colHipRun', 0.7, 1],
  ['armPlant', 4, 1], ['armTrail', 1.1, 1], ['armRun', 0.7, 1],
  ['drRest', 4, 1], ['drRestWalk', 1.1, 1], ['drRestRun', 0.7, 1], ['drBeat', 1.1, 1], ['drMarch', 1.1, 1],
  ['fifeRest', 4, 1], ['fifeRestWalk', 1.1, 1], ['fifePlay', 1.1, 1], ['fifeStand', 3, 1],
  ['armPush', 1.4, 1], ['armUrge', 1.6, 1],
]; // prettier-ignore

/** Movements of a horse that a rider goes through with something in his hands, and what: S a standard, R a trumpet at rest, T he blows it, K drumsticks at rest, D he beats. */
export const RIDES = [
  ['hStand', 4],
  ['hWalk', 1.2],
  ['hTrot', 0.72],
  ['hGallop', 0.5],
  ['hCharge', 0.5],
];
const HANDS = ['S', 'R', 'T', 'K', 'D'];
export const RIDER_CLIPS = HANDS.flatMap(k => RIDES.map(([name, dur]) => [name + k, dur, 1]));

const { sin, cos, max, PI } = Math;

export function peoplePoses({ gait, flat, REST }) {
  const still = p => t =>
      flat({
        ...REST,
        ...p,
        ch: [(p.ch?.[0] ?? 0) + 0.016 * sin(t * 2 * PI), p.ch?.[1] ?? 0, 0],
        hd: [p.hd?.[0] ?? 0, (p.hd?.[1] ?? 0) + 0.25 * sin(t * 2 * PI) * sin(t * PI)],
      }),
    walk = (p, swing = 0) => gait(p, 0.36, 0.1, 0.03, 0.025, swing),
    run = (p, swing = 0) => gait(p, 0.5, 0.2, 0.16, 0.05, swing);

  // the colour. w: the heel of its staff, d: where the staff points
  const THIGH = [-0.25, 0.87, 0.05],
    SHOULDER = { w: [0.13, 1.3, 0.34], d: [0.16, 0.6, -0.78], hl: 0.05, hr: THIGH },
    HIP = {
      w: [0.2, 1.0, 0.13],
      d: [0.05, 0.96, 0.27],
      hl: 0.36,
      hr: [-0.32, 1.02, 0.24],
      tip: [0.25, 0.6, 0.75], // his sword
      ch: [0, -0.1, 0],
    };
  // esponton and halberd. w: a hand's breadth above the middle of the staff
  const PLANT = { w: [-0.36, 1.21, 0.2], d: [0, 1, 0], hr: 0.26, hl: [0.25, 0.87, 0.05], fl: [0.14, 0.07, 0.05], fr: [-0.14, 0.07, -0.04] }, // prettier-ignore
    TRAIL = { w: [-0.29, 0.84, 0.08], d: [0.04, 0.42, 0.9], hr: 0, hl: [0.25, 0.87, 0.05], empty: 1 };
  // the drum hangs at his left thigh (DRUM in shapes.js). The left stick is on the weapon bone, the right one in the right hand
  const sticks = (r, l) => ({
      hr: [-0.06, 1.15 + 0.17 * r, 0.42],
      tip: [0.75, -0.42 + 0.75 * r, -0.3],
      w: [0.44, 1.15 + 0.17 * l, 0.38],
      d: [-0.75, -0.42 + 0.75 * l, -0.2],
      hl: 0,
      hd: [0.12, 0.12],
    }),
    REST_ = { ...sticks(0, 0), hr: [0.0, 1.13, 0.4], tip: [0.9, -0.22, -0.2], d: [-0.9, -0.22, 0], hd: [0, 0] },
    up = (t, o) => (0.5 - 0.5 * cos((t * 4 + o) * 2 * PI)) ** 0.7,
    beat = t => sticks(up(t, 0) * (t % 0.5 < 0.25 ? 1 : 0.55), up(t, 0.5) * 0.7);
  const FIFE = { w: [0.03, 1.605, 0.2], d: [-1, -0.08, 0.12], hl: 0.17, hr: 0.33, hd: [0.02, 0.12], elb: 0.35 },
    HELD = { w: [-0.25, 0.87, 0.08], d: [0, -0.5, 0.9], hr: 0, hl: [0.25, 0.87, 0.05], empty: 1 };
  return {
    colShoulder: still(SHOULDER),
    colMarch: walk(SHOULDER, 0.14),
    colHip: still(HIP),
    colHipWalk: walk(HIP),
    colHipRun: run({ ...HIP, tip: [0.1, 0.9, 0.4] }),
    armPlant: still(PLANT),
    armTrail: walk(TRAIL, 0.14),
    armRun: run(TRAIL, 0.24),
    // the staff held across, to push the men of the last rank into their places; and pointed to the front, to urge them on. OURS
    armPush: t => {
      const k = 0.5 - 0.5 * cos(t * 2 * PI);
      return flat({
        ...REST,
        w: [-0.1, 1.16, 0.3 + 0.16 * k],
        d: [1, 0.12, 0.05],
        hl: 0.42,
        hr: -0.22,
        ch: [0.1 + 0.14 * k, 0, 0],
        root: [0, 0.89, 0.04 * k],
        fl: [0.12, 0.07, 0.24],
        fr: [-0.13, 0.07, -0.2],
      });
    },
    armUrge: t => {
      const k = 0.5 - 0.5 * cos(t * 2 * PI);
      return flat({
        ...REST,
        w: [-0.34, 1.42 + 0.12 * k, 0.22 + 0.14 * k],
        d: [0.12, 0.5 - 0.3 * k, 0.86],
        hr: 0,
        hl: [0.34, 1.25 + 0.2 * k, 0.36],
        ch: [0.08, 0.15, 0],
        fl: [0.12, 0.07, 0.2],
        fr: [-0.12, 0.07, -0.12],
      });
    },
    drRest: still(REST_),
    drRestWalk: gait(REST_, 0.3, 0.08, 0.02, 0.02, 0),
    drRestRun: gait(REST_, 0.42, 0.16, 0.1, 0.04, 0),
    drBeat: t => still(beat(t))(0),
    drMarch: t => gait(beat(t), 0.3, 0.08, 0.02, 0.02, 0)(t),
    fifeRest: still(HELD),
    fifeRestWalk: walk(HELD, 0.12),
    fifePlay: walk(FIFE),
    fifeStand: still(FIFE),
  };
}

/** base: HORSE_POSES. Hands are measured from the rider's seat: left, up, ahead. sw: where the thing in his right hand points. */
export function riderPoses(base) {
  const up = (t, o) => (0.5 - 0.5 * cos((t + o) * 2 * PI)) ** 0.7,
    hold = {
      S: () => ({ hr: [-0.33, 0.2, 0.3], sw: [-0.03, 0.99, 0.06] }), // the butt of the lance stands by his right stirrup
      R: () => ({ hr: [-0.27, 0.13, 0.3], sw: [-0.12, 0.85, 0.5] }), // the bell up, the mouthpiece on his thigh
      T: () => ({ hr: [-0.06, 0.68, 0.36], sw: [-0.05, 0.12, 1], tilt: 0 }),
      K: () => ({ hr: [-0.24, 0.3, 0.36], hl: [0.24, 0.3, 0.36], sw: [-0.1, 0.12, 1] }),
      D: (t, n) => ({
        hr: [-0.27, 0.36 + 0.24 * up(t * n, 0), 0.34],
        hl: [0.27, 0.36 + 0.24 * up(t * n, 0.5), 0.34],
        sw: [-0.05, -0.15 + 0.9 * up(t * n, 0), 1],
      }),
    };
  return Object.fromEntries(
    HANDS.flatMap(k =>
      RIDES.map(([name, dur]) => [
        name + k,
        t => {
          const p = base[name](t);
          return {
            ...p,
            lean: k === 'S' || k === 'T' ? (p.lean ?? 0) * 0.4 : p.lean,
            ...hold[k](t, max(1, Math.round(dur / 0.36))),
          };
        },
      ]),
    ),
  );
}
