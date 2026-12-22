// The battle's own dice. The same seed and the same orders always give the same battle, so a fault can be played again
// and a change to the code can be checked (tests/battles.mjs). Only the simulation may roll these. Drawing and sound use
// Math.random, because how often they roll depends on the frame rate.
let state = (Math.random() * 2 ** 32) | 0;
export function setSeed(seed) {
  state = seed | 0;
}
export function random() {
  state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
/** A random number from a to b. */
export const rnd = (a, b) => a + random() * (b - a);
