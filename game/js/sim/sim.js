// The battle. No graphics, sound or browser in here, so it can also be run and balanced from the command line.
import { abs, max, hypot, floor, exp } from '../core/maths.js';
import { random, rnd } from '../core/random.js';
import { F } from '../content/facts.js';
import { ST } from './states.js';
import { DRILLS } from './drills.js';
import { makeUnit, makeGeneral, spread } from './unit.js';
import { FLEURUS } from '../content/scenarios/fleurus.js';
import { Impact } from '../impact/index.js';
import { Space } from './space.js';
import { COURIERS } from '../content/rules.js';
import { SIM_PARTS } from './parts.js';
import { formation } from './formation.js';
import { square } from './square.js';
import { command } from './command.js';
import { morale } from './morale.js';
import { movement } from './movement.js';
import { fire } from './fire.js';
import { wounds } from './wounds.js';
import { smoke } from './smoke.js';
import { melee } from './melee.js';
import { men } from './men.js';

export class Sim {
  /** copies: each side's units that many times over, for the scale test. */
  constructor({ scenario = FLEURUS, copies = 1, instant = !COURIERS } = {}) {
    this.scenario = scenario;
    this.instant = instant;
    this.t = 0;
    this.seq = 0; // numbers the orders
    this.over = null;
    this.events = []; // what happened since the last tick, for drawing, sound and the screen: see js/events.js
    this.log = [];
    this.gaps = [];
    this.couriers = [];
    this.wind = { x: rnd(-1, 1) * 2.2, z: rnd(-0.6, 0.6) };
    if (abs(this.wind.x) < 0.7) this.wind.x = 0.7 * Math.sign(this.wind.x || 1);
    this.raise(copies);
    this.fallIn();
    this.space = new Space(this); // keeps friendly units off each other's ground
    this.generals = scenario.sides.map((s, side) => makeGeneral(s, side, scenario));
    this.startSmoke();
    this.startPress();
    this.impacts = new Impact(this, random); // the shock of a charge
    this.ai = [];
    for (const p of SIM_PARTS) p.begin?.(this);
  }

  /** The units, from the scenario. */
  raise(copies) {
    this.units = [];
    let n = 0;
    this.scenario.sides.forEach((s, side) => {
      for (let k = 0; k < copies; k++)
        for (const [index, d] of s.units.entries()) {
          const u = makeUnit(d, { s, side, index, id: this.units.length, from: n, scenario: this.scenario });
          if (copies > 1) spread(u, d, k); // further lines behind
          this.units.push(u);
          n += d.men;
        }
    });
    this.N = n;
  }

  /** What the simulation keeps for every man, by number: sim.x[i] and so on. Flat lists, because there may be 50,000 men. */
  makeLists() {
    // Named one by one on purpose. Adding them in a loop makes Chrome store the whole battle in a way that is half as fast.
    const n = this.N,
      real = () => new Float32Array(n),
      small = () => new Uint8Array(n); // 0 to 255, or yes and no
    // where he is, metres; the way he faces, radians; his speed
    this.x = real();
    this.z = real();
    this.h = real();
    this.v = real();
    // his unit, his place in it, and how far he stands off that place
    this.uid = new Uint16Array(n);
    this.file = new Uint16Array(n);
    this.rank = small();
    this.ox = real();
    this.oz = real();
    // what he is doing (states.js) and a clock for it
    this.st = small();
    this.t0 = real();
    // the movement he is going through (content/clips.js), and how far, in seconds
    this.clip = small();
    this.ct = real();
    // his own, fixed for the battle: looks, quickness, speed of loading
    this.seed = real();
    this.quick = real();
    this.rate = real();
    // his weapon: flintlock? loaded? still the first shot? loading from 0 to 1, shots fired, misfires in a row
    this.wp = small();
    this.loaded = small();
    this.first = small();
    this.prog = real();
    this.fired = small();
    this.snag = small();
    this.lag = real(); // from the flash in the pan to the shot
    this.kneel = small();
    this.bayOn = small();
    this.noArm = small(); // he has dropped it
    // hand to hand: his enemy, and the seconds to his next blow
    this.foe = new Int32Array(n).fill(-1);
    this.strike = real();
    // wounds, and being knocked down by a horse
    this.hurt = small();
    this.flinch = real();
    this.way = small(); // on his round when firing by ranks, see filing.js
    this.down = real();
    this.kx = real();
    this.kz = real();
    // his place in a square: where, which way, and 2 pikes, 1 muskets on a face, 0 inside
    this.sqx = real();
    this.sqz = real();
    this.sqh = real();
    this.ring = small();
  }

  /** Every man takes his place. */
  fallIn() {
    this.makeLists();
    for (const u of this.units)
      for (let j = 0; j < u.count; j++) {
        const i = u.from + j;
        this.uid[i] = u.id;
        this.seed[i] = random();
        this.quick[i] = random();
        this.wp[i] = random() < u.fusils ? 1 : 0;
        this.rate[i] = rnd(0.88, 1.22);
        this.file[i] = j % u.files;
        this.rank[i] = floor(j / u.files);
        this.ox[i] = (random() + random() - 1) * 0.17;
        this.oz[i] = (random() + random() - 1) * 0.24;
        this.loaded[i] = u.T.muskets ? 1 : 0;
        this.first[i] = 1;
        this.h[i] = u.h;
        this.ct[i] = random() * 4;
        const p = this.slot(u, i);
        this.x[i] = p.x;
        this.z[i] = p.z;
      }
  }

  say(text, side, kind = '') {
    this.log.push({ t: this.t, text, side, kind });
  }

  step(dt) {
    this.t += dt;
    if ((this.smokeT += dt) > 0.5) {
      this.driftSmoke(this.smokeT);
      this.smokeT = 0;
    }
    if ((this.hashT += dt) > 0.25) {
      this.hash();
      this.hashT = 0;
    }
    this.stepRiders(dt);
    while (this.gaps.length && this.gaps[0].at < this.t) this.closeUp(this.gaps.shift());
    for (const u of this.units) if (u.act !== 'gone') this.stepUnit(u, dt);
    this.space.step(dt);
    this.impacts.step(dt);
    for (const a of this.ai) a.think(this, dt);
    for (const p of SIM_PARTS) p.step?.(this, dt);
    if (!this.over) this.checkEnd();
  }

  checkEnd() {
    // an army gives up the field once under a quarter of its men still stand in formed units
    const alive = [0, 1].map(s => {
      let up = 0,
        all = 0;
      for (const u of this.units)
        if (u.side === s) {
          all += u.n0;
          if (this.up(u) && u.count > u.n0 * 0.2) up += u.count;
        }
      return up > all * 0.25 ? up : 0;
    });
    if (alive[0] && alive[1]) {
      this.endT = 0;
      return;
    }
    this.endT = this.endT || this.t;
    if (this.t - this.endT > 6) {
      this.over = { winner: alive[0] ? 0 : alive[1] ? 1 : -1, t: this.t };
      this.events.push({ k: 'over' });
    }
  }

  stepUnit(u, dt) {
    let n = 0,
      cx = 0,
      cz = 0,
      fit = 0,
      line = 0;
    for (let i = u.from, e = u.from + u.n0; i < e; i++) {
      if (this.st[i] >= ST.DEAD) continue;
      n++;
      cx += this.x[i];
      cz += this.z[i];
      if (this.rank[i] < (u.mode === 'roll' && DRILLS[u.drill].allRanks ? 9 : F.volleyRanks)) {
        line++;
        if (this.loaded[i]) fit++;
      }
    }
    u.count = n;
    if (!n) {
      if (u.act !== 'gone') u.act = 'gone';
      return;
    }
    u.cx = cx / n;
    u.cz = cz / n;
    u.frac = line ? fit / line : 0;
    u.line = line;
    if (u.sq) {
      let k = 0;
      for (let i = u.from; i < u.from + u.n0; i++)
        if (this.st[i] < ST.ROUT && hypot(this.x[i] - this.sqx[i], this.z[i] - this.sqz[i]) < 1.6) k++;
      u.inPlace = k / n;
    }
    u.lossRecent *= exp(-dt / 7);
    this.stepMorale(u, dt);
    if (u.act === 'rout') {
      u.x = u.cx;
      u.z = u.cz;
    } else if (u.T.step) u.T.step(this, u, dt);
    else if (u.act === 'melee') this.stepMelee(u, dt);
    else {
      this.stepMove(u, dt);
      this.stepBayonet(u, dt);
      if (u.T.muskets) this.stepFire(u, dt);
    }
    if (
      (u.lossSince || 0) > max(6, n * 0.06) &&
      this.t - u.lastDress > 9 &&
      u.act !== 'melee' &&
      u.act !== 'rout' &&
      !u.phase &&
      !u.sq &&
      (!u.filing || u.filing.stage === 'wait')
    )
      this.dress(u);
    this.stepMen(u, dt);
  }
}

Object.assign(Sim.prototype, formation, square, command, morale, movement, fire, wounds, smoke, melee, men);
