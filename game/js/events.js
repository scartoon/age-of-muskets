// What happens in the battle, passed on to whoever draws it, sounds it or shows it. The simulation only notes that it happened.
//   shot      a musket fired: { i, x, z, h, low, lag, gun }. Also all shots since the last tick together, as 'volley'
//   misfire   { i, x, z, pan }: pan, whether the priming flashed
//   cry       a man hit: { i, unit, x, z, part, hurt, how }, see js/sim/wounds.js
//   steel     a blow parried: { x, z }
//   clash     two bodies of men meet: { x, z }
//   impact    a horse or man runs into another: { i, kind, force, x, z }   dropped: a weapon struck from his hands. See js/impact/
//   word      a word of command: { unit, cmd, x, z }, see js/content/words.js
//   drum      the drum call for a charge: { x, z }
//   obey      a unit has received an order: { unit, order }
//   courier   a rider sets out: { x, z, rider }      fallen: { rider } he is shot down
//   rout      a unit breaks: { x, z }
//   over      the battle has ended
/** listeners: objects with on = { kind(event) }, called with 'this' as the listener. */
export function passOn(sim, listeners) {
  const shots = [],
    events = sim.events;
  sim.events = [];
  for (const e of events) {
    if (e.k === 'shot') shots.push(e);
    for (const l of listeners) l.on?.[e.k]?.call(l, e);
  }
  if (shots.length) for (const l of listeners) l.on?.volley?.call(l, shots);
}
