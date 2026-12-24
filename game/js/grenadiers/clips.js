// The movements of a man who throws a grenade: he slings his musket, takes a grenade from the pouch, lights its fuse at the match that hangs
// from his left wrist, and throws it "with a powerful swing" (Chandler, p. 102). The order is that of the drill; how the arm goes is ours.
export const GRENADIER_CLIPS = [
  ['slings', 1, 0], ['lights', 2.1, 0], ['tosses', 1.3, 0], ['unslings', 1, 0],
]; // prettier-ignore
/** Shares of these movements: from 'takes' on he has the grenade in his hand, and at 'lets' it leaves it. */
export const TOSS = { takes: 0.2, lets: 0.5 };

export function grenadierPoses({ track, REST }) {
  const SLUNG = { ...REST, w: [-0.09, 1.14, -0.17], d: [0.34, 0.93, -0.06], hl: [0.25, 0.86, 0.06], hr: [-0.25, 0.86, 0.06] }, // prettier-ignore
    HELD = { ...SLUNG, hl: [0.13, 1.16, 0.34], hr: [-0.28, 1.12, 0.3], ch: [0.04, -0.1, 0] },
    LIT = { ...HELD, hr: [0.0, 1.2, 0.36], hd: [0.32, 0], ch: [0.1, 0, 0] },
    over = { ...REST, w: [-0.2, 1.3, 0.02], d: [0.3, 0.95, -0.1], hl: [0.05, 1.5, 0.2], hr: 0 };
  return {
    slings: track([[0, REST], [0.45, over], [1, SLUNG]]), // prettier-ignore
    unslings: track([[0, SLUNG], [0.5, over], [1, REST]]), // prettier-ignore
    lights: track([
      [0, SLUNG],
      [0.18, { ...SLUNG, hr: [-0.25, 0.92, 0.1], hd: [0.35, -0.35], ch: [0.12, -0.15, 0] }],
      [0.4, { ...HELD, hr: [-0.04, 1.5, 0.2], hd: [0.05, 0] }], // he opens the fuse with his teeth
      [0.58, LIT],
      [0.8, LIT],
      [1, HELD],
    ]),
    tosses: track([
      [0, HELD],
      [0.3, { ...SLUNG, root: [-0.02, 0.86, -0.12], ch: [-0.14, -0.75, -0.1], hd: [-0.08, 0.6], fl: [0.12, 0.09, 0.3], fr: [-0.14, 0.07, -0.34], hl: [0.32, 1.25, 0.42], hr: [-0.52, 1.02, -0.48] }], // prettier-ignore
      [0.5, { ...SLUNG, root: [0, 0.88, 0.1], ch: [0.12, 0.25, 0], hd: [-0.15, 0], fl: [0.12, 0.07, 0.38], fr: [-0.13, 0.12, -0.34], hl: [0.36, 1.02, 0.02], hr: [-0.22, 1.86, 0.42] }], // prettier-ignore
      [0.7, { ...SLUNG, root: [0, 0.85, 0.12], ch: [0.36, 0.4, 0], hd: [-0.25, -0.2], fl: [0.12, 0.07, 0.38], fr: [-0.13, 0.14, -0.3], hl: [0.32, 0.92, -0.08], hr: [0.08, 1.05, 0.52] }], // prettier-ignore
      [1, SLUNG],
    ]),
  };
}
