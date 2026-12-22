// What the simulation knows about a unit, and about a general.
import { ARMS } from '../arms/index.js';
import { PERSON } from '../arms/person.js';
import { ARMIES, REGIMENTS } from '../content/armies.js';
import { PI, ceil, floor } from '../core/maths.js';
import { random } from '../core/random.js';

/** d: the unit as the scenario describes it. s: its side. from: the number of its first man. */
export function makeUnit(d, { s, side, index, id, from, scenario }) {
  const T = ARMS[d.type],
    army = ARMIES[s.army],
    regiment = REGIMENTS[d.regiment],
    front = side ? -1 : 1;
  if (!T || !army || !regiment) throw Error(`${d.name}: unknown arm, army or regiment`);
  return {
    // who they are
    id,
    index,
    side,
    name: d.name,
    short: d.short,
    type: d.type,
    T,
    regiment: d.regiment,
    grenadiers: !!d.grenadiers,
    language: regiment.language,
    look: d.look || regiment.look,
    colours: d.colours,
    // how they fight
    drill: d.drill || army.drill,
    guns: army.guns,
    reload: army.reload,
    ball: army.ball,
    rounds: army.rounds,
    fusils: d.fusils || 0,
    // men and formation
    n0: d.men,
    from,
    count: d.men,
    files: ceil(d.men / d.ranks),
    ranks: d.ranks,
    x: front * d.at, // the middle of the front rank
    z: -front * (scenario.gap / 2 + (d.back ?? (T.mounted ? 18 : 0))),
    h: side ? PI : 0,
    lag: 0,
    speed: 0,
    lastDress: 0,
    // orders: act is idle, move, attack, charge, square, melee, rout or gone
    act: 'idle',
    dest: null,
    pace: 'walk',
    target: null,
    tested: null,
    status: '',
    task: null, // what its officers are to do by themselves, see officers.js
    ease: 1, // below 1 it shortens its step to keep the line
    // fire: mode is hold, volley or roll
    mode: 'hold',
    range: 60,
    ammo: army.rounds,
    bay: 0,
    bayWant: 0,
    phase: 0,
    pt: 0,
    wait: 0,
    called: 0, // when "make ready" was shouted for the next volley
    cyc: 0,
    grp: 0,
    obsc: 0,
    aim: null,
    scan: random(),
    frac: 1,
    // nerve and losses
    base: d.steady,
    morale: d.steady,
    fatigue: 0,
    lossRecent: 0,
    lost: 0,
    kills: 0,
    rallied: 0,
    routT: 0,
    shaken: 0,
  };
}

/** Scale test: copy k of a side stands beside or behind the first. */
export function spread(u, d, k) {
  const front = u.side ? -1 : 1;
  u.x = front * (d.at * 0.72 + ((k % 3) - 1) * 330);
  u.z -= front * floor(k / 3) * 45;
}

/** The general is one person on the field, not a body of men, but can be selected and ordered about like a unit. */
export function makeGeneral(s, side, scenario) {
  const front = side ? -1 : 1;
  return {
    type: 'person',
    T: PERSON,
    side,
    name: ARMIES[s.army].general,
    short: 'General',
    x: 12 * front,
    z: -(scenario.gap / 2 + 85) * front,
    h: side ? PI : 0,
    v: 0,
    act: 'idle',
    count: 1,
    n0: 1,
    dest: null,
    spare: PERSON.couriers, // couriers waiting beside the general
    queue: [], // orders waiting to leave
  };
}
