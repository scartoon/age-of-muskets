// A unit's state in a few plain words, for cards and the line of information.
import { max, round } from '../core/maths.js';

/** An enemy's or friend's name as part of a sentence. */
const whom = e =>
  e.short
    .replace(/^Pikes$/, 'the pikes')
    .replace(/^(Left|Right) wing$/, m => 'the ' + m.toLowerCase())
    .replace(/ squadron$/, ' sqn');

const reaiming = u => u.bay !== u.bayWant;

// The first line that fits is shown.
const STATES = [
  [u => u.T.person, u => (u.dest ? 'Riding' : 'Watching')],
  [u => u.act === 'rout', 'Running'],
  [u => u.act === 'gone' || !u.count, 'Off the field'],
  [u => u.T.state, (u, sim) => u.T.state(sim, u)],
  [u => u.act === 'melee', 'Hand to hand'],
  [u => u.sq, (u, sim) => (sim.ready(u.sq) > 0.8 ? 'In square' : 'Forming square')],
  [u => u.act === 'charge' && reaiming(u), 'Fixing bayonets'],
  [u => u.act === 'charge', u => 'Charging' + (u.target ? ' ' + whom(u.target) : '')],
  [u => u.phase === 1, 'Presenting'],
  [reaiming, u => (u.bayWant ? 'Fixing bayonets' : 'Removing bayonets')],
  [u => u.masked, 'Friends in the way'],
  [u => u.T.muskets && u.ammo < 0.5, 'Out of ammunition'],
  [u => u.T.muskets && u.aim && u.obsc > 0.8 && u.mode !== 'hold', 'Firing into smoke'],
  [u => u.dest && u.waits, u => 'Waiting for ' + whom(u.waits)],
  [u => u.dest && u.through, u => 'Passing ' + whom(u.through)],
  [u => u.act === 'attack' && u.target && u.dest, u => 'Closing on ' + whom(u.target)],
  [u => u.dest && u.act !== 'idle', u => (u.pace === 'walk' ? 'Marching' : 'Marching fast')],
  [u => u.T.muskets && u.frac < 0.9, 'Loading'],
  [u => u.bay, 'Bayonets fixed'],
  [u => u.levelled, 'Pikes levelled'],
];
export function stateOf(u, sim) {
  const [, words] = STATES.find(([fits]) => fits(u)) || [0, 'Standing'];
  return typeof words === 'function' ? words(u, sim) : words;
}

/** How a unit's nerve stands. It breaks at 19: see stepMorale in js/sim/morale.js. */
export const nerveOf = u =>
  u.act === 'rout' ? 'Running' : u.morale > 60 ? 'Steady' : u.morale > 40 ? 'Shaken' : 'Wavering';

/** What weighs on it. */
export function weightsOn(u) {
  const lost = 1 - u.count / u.n0,
    L = [];
  if (lost > 0.08) L.push(`${round(lost * 100)}% lost`);
  if (u.act === 'melee') L.push('hand to hand');
  if (u.fatigue > 0.35) L.push('tired');
  if (u.rallied) L.push('has run once');
  if (!u.near && u.morale < 60) L.push('general far off');
  return L.join(', ');
}

/** The enemy's numbers are only ever guessed at. */
export const about = n => max(10, round(n / 20) * 20);

export function describe(u, sim) {
  if (u.T.person) return `The general. Right-click to send them there. Men within ${u.T.steadies} metres are steadier.`;
  const why = weightsOn(u),
    going = u.target?.count && { charge: 'Charging', attack: 'Closing on' }[u.act];
  return [
    `${u.short}.`,
    going && `${going} ${u.target.name}.`,
    `${nerveOf(u)}${why ? ` (${why})` : ''}${u.near ? ', near the general' : ''}.`,
    u.T.muskets && `${round(u.fusils * 100)}% flintlocks, ${max(0, u.ammo).toFixed(0)} rounds a man.`,
    `${u.ranks} deep.`,
  ]
    .filter(Boolean)
    .join(' ');
}
export function describeFoe(u) {
  const how = u.act === 'rout' ? ', running' : u.sq ? ', in square' : u.bay ? ', bayonets fixed' : '';
  return `Enemy: ${u.name}. About ${about(u.count)} men${how}.`;
}
