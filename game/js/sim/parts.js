// Parts that plug into the battle without changing it: { begin(sim), step(sim, dt) }, both optional.
// begin runs once the men have fallen in, step at the end of every tick. A part must not need a browser, and rolls its dice
// from js/core/random.js. Add one by importing it here.
export const SIM_PARTS = [];
