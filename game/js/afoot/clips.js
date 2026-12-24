// Movements of dragoons who leave their horses and come back to them, and of those who hold the horses. That it was done, with the firelock
// slung and the horses tied together by their bridles, is in Chandler (README.md); how a man swung himself down is ours.
export const AFOOT_CLIPS = [
  ['getDown', 2.7, 0], ['getUp', 2.9, 0], ['links', 2.6, 1], ['holds', 5, 1], ['slungWalk', 1.1, 1], ['slungRun', 0.7, 1],
]; // prettier-ignore
/** Metres to the left of the middle of his horse at which he stands before he mounts, and lands. */
export const STIRRUP = 0.64;

const { sin, PI } = Math,
  TURN = 2 * PI;

export function afootPoses({ track, gait, flat, REST }) {
  const BACK = { w: [-0.09, 1.14, -0.17], d: [0.34, 0.93, -0.06] }, // the firelock slung across his back
    L = -STIRRUP, // the middle of the horse, from where he stands
    SLUNG = { ...REST, ...BACK, hl: [0.25, 0.86, 0.06], hr: [-0.25, 0.86, 0.06] },
    on = (x, y, z) => ({ w: [L + x - 0.09, y + 0.21, z - 0.17], d: [0.34, 0.93, -0.06] }),
    // in the saddle, standing in the left stirrup, his right leg over the croup, both feet on the left side, and on the ground
    SEAT = { ...REST, root: [L, 1.5, 0], ch: [0.05, 0, 0], fl: [L + 0.36, 0.86, 0.14], fr: [L - 0.36, 0.86, 0.14], hl: [L + 0.06, 1.72, 0.4], hr: [L - 0.12, 1.72, 0.36], ...on(0, 1.5, 0) }, // prettier-ignore
    RISES = { ...SEAT, root: [L + 0.08, 1.66, 0], ch: [0.42, 0, -0.06], fl: [L + 0.36, 0.83, 0.12], fr: [L - 0.34, 1.02, -0.12], hl: [L + 0.05, 1.7, 0.45], hr: [L - 0.05, 1.62, 0.26], ...on(0.08, 1.7, 0.02) }, // prettier-ignore
    OVER = { ...RISES, root: [L + 0.24, 1.66, -0.02], rot: [0.12, -0.25, -0.12], ch: [0.55, 0, 0], fr: [L + 0.02, 1.62, -0.78], ...on(0.22, 1.72, 0.08) }, // prettier-ignore
    BESIDE = { ...RISES, root: [L + 0.4, 1.52, -0.02], rot: [0.05, -0.35, 0], ch: [0.3, 0, 0], fl: [L + 0.38, 0.83, 0.1], fr: [L + 0.44, 0.92, -0.2], ...on(0.42, 1.55, 0) }, // prettier-ignore
    LANDS = { ...SLUNG, root: [-0.06, 0.8, -0.05], rot: [0.06, -0.3, 0], ch: [0.22, 0, 0], hd: [0.2, 0], fl: [0.08, 0.07, 0.05], fr: [-0.12, 0.07, -0.26], hl: [L + 0.1, 1.5, 0.36], hr: [L + 0.14, 1.46, 0.2], w: [-0.13, 1.03, -0.2], d: [0.34, 0.93, 0] }; // prettier-ignore
  return {
    getDown: track([[0, SEAT], [0.2, RISES], [0.42, OVER], [0.58, BESIDE], [0.78, LANDS], [1, SLUNG]]), // prettier-ignore
    getUp: track([[0, SLUNG], [0.2, { ...LANDS, fl: [L + 0.38, 0.83, 0.1], root: [-0.02, 0.9, -0.06] }], [0.42, BESIDE], [0.6, OVER], [0.8, RISES], [1, SEAT]]), // prettier-ignore
    // at the horse's head, both hands at the bits
    links: t => {
      const a = sin(t * TURN),
        b = sin(t * 2 * TURN);
      return flat({
        ...SLUNG,
        ch: [0.08, 0.12 * a, 0],
        hd: [0.05 - 0.06 * b, 0.15 * a],
        hl: [0.13 + 0.05 * a, 1.42 + 0.03 * b, 0.42],
        hr: [-0.12 + 0.05 * a, 1.4 - 0.03 * b, 0.4 + 0.03 * a],
      });
    },
    // he stands before the horses and has the first bridles in his right hand
    holds: t => {
      const a = sin(t * TURN);
      return flat({
        ...SLUNG,
        root: [0.015 * a, 0.93, 0],
        ch: [0.02, -0.12, 0],
        hd: [0.04, 0.25 * a],
        hr: [-0.3, 1.24 + 0.03 * a, 0.4],
        hl: [0.24, 0.88, 0.08],
      });
    },
    slungWalk: gait({ ...SLUNG, empty: 1 }, 0.3, 0.09, 0.05, 0.02, 0.16),
    slungRun: gait({ ...SLUNG, empty: 1, hl: [0.25, 1.02, 0.16], hr: [-0.25, 1.02, 0.16] }, 0.46, 0.2, 0.16, 0.05, 0.2),
  };
}
