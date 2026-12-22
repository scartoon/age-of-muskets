// Bayonets, the charge and the square.
import { hypot } from '../core/maths.js';

const intoBarrels = 'Bayonets go into the barrels. They cannot fire once fixed.';

export const charge = {
  group: 'move',
  key: 'c',
  picture: L => (L.length && L.every(u => u.T.mounted) ? 'horse' : 'pikelow'),
  period: 'Presentez la pique',
  name: 'Charge',
  hot: true,
  label: o => (o.target ? `charge ${o.target.short}` : 'charge'),
  tip: 'Close in and fight hand to hand. Double right-click an enemy, or point at it and press C. Cavalry and pikemen charge on a single right-click. Musketeers fix bayonets first and cannot fire after that. Works best on men who are shaken or have just fired.',
  // at the enemy under the pointer, or the next one clicked; twice takes the nearest in front
  aim: 'Click the enemy to charge. Press C again to charge the nearest in front.',
  warn: L => L.some(u => u.T.muskets) && intoBarrels,
  apply(sim, u, o) {
    const target = o.target && sim.up(o.target) ? o.target : sim.pick(u, 260, 1.2);
    if (!target) {
      u.status = 'No enemy to charge';
      return;
    }
    u.target = target;
    u.act = 'charge';
    u.chT = 0;
    if (u.T.muskets) {
      if (!u.bay) sim.word(u, 'bayonet');
      u.bayWant = 1;
    } else if (u.T.pikes) sim.word(u, 'pikes');
    sim.events.push({ k: 'drum', x: u.x, z: u.z, horse: !!u.T.mounted });
  },
};

export const bayonet = {
  group: 'bay',
  key: 'n',
  picture: 'bay',
  period: 'La bayonnette au canon',
  name: L => (L.length && L.every(u => u.bayWant) ? 'Remove bayonets' : 'Fix bayonets'),
  title: 'Fix or remove bayonets',
  label: o => (o.fix ? 'fix bayonets' : 'remove bayonets'),
  tip: 'These are plug bayonets: the handle goes into the barrel, so the men cannot fire while they are fixed. Fixing takes about 6 seconds, taking them out about 10.',
  takes: u => !!u.T.muskets,
  only: 'Only musketeers can take that order.',
  press(desk) {
    const fix = !desk
      .chosen()
      .filter(u => u.T.muskets)
      .every(u => u.bayWant);
    desk.send('bayonet', { fix });
  },
  warn: (L, o) => (o.fix ? intoBarrels : 'Removing the bayonets takes longer than fixing them.'),
  apply(sim, u, o) {
    if (u.act === 'melee' || u.act === 'charge' || (u.sq && u.sq.P)) return;
    u.bayWant = o.fix ? 1 : 0;
    if (o.fix && !u.bay) sim.word(u, 'bayonet');
  },
};

export const square = {
  group: 'move',
  key: 'r',
  picture: 'pikehorse',
  period: 'La pique à la cavalerie',
  name: L => (L.some(u => u.sq) ? 'Back into line' : 'Form square'),
  title: 'Square',
  label: 'form square',
  tip: 'The battalion forms a hollow square with a front on every side, so cavalry will not charge into it. It takes over half a minute, and cavalry that catch it halfway will break it. It cannot march. Press again to go back into line.',
  takes: u => !!u.T.infantry,
  only: 'Only foot can form square.',
  press(desk) {
    const L = desk.chosen().filter(u => u.T.infantry);
    if (!L.length) {
      desk.say(this.only);
      return;
    }
    if (L.some(u => u.sq)) {
      desk.send('line');
      return;
    }
    // the rest of the battalion comes too: its pikes or its musketeers, and the other wing
    const joins = u =>
      L.some(q => {
        const d = hypot(q.cx - u.cx, q.cz - u.cz);
        return q === u || (q.type !== u.type && d < 75) || (q.look === u.look && d < 130);
      });
    const all = desk.mine().filter(u => u.T.infantry && u.act !== 'melee' && joins(u)),
      sq = desk.sim.planSquare(all);
    if (!sq) return;
    desk.select(all);
    desk.send('square', { sq });
  },
  warn: (L, o) =>
    o.sq.P
      ? 'The whole battalion forms square around its pikes. It is helpless until the faces are closed.'
      : 'No pikes, so the bayonets must hold the horse off. These men cannot fire while they are fixed.',
  apply(sim, u, o) {
    sim.joinSquare(u, o.sq);
    if (u.T.pikes) sim.word(u, 'pikesHorse');
  },
};

/** Out of square. Not a button of its own: the square button turns into it. */
export const line = {
  group: 'move',
  label: 'back into line',
  takes: u => !!u.T.infantry,
  onlyInSquare: true,
  apply() {}, // leaving the square is already done for every order that moves a unit
};
