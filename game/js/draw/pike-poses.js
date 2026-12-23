// How a pikeman holds his pike, from the plates of Giffart, L'Art militaire françois (1697), figs 71 to 83. The movements between two
// plates, the running and the thrust are ours. w is the place on the pike 1.3 m above its heel, d the way it points.
// js/sound/fight.js times its sounds by the steps of pikeThrust, js/sound/drill.js by those of pikeLevel and pikeBrace.
export const PIKE_CLIPS = [
  ['pikeRest', 4, 1], ['pikeSlope', 1.1, 1], ['pikeAdvance', 1.1, 1], ['pikeFlee', 0.62, 1],
]; // prettier-ignore

const HEEL = 1.3, // metres from the heel to w
  THIGH = [0.25, 0.85, 0.05],
  // the heel at a place, the pike pointing along d
  from = ([x, y, z], [a, b, c]) => {
    const l = Math.hypot(a, b, c);
    return { w: [x + (a / l) * HEEL, y + (b / l) * HEEL, z + (c / l) * HEEL], d: [a, b, c] };
  };

export function pikePoses({ gait, track, breathe, REST }) {
  // "Pique en terre" (71): the heel by the middle of the right foot, the right hand level with the eye, the left arm along the thigh
  const STAND = {
      ...from([-0.31, 0.02, 0.1], [0, 1, 0]),
      hr: 0.33,
      hl: THIGH,
      fl: [0.17, 0.07, 0.03],
      fr: [-0.17, 0.07, 0],
    },
    // "Haut la pique" (72): upright against the right shoulder, the heel in the right hand, the arm stretched down
    HIGH = { ...from([-0.27, 0.78, 0.09], [0.01, 1, -0.045]), hr: -1.24, hl: THIGH, empty: 1 },
    // "Pique de biais" (75): it lies on the right shoulder, the heel half a foot from the ground
    SLOPE = { ...from([-0.2, 0.24, 0.52], [0, 0.93, -0.43]), hr: -0.36, hl: THIGH, empty: 1 },
    // "Présentez" (74, 78): level at the height of the shoulder, the right arm stretched out behind with the heel in the hand, the left
    // hand under it before the breast, turned sideways, the left foot in front
    LEVEL = {
      root: [0, 0.86, 0],
      ch: [0.03, -1.05, 0],
      hd: [0.02, 0.95],
      ...from([-0.27, 1.41, -0.66], [0.01, -0.012, 1]),
      hr: -1.24,
      hl: -0.42,
      elb: 0.25,
      fl: [0.1, 0.07, 0.36],
      fr: [-0.13, 0.07, -0.36],
    },
    // "Présentez la pique à la cavalerie" (79, 80): the heel against the foot behind, the pike in the left hand; he draws his sword and
    // crosses it over the pike, then bends the right knee and lowers the point to the horse's breast
    READY = {
      root: [0, 0.88, 0],
      ch: [0.05, 0, 0],
      ...from([0.05, 0.03, -0.3], [-0.08, 0.86, 0.5]),
      hl: -0.05,
      hr: [-0.06, 1.0, 0.24],
      fl: [0.12, 0.07, -0.3],
      fr: [-0.13, 0.07, 0.2],
      tip: [0.4, -0.5, 0.3],
    },
    BRACE = {
      root: [0, 0.68, 0.06],
      ch: [0.55, 0.12, 0],
      hd: [-0.42, -0.1],
      ...from([0.07, 0.03, -0.44], [-0.12, 0.46, 0.88]),
      hl: -0.3,
      hr: [-0.25, 0.84, 0.46],
      fl: [0.13, 0.07, -0.46],
      fr: [-0.13, 0.07, 0.42],
      tip: [0.18, 0.16, 1],
    },
    REPOSE = { ...from([0, 0.02, 0.17], [0, 1, 0]), hl: 0.1, hr: 0, elb: 0.75, fl: [0.15, 0.07, 0.03], fr: [-0.15, 0.07, 0.03] }, // prettier-ignore
    push = (z, y = 0) => {
      const p = from([-0.27, 1.41 + y, -0.66 + z], [0.01, -0.012, 1]);
      return p;
    };
  return {
    pikeStand: breathe(STAND),
    pikeRest: breathe(REPOSE), // "Reposez-vous sur vos armes" (83)
    pikeWalk: gait(HIGH, 0.36, 0.1, 0.02, 0.02, 0),
    pikeSlope: gait(SLOPE, 0.36, 0.1, 0.02, 0.02, 0),
    pikeLevel: track([
      [0, STAND],
      [0.45, { ...STAND, ...from([-0.27, 0.95, -0.1], [0, 0.9, 0.42]), hr: -1.15, hl: -0.2, ch: [0, -0.5, 0] }],
      [1, LEVEL],
    ]),
    pikeAdvance: gait({ ...REST, ...LEVEL }, 0.26, 0.07, 0.02, 0.01),
    pikeBrace: track([
      [0, STAND],
      [0.5, READY],
      [1, BRACE],
    ]),
    pikeRun: gait({ ...REST, ...LEVEL }, 0.42, 0.14, 0.08, 0.03),
    pikeFlee: gait(SLOPE, 0.5, 0.2, 0.14, 0.05, 0),
    pikeThrust: track([
      [0, LEVEL],
      [0.25, { ...LEVEL, ...push(-0.1), ch: [-0.02, -1.15, 0] }],
      [0.45, { ...LEVEL, ...push(0.5, -0.04), ch: [0.2, -0.4, 0], hd: [0, 0.35], elb: 0 }],
      [1, LEVEL],
    ]),
  };
}
