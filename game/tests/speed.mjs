// How long one tick of the battle takes, without drawing. At 30 ticks a second there are 33 ms for it, drawing not counted.
import { setSeed } from '../js/core/random.js';
import { Commander } from '../js/sim/commander.js';
import { Sim } from '../js/sim/sim.js';

for (const [copies, seconds] of [
  [10, 40],
  [25, 12],
]) {
  setSeed(5);
  const sim = new Sim({ copies }),
    times = [];
  sim.ai = [new Commander(1, 2), new Commander(0, 2)];
  for (let k = 0; k < (10 + seconds) * 30; k++) {
    const t = performance.now();
    sim.step(1 / 30);
    if (k >= 300) times.push(performance.now() - t); // the first ten seconds warm up
    sim.events.length = 0;
  }
  times.sort((a, b) => a - b);
  const at = part => times[Math.floor(times.length * part)].toFixed(1);
  console.log(`${sim.N} men: usually ${at(0.5)} ms a tick, slowest hundredth ${at(0.99)} ms`);
}
