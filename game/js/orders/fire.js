// When to fire, and from how far.
import { RANGES } from '../content/facts.js';

const muskets = u => !!u.T.muskets;
const only = 'Only musketeers can take that order.';

/** Every fire order also puts the bayonet away and ends a charge. */
function fireOrder(mode) {
  return (sim, u) => {
    u.mode = mode;
    if (mode === 'hold') sim.word(u, 'carry');
    u.called = 0; // 'make ready' is shouted just before the volley
    if (u.T.muskets) u.bayWant = 0;
    u.wait = 0;
    if (u.act === 'charge') {
      u.act = 'idle';
      u.dest = null;
    }
  };
}
const mustDraw = L => L.some(u => u.bayWant) && 'They must take the bayonets out of the barrels before they can fire.';

export const hold = {
  group: 'fire',
  key: 'h',
  picture: 'carry',
  period: 'Portez bien vos armes',
  name: 'Hold fire',
  label: 'hold your fire',
  tip: 'The men stay loaded and wait. Badly frightened men may fire without the order.',
  takes: muskets,
  only,
  active: u => u.mode === 'hold',
  apply: fireOrder('hold'),
};

export const volley = {
  group: 'fire',
  key: 'v',
  picture: 'fire',
  period: 'Tirez',
  name: 'Volley',
  label: 'fire by volley',
  tip: 'The front three ranks fire all at once, then the whole unit reloads, which takes about a minute. One hard blow, best saved for close range, but the unit is nearly helpless while it loads. Ranks further back cannot fire over the men in front. It fires again each time almost every man is ready.',
  takes: muskets,
  only,
  active: u => u.mode === 'volley',
  warn: mustDraw,
  apply: fireOrder('volley'),
};

export const roll = {
  group: 'fire',
  key: 'f',
  picture: 'aim',
  period: 'En joüe',
  name: 'Rolling fire',
  label: (o, side) => (side ? 'fire by platoons' : 'fire by ranks'),
  tip: side =>
    side
      ? 'Six platoons along the line fire in turn, so there are always some men loaded and the enemy gets no rest. Each burst is smaller than a volley. This was the Dutch way.'
      : 'One rank fires at a time. The ranks in front kneel, the rear rank fires over them and reloads, then the next one stands and fires. Nobody changes places, and there are always some men loaded and the enemy gets no rest. Each burst is smaller than a volley. This was the French way.',
  takes: muskets,
  only,
  active: u => u.mode === 'roll',
  warn: mustDraw,
  apply: fireOrder('roll'),
};

const RANGE_TIPS = {
  30: 'Wait until they are very close. The most hits, but you take their fire first and have no time for a second volley.',
  60: 'A middle course, about as far as aimed fire was thought to be worth it.',
  100: 'More time to reload before they reach you, but few balls hit at this distance and the smoke hides them sooner.',
};
/** One button for each distance: { range } goes with the order. */
export const range = {
  group: 'range',
  name: 'Open fire at',
  label: o => `open fire at ${o.range} m`,
  choices: RANGES.map(range => ({
    range,
    name: `${range} m`,
    title: `Open fire at ${range} metres`,
    tip: RANGE_TIPS[range],
  })),
  takes: muskets,
  only,
  active: (u, choice) => u.range === choice.range,
  apply(sim, u, o) {
    u.range = o.range;
  },
};
