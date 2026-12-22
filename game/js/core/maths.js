// Small sums used everywhere. Nothing here knows about the game.
export const { sin, cos, abs, min, max, hypot, atan2, PI, floor, ceil, exp, round, sqrt } = Math;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
/** An angle brought back to between minus and plus half a turn. */
export const wrap = a => {
  a %= 2 * PI;
  return a > PI ? a - 2 * PI : a < -PI ? a + 2 * PI : a;
};
