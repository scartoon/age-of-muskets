// How a unit keeps up a continuous fire ("rolling fire"). An army names its drill in content/armies.js.
//   turns(u)               how many groups take turns
//   next(u, turn)          which group fires on this turn
//   takesPart(sim,u,i,g)   whether man i belongs to group g
//   kneelBefore            the ranks in front of the firing one kneel to let it fire over them
//   standing               every man fires upright. Otherwise the front rank kneels and the second stoops
//   step(sim, u, dt)       instead of all the above: the drill moves the men itself
//   allRanks               men behind the third rank fire too, so they count as ready
import { F } from '../content/facts.js';
import { floor } from '../core/maths.js';
import { stepFiling } from './filing.js';

const PLATOONS = [0, 3, 1, 4, 2, 5]; // spread along the line, so that neighbours never fire together

export const DRILLS = {
  // French, the older form: rank after rank marches out, fires and files off to the rear.
  file: { step: stepFiling, standing: true, allRanks: true },
  // French, the form in Le Major Parfait (1686; Chandler, p. 116): nobody moves. The rear rank fires first over the kneeling ranks ahead, then the next, up to the front.
  ranks: {
    kneelBefore: true,
    standing: true,
    allRanks: true,
    turns: u => u.ranks,
    next: (u, turn) => u.ranks - 1 - turn,
    takesPart: (sim, u, i, g) => sim.rank[i] === g,
  },
  // Dutch and German: platoons along the line fire in turn, three ranks at once.
  platoon: {
    turns: () => PLATOONS.length,
    next: (u, turn) => PLATOONS[turn],
    takesPart: (sim, u, i, g) => floor((sim.file[i] * PLATOONS.length) / u.files) === g && sim.rank[i] < F.volleyRanks,
  },
};
