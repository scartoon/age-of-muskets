// Plays fixed battles from fixed seeds and compares every man in them with the last recording. A change to the code that is not
// meant to change the battle must leave them all the same. When a change is meant, look at what happened, then record again.
//   node tests/battles.mjs            compare with tests/battles.json
//   node tests/battles.mjs record     write it anew
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { setSeed } from '../js/core/random.js';
import { order } from '../js/orders/index.js';
import { Commander } from '../js/sim/commander.js';
import { Sim } from '../js/sim/sim.js';

const FILE = new URL('battles.json', import.meta.url),
  TICK = 1 / 30,
  EVERY = 150, // ticks between two notes
  MEN = ['x', 'z', 'h', 'v', 'st', 'loaded', 'prog', 'clip', 'ct', 'foe', 'rank', 'file', 'bayOn', 'down', 'hurt'];

/** Plays one battle and returns a short mark for every five seconds, with how each unit ended. */
function play({ seed, seconds, options = {}, start, tick }) {
  setSeed(seed);
  const sim = new Sim(options),
    hash = createHash('sha1'),
    marks = [];
  sim.player = 0;
  start(sim);
  for (let k = 0; k < seconds * 30; k++) {
    tick?.(sim, k / 30);
    sim.step(TICK);
    sim.events.length = 0;
    if (k % EVERY < EVERY - 1) continue;
    for (const a of MEN) hash.update(Buffer.from(sim[a].buffer));
    hash.update(Buffer.from(sim.smoke.buffer));
    hash.update(JSON.stringify(sim.units.map(u => [u.x, u.z, u.h, u.morale, u.act, u.mode, u.ammo, u.count])));
    marks.push(hash.copy().digest('hex').slice(0, 8));
  }
  return { marks, end: sim.units.map(u => `${u.side ? 'Allied' : 'French'} ${u.name}: ${u.act}, ${u.count} left`) };
}

const commanders =
  (...waits) =>
  sim =>
    (sim.ai = waits.map((w, i) => new Commander(1 - i, w)));

/** Every order in turn, given by hand. */
function everyOrder(sim, t) {
  const mine = sim.units.filter(u => u.side === 0),
    foot = mine.filter(u => !u.T.mounted),
    guns = mine.filter(u => u.T.muskets),
    give = (units, id, data) => sim.issue(units, order(id, data)),
    at = (s, fn) => Math.abs(t - s) < 1e-6 && fn();
  at(2, () => give(guns, 'volley'));
  at(3, () => give(guns, 'range', { range: 100 }));
  at(4, () => give(mine, 'move', { each: u => ({ x: u.x, z: u.z + 90, h: 0, files: u.files, pace: 'quick' }) }));
  at(70, () => {
    const sq = sim.planSquare(foot);
    if (sq) give(foot, 'square', { sq });
  });
  at(130, () => give(mine, 'line'));
  at(160, () => give(guns, 'roll'));
  at(165, () => give([guns[0]], 'attack', { target: sim.units.find(u => u.side === 1 && u.T.muskets && u.count) }));
  at(200, () => give([guns[2]], 'bayonet', { fix: true }));
  at(225, () => give([guns[2]], 'bayonet', { fix: false }));
  at(230, () => give(mine.filter(u => u.T.mounted), 'charge')); // prettier-ignore
  at(250, () => give([guns[1]], 'back'));
  at(255, () => give([guns[1]], 'halt'));
  at(262, () => give([mine[1]], 'charge'));
}

const instant = { instant: true },
  riders = { instant: false },
  BATTLES = {
    'two commanders, 1': { seed: 1, seconds: 420, options: riders, start: commanders(16, 12) },
    'two commanders, 2': { seed: 2, seconds: 420, options: riders, start: commanders(16, 12) },
    'two commanders, instant orders': { seed: 11, seconds: 300, options: instant, start: commanders(5, 5) },
    '6,000 men': { seed: 21, seconds: 60, options: { copies: 3, ...riders }, start: commanders(5, 5) },
    'every order by courier': { seed: 31, seconds: 330, options: riders, start: commanders(30), tick: everyOrder },
    'every order, instant': { seed: 33, seconds: 330, options: instant, start: commanders(30), tick: everyOrder },
  };

const record = process.argv[2] === 'record',
  old = !record && existsSync(FILE) ? JSON.parse(readFileSync(FILE)) : {},
  now = {};
let changed = 0;
for (const [name, battle] of Object.entries(BATTLES)) {
  const { marks, end } = (now[name] = play(battle));
  if (record) {
    console.log(`recorded  ${name}`);
    continue;
  }
  const from = marks.findIndex((m, i) => m !== old[name]?.marks[i]);
  if (from < 0) console.log(`same      ${name}`);
  else {
    changed++;
    console.log(`DIFFERENT ${name}, from ${from * 5} to ${from * 5 + 5} s in`);
    end.forEach(
      (line, i) => line !== old[name]?.end[i] && console.log(`          ${line}   (was: ${old[name]?.end[i]})`),
    );
  }
}
if (record) writeFileSync(FILE, JSON.stringify(now, null, 1));
process.exitCode = changed ? 1 : 0;
