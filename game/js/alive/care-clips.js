// Movements of those who go among the fallen: two who carry a man, one who gives him to drink, the chaplain with the dying, one who
// strips the dead. That these things were done is told (README.md); how the hands went is ours.
export const CARE_CLIPS = [
  ['bearsHead', 1.3, 1], ['bearsFeet', 1.3, 1], ['borne', 1.3, 1],
  ['waters', 5, 1], ['shrives', 7, 1], ['strips', 2.6, 1],
]; // prettier-ignore
/** Metres from the middle of him who is carried to the man at his shoulders and to the man between his knees. */
export const BEARERS = [-1.02, 0.6];

const { sin, cos, PI, max } = Math,
  TURN = 2 * PI;
export function carePoses({ track, gait, flat, REST }) {
  const ONE_KNEE = { root: [0, 0.52, -0.02], fl: [0.13, 0.07, 0.32], fr: [-0.12, 0.1, -0.42] },
    BACK = { w: [-0.09, 1.14, -0.17], d: [0.34, 0.93, -0.06] }, // his musket slung
    BOTH = { root: [0, 0.5, -0.04], fl: [0.15, 0.09, -0.42], fr: [-0.15, 0.09, -0.42] },
    BARE = { hatOff: 1, hatHand: 0, hatAt: [0.42, 0.06, 0.2], hatTurn: [0, 0.4, 0] }; // his hat lies beside him
  return {
    // hands under the arms of the one they carry, and he leans back against the weight
    bearsHead: gait({ empty: 1, ...BACK, hl: [0.2, 0.86, 0.36], hr: [-0.2, 0.86, 0.36], ch: [0.16, 0, 0], hd: [0.18, 0] }, 0.2, 0.06, -0.04, 0.02, 0), // prettier-ignore
    // he walks between the knees, which he holds at his hips
    bearsFeet: gait({ empty: 1, ...BACK, hl: [0.27, 0.8, 0.06], hr: [-0.27, 0.8, 0.06], ch: [0.2, 0, 0], hd: [0.05, 0] }, 0.2, 0.06, 0.04, 0.02, 0), // prettier-ignore
    borne: t => {
      const a = sin(t * TURN),
        b = Math.abs(a);
      return flat({
        ...REST,
        lie: 1,
        empty: 1,
        root: [0, 0.58 + 0.02 * b, -0.12],
        rot: [-1.12, 0, 0.03 * a],
        ch: [0.22, 0, 0.04 * a],
        hd: [0.35 + 0.05 * b, 0.25 + 0.1 * a],
        hl: [0.1, 0.72, -0.2],
        hr: [-0.42, 0.34, -0.45 + 0.05 * a],
        fl: [0.24, 0.5 + 0.02 * a, 0.74],
        fr: [-0.24, 0.5 - 0.02 * a, 0.72],
        hatOff: 1,
        hatHand: 0,
        hatAt: [0, -4, 0], // it stays where he fell
      });
    },
    // the left hand under his head, a flask in the right
    waters: t => {
      const k = max(0, sin(t * TURN));
      return flat({
        ...REST,
        ...BOTH,
        empty: 1,
        ch: [0.6 + 0.04 * k, -0.12, 0],
        hd: [0.35, -0.1],
        hl: [0.22, 0.28 + 0.05 * k, 0.6],
        hr: [-0.04, 0.42 + 0.09 * k, 0.56],
      });
    },
    // bent over him to hear, then the sign of the cross
    shrives: track([
      [0, { ...REST, ...ONE_KNEE, ...BARE, empty: 1, ch: [0.62, 0, 0], hd: [0.3, 0.3], hl: [0.12, 0.4, 0.55], hr: [-0.12, 0.62, 0.36] }], // prettier-ignore
      [0.45, { ...REST, ...ONE_KNEE, ...BARE, empty: 1, ch: [0.7, 0, 0], hd: [0.34, 0.36], hl: [0.12, 0.38, 0.56], hr: [-0.12, 0.6, 0.36] }], // prettier-ignore
      [0.58, { ...REST, ...ONE_KNEE, ...BARE, empty: 1, ch: [0.3, 0, 0], hd: [0.42, 0], hl: [0.1, 0.8, 0.3], hr: [-0.1, 1.32, 0.52] }], // prettier-ignore
      [0.66, { ...REST, ...ONE_KNEE, ...BARE, empty: 1, ch: [0.34, 0, 0], hd: [0.42, 0], hl: [0.1, 0.8, 0.3], hr: [-0.1, 0.86, 0.58] }], // prettier-ignore
      [0.74, { ...REST, ...ONE_KNEE, ...BARE, empty: 1, ch: [0.3, 0, 0], hd: [0.42, 0], hl: [0.1, 0.8, 0.3], hr: [0.14, 1.1, 0.54] }], // prettier-ignore
      [0.82, { ...REST, ...ONE_KNEE, ...BARE, empty: 1, ch: [0.3, 0, 0], hd: [0.42, 0], hl: [0.1, 0.8, 0.3], hr: [-0.34, 1.1, 0.5] }], // prettier-ignore
      [1, { ...REST, ...ONE_KNEE, ...BARE, empty: 1, ch: [0.62, 0, 0], hd: [0.3, 0.3], hl: [0.12, 0.4, 0.55], hr: [-0.12, 0.62, 0.36] }], // prettier-ignore
    ]),
    // he tugs at the coat, first with one hand and then with both
    strips: t => {
      const a = sin(t * TURN),
        k = 0.5 - 0.5 * cos(t * TURN);
      return flat({
        ...REST,
        ...ONE_KNEE,
        empty: 1,
        ch: [0.66 - 0.2 * k, 0.12 * a, 0],
        hd: [0.25, 0.1 * a],
        hl: [0.16, 0.26 + 0.22 * k, 0.62 - 0.12 * k],
        hr: [-0.14, 0.28 + 0.26 * k, 0.6 - 0.16 * k],
      });
    },
  };
}
