// Small helpers shared by the cannon modules.

export const { sin, cos, abs, min, max, hypot, atan2, PI, random, floor, exp, sqrt, log } = Math;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const wrap = a => {
  a %= 2 * PI;
  return a > PI ? a - 2 * PI : a < -PI ? a + 2 * PI : a;
};
export const rnd = (a, b) => a + random() * (b - a);
export const bell = () => sqrt(-2 * log(1 - random())) * cos(2 * PI * random());
// Soldier states, as ST in the simulation.
export const FORM = 0,
  MELEE = 3,
  DEAD = 5;
