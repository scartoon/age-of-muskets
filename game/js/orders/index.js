// Every order there is, in the order the buttons appear. The bar of buttons, the keys, the tooltips, the spoken answers,
// the couriers and the opposing commander all read this list. To add an order, write it in this folder and list it here.
//
//   group         a new order replaces a waiting one of the same group: move, fire, range, bay
//   apply(sim, u, o)      what happens when the unit receives it. 'o' carries what press() sent along
//   person(sim, g, o)     the same for the general in person. Left out, the general cannot be given it
//   takes(u), only        which units can take it, and what the player is told otherwise
//   label         how a courier or the log words it: text, or a function of the order and the side
//   leavesMelee, keepsSquare, onlyInSquare     see Sim.breakOff in js/sim/command.js
// Only for orders with a button (those with a tip):
//   key, name, title, tip, hot     name may be a function of the chosen units, tip a function of the side
//   picture       an engraving in img/, or a function of the chosen units; period: the words in Giffart's drill book, 1697
//   active(u, choice)     shows as pressed in
//   choices       several small buttons, each adding its own values to the order
//   press(desk)   what the button does, if not simply sending the order. 'desk' is in js/ui/desk.js
//   aim           the player must point at an enemy; the text says how
//   warn(units, o)        a word of caution once it is sent, or nothing
import { hold, volley, roll, range } from './fire.js';
import { charge, bayonet, square, line } from './steel.js';
import { move, attack, halt, back } from './move.js';

export const ORDERS = { hold, volley, roll, charge, bayonet, square, halt, back, range, move, attack, line };

for (const [id, def] of Object.entries(ORDERS)) {
  def.id = id;
  def.takes ??= u => !u.T.person;
}

/** Can this unit, or the general, be given the order? */
export const canTake = (id, u) => (u.T.person ? !!ORDERS[id].person : ORDERS[id].takes(u));

/** Makes an order ready to send: order('charge', { target }). */
export function order(id, data = {}, side = 0) {
  const def = ORDERS[id],
    o = { id, group: def.group, ...data };
  o.label = typeof def.label === 'function' ? def.label(o, side) : def.label;
  return o;
}
