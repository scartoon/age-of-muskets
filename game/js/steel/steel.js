// Hand to hand, seen close: who fights whom, where the two place themselves, who strikes, how the other wards it off, and what comes of it.
// The battle decides how many fall and who gives way (js/battle.js on the map); here every one of them falls to a blow that somebody
// was seen to strike. No man here can win or lose anything. The evidence, and what is ours, is in README.md.
import { C, CLIPS } from '../content/clips.js';
import { GUNS } from '../content/weapons.js';
import { abs, atan2, clamp, cos, exp, floor, hypot, max, min, sin, wrap } from '../core/maths.js';
import { handmade } from '../draw/kit.js';
import { ON_FOOT } from '../regiment/shapes.js';
import { LANDS, WARDS } from './clips.js';
import { pistol } from './pistol.js';
import { blow, radius, stand, Touch } from './touch.js';

const { random } = Math; // looks only
const PI = Math.PI;

export const STEEL = {
  // metres within which one looks for an enemy: horseman, man on foot, man on foot who has horsemen upon him
  finds: { horse: 10, men: 17, foot: 5, ridden: 3.4 },
  thirds: 0.2, // share of the riders who go for one who is fighting already
  widens: 1.2, // and how much farther a rider looks with every second of the fight, up to 20
  stuck: 1.2, // seconds in which a rider who cannot come to his enemy gives him up for a nearer one
  leash: { horse: 36, foot: 4.5 }, // metres that he follows him from his own place
  // where two riders have each other: to the right and ahead. Knee to knee would be 0.9
  beside: 1.25,
  ahead: 0.95,
  room: 3.3, // metres between two pairs of riders, if there is room at the sides
  back: 1.5, // metres that those riders hold back who have no enemy
  // metres between two on foot who watch each other: neither can be reached without a step forward
  apart: { bayonet: 2.55, sword: 2.35, club: 2.45, wrestle: 0.84 },
  rest: { foot: [0.5, 2.9], horse: [0.3, 1.7] }, // seconds between two blows of one man
  menaces: 0.3, // share of the times when he only stamps and half thrusts
  steps: { foot: 1.5, horse: 1.6 }, // metres a second at which he comes in for a blow
  comes: 1.8, // seconds that he tries to come near enough for the blow he has in mind
  holds: 0.1, // seconds that a weapon stays where it has struck
  grazes: { point: 0.14, edge: 0.2 }, // metres past the skin at which a blow still counts: coat, arms and the brim of the hat
  answers: 0.5, // share of the wards that are followed by a blow at once
  spreads: 7, // seconds over which the battle's losses are shared out among the blows
  late: 14, // and after which the next blow kills in any case
  pistols: [0.06, 0.14], // share of French and Allied riders who still have a shot for the fight
  saves: 14, // seconds of the fight over which these shots are spread, so that the smoke does not hide the swords
  wrestles: 0.07, // share of the blows with the bayonet that end breast to breast
  points: [0.4, 0.22], // share of thrusts among the riders' blows, French and Allied
  drives: 0.35, // metres a second that the beaten side is pushed back
  loose: 0.7, // share of the riders cut down whose horse is unhurt
  swords: 0.6, // share of the men without a bayonet who draw the sword, the others turn the musket round
};
// The movements of men and of riders are two lists, each counted from 0: a table by number is always for one of them.
const seconds = o => ['foot', 'horse'].map(k => CLIPS[k].map(c => o[c.name])),
  AT = seconds(LANDS), // [on horseback?][movement]
  WARD = seconds(WARDS),
  RISES = { [C.knockBack]: C.riseBack, [C.knockFront]: C.riseFront, [C.knockSide]: C.riseBack },
  LOW = new Set([C.knockBack, C.knockFront, C.knockSide, C.riseBack, C.riseFront]),
  POINT = new Set([C.thrust, C.thrustHigh, C.thrustLow, C.thrustUp, C.swordThrust, C.stabDown]),
  THRUSTS = [C.thrust, C.thrust, C.thrustHigh, C.thrustLow],
  CLUBS = new Set([C.club, C.clubSide, C.buttStroke]),
  DIES = new Set([C.dieBack, C.dieFront, C.dieSide, C.dieKnees, C.dieDrop]),
  down = (s, i) => s.foot && LOW.has(s.steel.act[i]), // he lies on the ground
  grips = (s, i) => s.foot && s.steel.act[i] === C.wrestle,
  STEPS = [
    [C.guard, C.guardStep, C.chargeRun],
    [C.swordGuard, C.swordStep, C.swordStep],
    [C.clubGuard, C.clubStep, C.clubStep],
  ],
  one = (...list) => C[list[floor(random() * list.length)]],
  rest = foot => {
    const [a, b] = STEEL.rest[foot ? 'foot' : 'horse'];
    return a + (b - a) * random() ** 1.5;
  };
const ARM = { bayonet: 0, sword: 1, club: 2 },
  REACH = [STEEL.apart.bayonet, STEEL.apart.sword, STEEL.apart.club];

export class Steel {
  constructor(troops) {
    this.troops = troops;
    this.touch = new Touch(troops.men);
    this.sword = troops.men.tool(handmade(ON_FOOT.sword()), 600);
    this.pistol = troops.men.tool(handmade(pistol()), 200, 'horse');
  }

  muster(s) {
    const n = s.seed.length;
    s.steel = {
      on: false,
      since: 0,
      foes: [],
      owes: 0, // men the battle has taken, who have not fallen yet
      owed: 0, // since when
      blows: 0, // how many strike at this unit just now
      who: new Array(n).fill(null), // the unit of his enemy
      rival: new Int32Array(n).fill(-1), // and which man of it
      pair: new Array(n).fill(null), // both of them, if each has the other
      met: new Uint8Array(n), // how many have chosen him
      act: new Int16Array(n).fill(-1), // the blow or ward he is in
      at: new Float32Array(n), // seconds into it
      done: new Uint8Array(n), // 1 the other has been warned, 2 it has arrived
      ends: new Uint8Array(n), // how it will end: see begin()
      plan: new Int16Array(n).fill(-1), // the blow he means to give, and is coming nearer for
      tries: new Float32Array(n), // seconds since he has meant to
      to: new Array(n).fill(null), // where his weapon will be when it arrives: Touch.reach()
      mark: new Array(n).fill(null), // the place he strikes at, if the other is no longer there
      hold: new Float32Array(n), // seconds that his weapon still stays where it struck
      slow: new Float32Array(n), // how softly he goes over into the next movement
      hurt: new Int16Array(n).fill(-1), // the blow that struck him last
      next: new Float32Array(n), // seconds until he may strike again
      seek: new Float32Array(n),
      stuck: new Float32Array(n),
      way: new Float32Array(n),
      eye: new Float32Array(n), // seconds until he looks again who else is near: wary()
      back: new Float32Array(n), // metres that he must go back from him
      from: new Float32Array(n), // and in which direction he is
      arm: new Uint8Array(n),
      drawn: new Uint8Array(n), // he has the sword in his hand, and has let go of the musket
      shot: new Uint8Array(n),
      out: new Uint8Array(n), // he has fallen
    };
  }

  /** Once a picture for each unit. */
  watch(s, dt) {
    const { u, steel: st } = s,
      { near, t } = this.troops,
      foes = [];
    if (u.state !== 'broken' && !u.fall)
      for (const o of near.values()) {
        if (o.u.side === u.side || !o.steel) continue;
        const d = hypot(o.x - s.x, o.z - s.z),
          wide = (o.u.w + u.w) / 2 + 12;
        if (d > wide) continue;
        const mine = u.state === 'melee',
          his = o.u.state === 'melee';
        if (
          mine &&
          (u.against === o.u || (!u.against && !s.foot) || (his && d < 45)) &&
          (o.u.state !== 'broken' || !s.foot)
        )
          foes.push(o); // prettier-ignore
        else if (!mine && s.foot && !o.foot && his && !o.u.fall) foes.push(o); // horsemen are upon them
      }
    const on = foes.length > 0;
    if (on && !st.on) {
      st.since = t;
      const bay = s.foot && this.troops.set.bayonets(u);
      for (let i = 0; i < st.arm.length; i++) {
        st.next[i] = 0.7 * random();
        st.seek[i] = 0.4 * random();
        st.shot[i] = random() < STEEL.pistols[u.side] ? 1 : 0;
        const own = bay || s.bay[i] ? ARM.bayonet : (s.seed[i] * 577) % 1 < STEEL.swords ? ARM.sword : ARM.club;
        st.arm[i] = u.state === 'melee' || own === ARM.bayonet ? own : ARM.club; // those who load are taken as they stand
      }
    }
    if (!on && st.on) for (const i of s.grid) if (i >= 0) this.drop(s, i);
    if (!on && st.on) st.drawn.fill(0);
    st.on = on;
    st.foes = foes;
    st.blows = 0;
    for (const i of s.grid) if (i >= 0 && st.met[i]) st.blows++;
    // those who have not been struck down by the time the fight is over
    if (st.owes > 0 && dt > 0 && !on && random() < dt * 3) this.pay(s, -1);
  }

  /** The battle has taken n men of a unit at blows: they are struck down one after another. */
  owe(s, n) {
    const { steel: st } = s;
    if (!st.on || !st.blows) return false;
    if (!st.owes) st.owed = this.troops.t;
    st.owes += n;
    return true;
  }

  pay(s, q) {
    s.steel.owes--;
    s.steel.owed = this.troops.t;
    this.troops.fall(s, q);
  }

  // ---------- whom ----------
  alive(s, i) {
    const o = s.steel.who[i],
      j = s.steel.rival[i];
    return !!o && j >= 0 && !o.steel.out[j] && this.troops.near.get(o.u) === o;
  }

  drop(s, i) {
    const { steel: st } = s,
      o = st.who[i],
      j = st.rival[i],
      p = st.pair[i];
    if (o && j >= 0 && o.steel.met[j]) o.steel.met[j]--;
    st.rival[i] = -1;
    st.who[i] = st.pair[i] = null;
    if (grips(s, i)) st.act[i] = -1;
    if (p && o && o.steel.pair[j] === p) {
      o.steel.pair[j] = null;
      if (grips(o, j)) o.steel.act[j] = -1;
    }
  }

  take(s, i, o, j) {
    if (s.steel.rival[i] >= 0) this.drop(s, i);
    s.steel.who[i] = o;
    s.steel.rival[i] = j;
    o.steel.met[j]++;
    if (s.foot && s.steel.arm[i] === ARM.sword && !s.steel.drawn[i]) {
      s.steel.drawn[i] = 1;
      this.does(s, i, C.swordDraw);
    }
    s.steel.way[i] = atan2(o.px[j] - s.px[i], o.pz[j] - s.pz[i]);
  }

  find(s, i) {
    const { steel: st, foot } = s,
      x = s.px[i],
      z = s.pz[i];
    let best = 1e9,
      who = null,
      j = -1;
    for (const o of st.foes) {
      const R = foot
          ? o.foot
            ? STEEL.finds.foot
            : STEEL.finds.ridden
          : o.foot
            ? STEEL.finds.men
            : min(20, STEEL.finds.horse + STEEL.widens * (this.troops.t - st.since)),
        runs = o.u.state === 'broken',
        most = foot && !o.foot ? 4 : !foot && !o.foot && (s.seed[i] * 53) % 1 > STEEL.thirds && !runs ? 1 : 2;
      for (let q = 0; q < o.grid.length; q++) {
        const k = o.grid[q];
        // no horse goes on to a pike, nor to those who stand beside one
        if (k < 0 || (!foot && o.pike && [-2, -1, 0, 1, 2].some(a => o.pike[o.grid[q + a]]))) continue;
        const d = (o.px[k] - x) ** 2 + (o.pz[k] - z) ** 2;
        if (d > R * R || o.steel.met[k] >= most + (o.steel.rival[k] >= 0 && !o.steel.pair[k] ? 1 : 0)) continue;
        // rather one who is free, and rather one before him than behind
        const m = o.steel.met[k],
          side = foot ? 0 : abs(wrap(atan2(o.px[k] - x, o.pz[k] - z) - s.ph[i])) * 5,
          cost = d + m * (foot ? 3 : 45) + side + (runs ? 12 : 0) + (foot && o.pike?.[k] ? 2 : 0);
        if (cost < best) [best, who, j] = [cost, o, k];
      }
    }
    if (!who || (foot && this.covered(s, i, who.px[j], who.pz[j]))) return;
    this.take(s, i, who, j);
    const f = who.steel;
    if (who.foot !== foot || who.u.state === 'broken' || !f.on || f.pair[j] || who.pike?.[j]) return;
    this.take(who, j, s, i);
    const p = {
      a: s,
      x: (x + who.px[j]) / 2,
      z: (z + who.pz[j]) / 2,
      // riders pass each other on the right hand: each has the other on his sword side
      h: foot ? st.way[i] : wrap(st.way[i] + Math.atan(STEEL.beside / STEEL.ahead)),
      spin: 0,
      turns: 0,
      grip: 0,
      beat: random() * 6,
    };
    st.pair[i] = f.pair[j] = p;
  }

  /** Does a comrade stand between him and that place? Then he waits for his turn, and does not strike over his shoulder. */
  covered(s, i, x, z) {
    const dx = x - s.px[i],
      dz = z - s.pz[i],
      l = hypot(dx, dz);
    if (l < 0.5) return false;
    for (const k of s.grid) {
      if (k < 0 || k === i) continue;
      const ax = s.px[k] - s.px[i],
        az = s.pz[k] - s.pz[i],
        on = (ax * dx + az * dz) / l;
      if (on > 0.25 && on < l && abs(ax * dz - az * dx) / l < 0.42) return true;
    }
    return false;
  }

  // ---------- where ----------
  /** One step of a man who fights. Returns false if he goes by the ranks like the others. home: his place. */
  leads(s, i, q, dt) {
    const { steel: st, foot } = s;
    if (down(s, i)) return true;
    if (!st.on || s.pike?.[i]) return false;
    if (!(dt > 0)) return st.rival[i] >= 0;
    if (this.strikes(s, i) && st.to[i] && this.alive(s, i)) return this.goesIn(s, i, dt);
    if (st.hold[i] > 0) return true; // his weapon is in the other man, or on him
    const home = this.troops.place(s, q);
    if (st.rival[i] >= 0) {
      const o = st.who[i],
        far = !this.alive(s, i) || hypot(o.px[st.rival[i]] - home[0], o.pz[st.rival[i]] - home[1]) > (foot ? STEEL.leash.foot + this.on(s) : STEEL.leash.horse); // prettier-ignore
      if (far) this.drop(s, i);
    }
    if (st.rival[i] < 0) {
      st.seek[i] -= dt;
      if (st.seek[i] < 0 && (!foot || q < s.files * 3 || s.brace || s.box)) {
        st.seek[i] = 0.25 + 0.4 * random();
        this.find(s, i);
      }
      if (st.rival[i] < 0) return !foot && this.waits(s, i, home, dt);
    } else if (!st.pair[i] && (st.seek[i] -= dt) < 0) {
      st.seek[i] = 1 + random();
      if (random() < 0.5) this.find(s, i); // one who has nobody to himself looks about for a better
      if (st.rival[i] < 0) return false;
    }
    const o = st.who[i],
      j = st.rival[i],
      p = st.pair[i],
      x = s.px[i],
      z = s.pz[i],
      fx = o.px[j],
      fz = o.pz[j],
      to = atan2(fx - x, fz - z),
      gap = hypot(fx - x, fz - z);
    if (!foot && !(o.foot && this.shuns(s, o))) {
      st.stuck[i] = gap > 2.6 && s.v[i] < 0.7 ? st.stuck[i] + dt : 0;
      if (st.stuck[i] > STEEL.stuck * (o.foot ? 2 : 1) && !this.strikes(s, i)) {
        st.stuck[i] = 0;
        this.drop(s, i);
        this.find(s, i);
        return true;
      }
    }
    let tx, tz, h, top;
    if (p) {
      if (p.a === s) this.turns(p, s, i, o, j, dt);
      const k = p.a === s ? -0.5 : 0.5;
      if (foot) {
        const l = p.grip > 0 ? STEEL.apart.wrestle : (REACH[st.arm[i]] + REACH[o.steel.arm[j]]) / 2 + 0.2 * sin(p.beat * 1.7); // prettier-ignore
        h = to;
        if (st.plan[i] >= 0) {
          const { gap: g, aside } = this.stands(s, i, o, st.plan[i]);
          tx = fx - sin(to) * (g + 0.06);
          tz = fz - cos(to) * (g + 0.06);
          h = to - aside;
        } else if ((o.steel.plan[j] >= 0 || this.strikes(o, j)) && !p.grip) {
          // the other comes on: he stands to receive him
          tx = x;
          tz = z;
        } else {
          tx = p.x + sin(p.h) * l * k;
          tz = p.z + cos(p.h) * l * k;
        }
      } else {
        // as far apart as the blow needs that one of them has in mind
        const clip = st.plan[i] >= 0 ? st.plan[i] : o.steel.plan[j],
          [a, b] = BESIDE[clip] ?? [STEEL.beside, STEEL.ahead];
        tx = p.x + (-cos(p.h) * a + sin(p.h) * b) * k;
        tz = p.z + (sin(p.h) * a + cos(p.h) * b) * k;
        h = p.a === s ? p.h : p.h + PI;
      }
    } else if (foot) {
      if (o.foot) {
        // two upon one: he comes from the side
        const a = to + (st.met[i] ? 0 : i % 2 ? 0.5 : -0.5) * min(1, gap / 2) * (st.plan[i] < 0 ? 1 : 0),
          l = st.plan[i] >= 0 ? this.stands(s, i, o, st.plan[i]).gap + 0.06 : REACH[st.arm[i]];
        tx = fx - sin(a) * l;
        tz = fz - cos(a) * l;
      } else {
        // beside the horse, out of the way of its breast and its heels
        const l = st.plan[i] >= 0 ? this.stands(s, i, o, st.plan[i]).gap + 0.06 : 2.5,
          b = wrap(to + PI - o.ph[j]),
          g = o.ph[j] + (b < 0 ? -1 : 1) * clamp(abs(b), 1.05, 2.1),
          waits = o.steel.rival[j] === i && o.steel.who[j] === s && (o.steel.plan[j] >= 0 || this.strikes(o, j));
        // he who is struck at from the saddle stands and looks to his ward
        tx = waits ? x : fx + sin(g) * l;
        tz = waits ? z : fz + cos(g) * l;
      }
      h = to;
    } else if (o.foot) {
      if (this.shuns(s, o)) {
        // the horses will not go on to the points: they stop short, rear and turn aside
        const l = 3.2 + 0.7 * ((s.seed[i] * 91) % 1);
        tx = fx - sin(st.way[i]) * l;
        tz = fz - cos(st.way[i]) * l;
        h = st.way[i] + (i % 2 ? 1 : -1) * (0.75 + 0.3 * sin(this.troops.t * 0.8 + i));
      } else {
        // he rides past with the man on his sword hand
        h = st.way[i] + 0.6;
        tx = fx + cos(h) * 1.02 - sin(h) * 0.75;
        tz = fz - sin(h) * 1.02 - cos(h) * 0.75;
      }
    } else {
      // a third man: "gaining of the crouper", behind him and on his bridle hand
      const g = o.ph[j];
      tx = fx + cos(g) * 1.2 - sin(g) * 1.35;
      tz = fz - sin(g) * 1.2 - cos(g) * 1.35;
      h = g;
    }
    this.wary(s, i, dt);
    if (st.rival[i] < 0) return true;
    if (st.plan[i] < 0 || !foot) {
      if (st.back[i] > 0) {
        // a horse that has the points before it cares for nothing else
        const l = foot ? st.back[i] : st.back[i] + 0.6;
        tx = (foot ? tx : x) - sin(st.from[i]) * l;
        tz = (foot ? tz : z) - cos(st.from[i]) * l;
      }
    }
    const dx = tx - x,
      dz = tz - z,
      d = hypot(dx, dz),
      // the speed of the charge is spent in the first seconds
      rush = foot ? 0 : 5 * exp(-(this.troops.t - st.since) / 1.5),
      runs = o.u.state === 'broken' && !foot;
    top = foot ? (d > 2 ? 2.6 : STEEL.steps.foot) : runs ? 5.5 : 2.5 + rush;
    if (st.act[i] >= 0 && !runs) top *= foot ? 0.5 : 0.7;
    // he does not shift his feet for a hand's breadth
    const still = foot && st.plan[i] < 0 && s.v[i] < 0.2 ? 0.2 : 0.06,
      go = min(d, min(top, 0.25 + d * (foot ? 2.6 : 1.5)) * dt) * (d < still ? 0 : 1);
    if (d > 0.001) {
      s.px[i] += (dx / d) * go;
      s.pz[i] += (dz / d) * go;
    }
    if (!foot && d > 2.4) h = atan2(dx, dz);
    s.ph[i] += clamp(wrap(h - s.ph[i]), -1, 1) * min(1, dt * (foot ? 7 : 2.6));
    s.off[i] = 0.3;
    if (d > s.late) s.late = min(150, d);
    if (!foot && s.v[i] > 2.6) this.tramples(s, i);
    // he looks at nobody else
    const m = s.mind,
      now = this.troops.t - m.t0;
    m.toLook[i] = clamp(wrap(to - s.ph[i]), -1.2, 1.2);
    m.toDown[i] = o.foot === foot ? 0 : foot ? -0.3 : 0.28;
    m.next[i] = now + 0.4;
    return true;
  }

  /** Who else is so near that his weapon would be in him, or whose pike reaches this far? He keeps off. */
  wary(s, i, dt) {
    const { steel: st, foot } = s;
    if ((st.eye[i] -= dt) > 0) return;
    st.eye[i] = 0.2 + 0.1 * random();
    st.back[i] = 0;
    const x = s.px[i],
      z = s.pz[i],
      r = st.who[i];
    if (foot && r && !st.pair[i] && st.act[i] < 0 && this.covered(s, i, r.px[st.rival[i]], r.pz[st.rival[i]])) {
      this.drop(s, i);
      return;
    }
    let near = 0;
    for (const o of st.foes) {
      if (foot && !o.foot) continue;
      if (!foot && !o.foot) continue;
      const bay = !foot && this.troops.set.bayonets(o.u);
      for (const k of o.grid) {
        if (k < 0 || (k === st.rival[i] && o === st.who[i])) continue;
        const dx = o.px[k] - x,
          dz = o.pz[k] - z,
          q = dx * dx + dz * dz;
        if (foot) {
          if (q > 3.61) continue;
          const d = Math.sqrt(q),
            h = atan2(dx, dz);
          if (abs(wrap(h - s.ph[i])) > 0.7 || 1.9 - d < near) continue;
          [near, st.from[i]] = [1.9 - d, h];
        } else if (q < 21 && (bay || o.pike?.[k])) {
          const h = o.ph[k],
            on = -dx * sin(h) - dz * cos(h),
            aside = -dx * cos(h) + dz * sin(h),
            [far, wide] = o.pike?.[k] ? [4.4, 1.4] : [2.5, 0.7],
            d = Math.sqrt(q);
          if (o.pike?.[k] && 1.7 - d > near) {
            // he is in among them already: out, whichever way
            [near, st.from[i]] = [1.7 - d, atan2(dx, dz)];
            continue;
          }
          if (on < 0.3 || abs(aside) > wide || far - on < near) continue;
          [near, st.from[i]] = [far - on, h + PI];
        }
      }
    }
    st.back[i] = near;
  }

  /** Where he must stand for this blow at man o: { gap, aside }, see stand(). */
  stands(s, i, o, clip) {
    const b = blow(s.foot, clip, o.foot);
    if (!b) return { gap: 1.8, aside: 0 };
    const { steel: st } = s;
    if (st.to[i]?.clip !== clip) st.to[i] = Object.assign(this.touch.reach(s, i, clip), { clip });
    // a blow that is warded off is stopped before the skin, and one that misses falls short
    return stand(st.to[i], radius(b[1]), this.strikes(s, i) && st.ends[i] < 2 ? (st.ends[i] ? -0.08 : -0.24) : b[2]);
  }

  /** In the middle of a blow: he moves so that the weapon is where the other man is at the moment when it arrives. */
  goesIn(s, i, dt) {
    const { steel: st, foot } = s,
      o = st.who[i],
      j = st.rival[i],
      clip = st.act[i],
      b = blow(foot, clip, o.foot);
    // one who steps back is missed: the blow goes where he was
    const at = st.mark[i] ?? this.touch.part(o, j, b[1]),
      { gap, aside } = this.stands(s, i, o, clip),
      to = atan2(at.x - s.px[i], at.z - s.pz[i]),
      left = max(dt, AT[+!foot][clip] - st.at[i]),
      // a man turns to the blow; a horse goes on as it stands, and only he who sits on it moves with it
      h = foot ? to - aside : s.ph[i] + clamp(wrap(to - aside - s.ph[i]), -0.8 * dt, 0.8 * dt),
      dx = at.x - sin(h + aside) * gap - s.px[i],
      dz = at.z - cos(h + aside) * gap - s.pz[i],
      d = hypot(dx, dz),
      go = min(d, (d / left) * dt, (foot ? 2.4 : 2.8) * dt);
    if (st.ends[i] === 0 && st.done[i] > 0 && !st.mark[i]) st.mark[i] = at;
    if (d > 0.001) {
      s.px[i] += (dx / d) * go;
      s.pz[i] += (dz / d) * go;
    }
    s.ph[i] += wrap(h - s.ph[i]) * (foot ? min(1, dt / left) : 1);
    s.off[i] = 0.3;
    s.mind.toLook[i] = clamp(wrap(to - s.ph[i]), -1.2, 1.2);
    return true;
  }

  /** A rider without an enemy keeps out of the crowd, behind his own, until one comes free. */
  waits(s, i, home, dt) {
    const tx = home[0] - sin(s.h) * STEEL.back,
      tz = home[1] - cos(s.h) * STEEL.back,
      dx = tx - s.px[i],
      dz = tz - s.pz[i],
      d = hypot(dx, dz),
      go = d < 1.2 ? 0 : min(d, min(2, d * 0.6) * dt);
    this.wary(s, i, dt);
    if (s.steel.back[i] > 0) {
      const l = min(2, 0.4 + s.steel.back[i]) * dt;
      s.px[i] -= sin(s.steel.from[i]) * l;
      s.pz[i] -= cos(s.steel.from[i]) * l;
    } else if (go) {
      s.px[i] += (dx / d) * go;
      s.pz[i] += (dz / d) * go;
    }
    s.ph[i] += clamp(wrap(s.h - s.ph[i]), -1, 1) * min(1, dt * 1.5);
    s.off[i] = 0.7;
    return true;
  }

  /** How far the whole unit goes forward to meet the other: Troops.contact(). */
  on(s) {
    return s.u.state === 'melee' ? 6 : 0;
  }

  /** The nearest enemy of somebody at x, z: { d, h, o, j }, or null. */
  nearest(s, x, z, R) {
    let best = R * R,
      who = null;
    for (const o of s.steel.foes)
      for (const j of o.grid) {
        if (j < 0) continue;
        const d = (o.px[j] - x) ** 2 + (o.pz[j] - z) ** 2;
        if (d < best) [best, who] = [d, { o, j }];
      }
    return who && { ...who, d: Math.sqrt(best), h: atan2(who.o.px[who.j] - x, who.o.pz[who.j] - z) };
  }

  /** An officer or sergeant: he fights whoever comes to him, and cheers the others on. Returns [movement, rate], or null. */
  leader(s, p, dt) {
    if (!s.steel.on || p.v > 2.1 || p.flag || !['officer', 'sergeant'].includes(p.kind)) return null;
    p.eyes = (p.eyes ?? random()) - dt;
    if (p.eyes < 0) {
      p.eyes = 0.4;
      p.foe = this.nearest(s, p.x, p.z, 8);
    }
    if (!p.foe) return null;
    p.h += wrap(p.foe.h - p.h) * min(1, dt * 6);
    return p.foe.d < 3.4 ? [C.armFight, 0.9 + 0.2 * p.seed] : p.v > 0.25 ? null : [C.armUrge, 0.9 + 0.2 * p.seed];
  }

  /** A pike has been thrust home: it reaches four metres. */
  pricks(s, i) {
    const h = s.ph[i],
      e = this.nearest(s, s.px[i] + sin(h) * 3.2, s.pz[i] + cos(h) * 3.2, 1.1);
    if (!e) return;
    const { o, j } = e;
    if (o.steel.owes > 0) return this.kills(o, j);
    this.sounds('thud', o, j);
    if (random() < 0.5 || down(o, j) || o.pike?.[j]) return;
    this.does(o, j, o.foot ? C.stagger : C.hFaceCut);
  }

  /** Two who have each other: they circle, each trying to come behind the other, and the beaten side gives ground. */
  turns(p, s, i, o, j, dt) {
    p.beat += dt * (0.7 + ((s.seed[i] * 37) % 1));
    p.turns -= dt;
    if (p.turns < 0) {
      const lively = random();
      p.turns = 0.6 + 1.6 * random();
      p.spin = s.foot ? (random() - 0.5) * 0.7 : -(lively < 0.45 ? 0.08 + 0.2 * random() : 0.7 + 0.8 * random());
    }
    p.h = wrap(p.h + p.spin * dt);
    if (!s.foot) {
      // as they really stand to each other, if the crowd has turned them
      const is = atan2(o.px[j] - s.px[i], o.pz[j] - s.pz[i]) + Math.atan(STEEL.beside / STEEL.ahead);
      p.h = wrap(p.h + clamp(wrap(is - p.h), -1, 1) * min(1, dt * 1.5));
    }
    if (p.grip > 0 && (p.grip -= dt) <= 0) this.parts(s, i, o, j);
    // neither stands where the crowd will not let him
    const k = min(1, dt * 1.6),
      mx = (s.px[i] + o.px[j]) / 2,
      mz = (s.pz[i] + o.pz[j]) / 2;
    p.x += (mx - p.x) * k;
    p.z += (mz - p.z) * k;
    if (!s.foot)
      for (const w of s.steel.pair) {
        if (!w || w === p) continue;
        const ax = p.x - w.x,
          az = p.z - w.z,
          d = ax * ax + az * az;
        if (d > STEEL.room ** 2 || d < 1e-4) continue;
        const l = (1.1 * dt * (1 - Math.sqrt(d) / STEEL.room)) / Math.sqrt(d);
        p.x += ax * l;
        p.z += az * l;
      }
    const b = (o.u.beaten ? 1 : 0) - (s.u.beaten ? 1 : 0);
    if (b) {
      const w = atan2(o.x - s.x, o.z - s.z);
      p.x += sin(w) * b * STEEL.drives * dt;
      p.z += cos(w) * b * STEEL.drives * dt;
    }
  }

  /** Do these horses refuse? Foot that keeps its order is not ridden down. */
  shuns(s, o) {
    return !!s.u.beaten && o.u.state !== 'broken';
  }

  /** A horse at speed throws down whoever is before its breast. */
  tramples(s, i) {
    const x = s.px[i] + sin(s.ph[i]) * 1.2,
      z = s.pz[i] + cos(s.ph[i]) * 1.2;
    for (const o of s.steel.foes) {
      if (!o.foot || this.shuns(s, o)) continue;
      for (const j of o.grid) {
        if (j < 0 || (o.px[j] - x) ** 2 + (o.pz[j] - z) ** 2 > 0.65 || down(o, j) || o.pike?.[j]) continue;
        const a = wrap(s.ph[i] - o.ph[j]); // 0: from behind
        this.does(o, j, abs(a) < 0.9 ? C.knockFront : abs(a) > 2 ? C.knockBack : C.knockSide);
        this.sounds('thud', o, j);
        if (o.steel.owes > 0 && random() < 0.35) this.kills(o, j);
      }
    }
  }

  // ---------- what ----------
  does(s, i, clip) {
    const { steel: st } = s;
    st.act[i] = clip;
    st.at[i] = 0;
    st.done[i] = 2;
    st.plan[i] = -1;
    st.hold[i] = 0;
  }

  /** Is he in the middle of a blow that has not arrived? */
  strikes(s, i) {
    return s.steel.act[i] >= 0 && s.steel.done[i] < 2;
  }

  /** What he does at this moment. Returns false if it is no business of a fight. */
  acts(s, i, dt) {
    const { steel: st, foot } = s,
      set = CLIPS[foot ? 'foot' : 'horse'];
    if (st.act[i] < 0 && (!st.on || s.pike?.[i])) return false;
    if (st.next[i] > 0) st.next[i] -= dt;
    if (st.slow[i] > 0) {
      // Troops lets one movement pass into the next in a quarter of a second; a man who draws back his weapon takes longer
      s.bl[i] = min(1, s.bl[i] + dt * 2.6);
      st.slow[i] -= dt;
    }
    if (st.plan[i] >= 0 && ((st.tries[i] += dt) > STEEL.comes || !this.alive(s, i))) {
      st.plan[i] = -1;
      st.next[i] = 0.3 + 0.6 * random();
    }
    if (st.act[i] < 0 && st.rival[i] >= 0 && st.next[i] <= 0 && dt > 0) this.begin(s, i);
    if (st.act[i] >= 0) {
      const a = st.act[i],
        hits = AT[+!foot][a],
        { troops } = this;
      if (grips(s, i)) {
        troops.play(s, i, a, dt, 1, true);
        return true;
      }
      if (st.hold[i] > 0) {
        st.hold[i] -= dt;
        troops.play(s, i, a, dt, 1, false, hits);
        if (st.hold[i] > 0 || POINT.has(a)) return true;
        // a cut or a blow with the butt stops on him: it does not go on through him
        st.act[i] = -1;
        st.slow[i] = 0.4;
        return this.acts(s, i, 0);
      }
      st.at[i] += dt;
      if (st.done[i] < 2) {
        if (!this.alive(s, i)) st.done[i] = 2;
        else {
          if (st.done[i] < 1 && st.at[i] >= hits - this.warned(s, i)) this.warn(s, i);
          if (st.at[i] >= hits) {
            st.at[i] = hits;
            this.lands(s, i, a);
            if (st.act[i] !== a) return this.acts(s, i, 0);
          }
        }
      }
      if (st.at[i] < set[a].dur) {
        // the same blow twice in a row starts from its beginning
        troops.play(s, i, a, dt, 1, false, min(st.at[i], set[a].dur));
        return true;
      }
      if (foot && RISES[a] !== undefined && s.clip[i] === a) {
        this.does(s, i, RISES[a]);
        troops.play(s, i, RISES[a], 0, 1, false, 0);
        return true;
      }
      st.act[i] = -1;
      if (!st.on) return false;
    }
    const v = s.v[i];
    if (foot) {
      const [guard, step, run] = STEPS[st.arm[i]];
      if (st.rival[i] < 0 && s.rank[i] > 0 && st.arm[i] === ARM.bayonet) {
        // those behind hold their points up, or they would have them in their comrades' backs
        if (v > 0.35)
          this.troops.play(s, i, v > 2 ? C.run : C.portStep, dt, v > 2 ? v / 3 : (this.troops.way(s, i) * v) / 0.8, true); // prettier-ignore
        else this.troops.play(s, i, C.ready, dt, 1, true);
        return true;
      }
      if (st.arm[i] === ARM.sword && !st.drawn[i]) return false;
      if (st.rival[i] < 0 && (s.u.state !== 'melee' || s.rank[i] > 2)) return false;
      if (st.back[i] > 0.2 && st.arm[i] === ARM.bayonet && v < 2) {
        // no room for his point
        if (v > 0.35) this.troops.play(s, i, C.portStep, dt, (this.troops.way(s, i) * v) / 0.8, true);
        else this.troops.play(s, i, C.ready, dt, 1, true);
        return true;
      }
      if (v > 0.35)
        this.troops.play(s, i, v > 2 ? run : step, dt, v > 2 ? v / 3 : (this.troops.way(s, i) * v) / 0.8, true); // prettier-ignore
      else this.troops.play(s, i, guard, dt, 0.9 + s.seed[i] * 0.3, true);
      return true;
    }
    if (v > 4.4) return false; // he is still charging
    const [clip, rate] = v > 1.9 ? [C.hOnGuardTrot, v / 3.6] : v > 0.35 ? [C.hOnGuardWalk, (this.troops.way(s, i) * v) / 1.1] : [C.hOnGuard, 0.8 + s.seed[i] * 0.5]; // prettier-ignore
    this.troops.play(s, i, clip, dt, rate, true);
    return true;
  }

  /**
   * He makes up his mind to a blow, comes as near as it needs, and strikes. How it ends is settled at that moment, so that the ward can meet
   * the blow. Between two blows they watch each other, out of reach.
   */
  begin(s, i) {
    const { steel: st, foot } = s,
      o = st.who[i],
      j = st.rival[i];
    if (!this.alive(s, i)) return;
    const gap = hypot(o.px[j] - s.px[i], o.pz[j] - s.pz[i]),
      at = wrap(atan2(o.px[j] - s.px[i], o.pz[j] - s.pz[i]) - s.ph[i]);
    if (st.plan[i] < 0) {
      // while the other comes on, or strikes, he has enough to do with that
      const facing = o.steel.rival[j] === i && o.steel.who[j] === s;
      if (facing && (this.strikes(o, j) || o.steel.plan[j] >= 0)) {
        st.next[i] = 0.12 + 0.2 * random();
        return;
      }
      const clip = this.chooses(s, i, o, j, gap, at);
      if (clip === undefined) return;
      st.plan[i] = clip;
      st.tries[i] = 0;
    }
    const clip = st.plan[i];
    if (clip !== C.hShoot) {
      const { gap: g, aside } = this.stands(s, i, o, clip);
      if (foot ? abs(gap - g) > 0.28 || abs(at) > 0.6 : abs(gap - g) > 0.26 || abs(wrap(at - aside)) > 0.4) return;
    }
    st.plan[i] = -1;
    st.act[i] = clip;
    st.at[i] = 0;
    st.done[i] = 0;
    st.mark[i] = null;
    if (clip === C.hShoot) {
      st.to[i] = null;
      st.shot[i] = 0;
    }
    st.next[i] = CLIPS[foot ? 'foot' : 'horse'][clip].dur + rest(foot);
    st.ends[i] = this.fate(s, o, clip);
  }

  /** Which blow, for the place where the other is. Nothing if there is none, or if he does something else. */
  chooses(s, i, o, j, gap, at) {
    const { steel: st, foot } = s,
      low = down(o, j),
      loaded = st.shot[i] && this.troops.t - st.since > ((s.seed[i] * 331) % 1) * STEEL.saves;
    if (foot) {
      const arm = st.arm[i],
        p = st.pair[i];
      if (gap > REACH[arm] + 0.7 || abs(at) > 0.7 || p?.grip > 0) return;
      if (arm === ARM.bayonet) {
        if (low) return C.stabDown;
        if (!o.foot) return random() < 0.4 ? C.thrust : C.thrustUp; // at the horse, or at him
        if (gap < 1.35) return C.buttStroke;
        if (p && o.steel.arm[j] === ARM.bayonet && o.steel.act[j] < 0 && random() < STEEL.wrestles) {
          p.grip = 1.6 + 2.2 * random();
          for (const [q, k] of [[s, i], [o, j]]) [q.steel.act[k], q.steel.at[k], q.steel.done[k], q.steel.plan[k]] = [C.wrestle, 0, 2, -1]; // prettier-ignore
          return void this.sounds('knock', s, i);
        }
        if (random() < STEEL.menaces && !o.steel.owes) {
          this.does(s, i, C.menace);
          st.next[i] = CLIPS.foot[C.menace].dur + 0.4 * rest(true);
          // the other does not know that it is nothing
          if (o.steel.act[j] < 0 && o.steel.arm[j] === ARM.bayonet && random() < 0.6)
            this.does(o, j, random() < 0.5 ? C.giveBack : C.beatLeft);
          return;
        }
        return THRUSTS[floor(random() * THRUSTS.length)];
      }
      if (low || !o.foot) return arm === ARM.sword ? (low ? undefined : C.swordThrust) : low ? undefined : C.clubSide;
      return arm === ARM.sword ? one('swordCut', 'swordThrust') : random() < 0.6 ? C.clubSide : C.club;
    }
    if (low) return; // from the saddle he cannot reach a man on the ground
    const near = this.shuns(s, o) && o.foot;
    if (gap > (near ? 4.4 : 2.8) && !(loaded && gap < 6)) return;
    if (abs(at) > 2.1 || at > 1.5) return; // behind his back he can do nothing
    if (loaded && at < 0.3 && at > -1.4 && random() < 0.5) return C.hShoot;
    if (gap > (near ? 4.4 : 2.8)) return;
    if (near) {
      // the horse shies back from the bayonets, or rears
      this.does(s, i, random() < 0.6 ? C.hFaceCut : C.hRear);
      st.next[i] = CLIPS.horse[st.act[i]].dur + rest(false);
      return;
    }
    if (at > 0.25) return o.foot ? undefined : C.hCutLeft;
    if (o.foot) return random() < 0.1 ? C.hRearCut : C.hCutDown;
    return random() < STEEL.points[s.u.side] ? C.hThrust : random() < 0.6 ? C.hCut : C.hBackCut;
  }

  /** 3 it kills, 2 it wounds or shakes him, 1 he wards it off, 0 it misses, 4 it strikes his horse in the face. */
  fate(s, o, clip) {
    const { owes, owed, blows } = o.steel;
    if (owes > 0) {
      const rate = max(1, blows) * 0.4, // blows a second that this unit takes
        k = owes / (STEEL.spreads * rate);
      if (this.troops.t - owed > STEEL.late || random() < clamp(k, 0.05, 0.6)) return 3;
    }
    const k = random();
    if (!s.foot && clip === C.hShoot) return k < 0.25 ? 2 : 0;
    if (o.u.state === 'broken') return k < 0.45 ? 2 : 0;
    if (!o.foot && s.foot)
      return blow(true, clip, false)[1] === 'flank' ? (k < 0.45 ? 4 : 0) : k < 0.6 ? 1 : k < 0.7 ? 2 : 0;
    return k < 0.66 ? 1 : k < 0.82 ? 2 : 0;
  }

  /** The ward he will need. */
  ward(s, i) {
    const o = s.steel.who[i],
      j = s.steel.rival[i],
      a = s.steel.act[i],
      arm = o.steel.arm[j];
    if (!o.foot) return (s.foot ? POINT.has(a) : a === C.hThrust) ? C.hWardLow : !s.foot && a === C.hBackCut ? C.hWardOut : random() < 0.7 ? C.hWardHead : C.hWardOut; // prettier-ignore
    if (arm === ARM.sword) return C.swordWard;
    if (!s.foot || a === C.club || a === C.swordCut || a === C.clubSide) return C.coverHead;
    return a === C.thrustHigh || random() < 0.25 ? C.beatRight : C.beatLeft;
  }

  warned() {
    return 0.26;
  }

  /** The other sees it coming. */
  warn(s, i) {
    const { steel: st } = s,
      o = st.who[i],
      j = st.rival[i],
      f = o.steel;
    st.done[i] = 1;
    if (o.pike?.[j]) return;
    if (st.ends[i] >= 2) {
      // He is too late with his ward: his point is out of the way, and he is open
      if (o.foot && f.act[j] < 0 && f.arm[j] === ARM.bayonet && o.u.state !== 'broken') this.does(o, j, C.beatLeft);
      return;
    }
    // he who is striking himself, or lies on the ground, cannot ward
    if (this.strikes(o, j) || down(o, j) || grips(o, j) || o.u.state === 'broken') {
      st.ends[i] = 0;
      return;
    }
    const clip = st.ends[i] ? this.ward(s, i) : o.foot ? C.giveBack : random() < 0.5 ? C.hWardOut : -1;
    if (clip < 0 || (o.foot && clip === C.giveBack && f.arm[j] !== ARM.bayonet)) return;
    this.does(o, j, clip);
    f.at[j] = max(0, WARD[+!o.foot][clip] - 0.24);
  }

  /** The blow arrives. */
  lands(s, i, a) {
    const { steel: st } = s,
      { troops } = this,
      o = st.who[i],
      j = st.rival[i],
      f = o.steel,
      butt = s.foot && a === C.buttStroke,
      shot = !s.foot && a === C.hShoot,
      gap = hypot(o.px[j] - s.px[i], o.pz[j] - s.pz[i]);
    st.done[i] = 2;
    if (shot) this.fires(s, i, o, j);
    let end = st.ends[i];
    // he is no longer there, or could not be reached in the crowd
    if (shot ? gap > 9 : end > 1 && !this.touches(s, i, o, j, a)) end = 0;
    if (o.u.fall) end = min(end, 1);
    if (end && !shot) st.hold[i] = STEEL.holds;
    if (end === 3 && f.owes > 0) {
      f.hurt[j] = shot ? -1 : s.foot ? a : a === C.hThrust ? C.thrust : C.swordCut;
      return this.kills(o, j);
    }
    if (end === 1) {
      this.sounds(s.foot && o.foot && st.arm[i] !== ARM.sword ? 'knock' : 'clash', o, j);
      // his weapon is thrown off
      const off = !s.foot ? C.hBeatOff : CLUBS.has(a) ? C.clubOff : st.arm[i] === ARM.sword ? C.swordOff : a === C.thrustUp || f.act[j] === C.beatRight ? C.beatUp : C.beatOff; // prettier-ignore
      this.does(s, i, off);
      st.next[i] = max(st.next[i], 0.9);
      // "parie his stroak and doe you Redouble upon the back of your parade"
      if (f.rival[j] >= 0 && random() < STEEL.answers) f.next[j] = 0.15;
      return;
    }
    if (end < 2 || o.pike?.[j]) return;
    this.sounds('thud', o, j);
    if (down(o, j)) return;
    const part = shot ? 'chest' : blow(s.foot, a, o.foot)[1];
    if (!o.foot) this.does(o, j, end === 4 ? C.hFaceCut : part === 'head' ? C.hStruckHead : C.hStruck);
    else {
      const hard = !s.foot || CLUBS.has(a);
      if (o.u.state === 'broken') this.does(o, j, C.knockFront);
      else if (hard && random() < 0.35) this.does(o, j, a === C.clubSide ? C.knockSide : C.knockBack);
      else if (part === 'head') this.does(o, j, random() < 0.7 ? C.hitHead : C.hitArm);
      else this.does(o, j, a === C.thrustLow || random() < 0.6 ? C.hitBody : C.hitArm);
    }
    f.next[j] = max(f.next[j], 1.2 + 1.2 * random());
    if (end === 2 && !butt)
      troops.set.blood?.hit(
        { row: 0, figure: o.foot ? 'musket' : 'horse' },
        {
          x: o.px[j],
          z: o.pz[j],
          h: atan2(o.px[j] - s.px[i], o.pz[j] - s.pz[i]),
          how: 'steel',
          up: (o.foot ? 1.3 : 2) + (part === 'head' ? 0.3 : 0),
        },
      );
  }

  /** Is his weapon really on the other man? Nobody is hurt by a blow that can be seen to go past him. */
  touches(s, i, o, j, clip) {
    const [place, part] = blow(s.foot, clip, o.foot),
      at = this.touch.part(o, j, part);
    s.ct[i] = AT[+!s.foot][clip];
    // a point is a point; a blade cuts anywhere along its outer half
    const point = s.foot ? POINT.has(clip) : clip === C.hThrust,
      near = at.r + STEEL.grazes[point ? 'point' : 'edge'];
    return (point ? [0] : [-0.18, 0, 0.16]).some(l => {
      const v = this.touch.at(s, i, [place[0], place[1], place[2], place[3] + l]);
      return hypot(v.x - at.x, v.y - at.y, v.z - at.z) < near;
    });
  }

  /** Man j of unit o is struck down. */
  kills(o, j) {
    const q = o.grid.indexOf(j);
    this.sounds('thud', o, j);
    if (q >= 0) this.pay(o, q);
  }

  /** The two who wrestled come apart: one is thrown, or thrust back. */
  parts(s, i, o, j) {
    const p = s.steel.pair[i],
      [w, k, l, n] = random() < (o.u.beaten ? 0.7 : s.u.beaten ? 0.3 : 0.5) ? [s, i, o, j] : [o, j, s, i];
    p.grip = 0;
    w.steel.act[k] = -1;
    w.steel.next[k] = 0.15;
    this.does(l, n, random() < 0.6 ? C.knockBack : C.shoved);
    l.steel.next[n] = 1.4;
    this.sounds('thud', l, n);
  }

  /** His pistol, "so near that you may almost with the fire of your Pistol singe your Adversary's Coat". */
  fires(s, i, o, j) {
    const { smoke, height, t, set } = this.troops,
      x = s.px[i],
      z = s.pz[i],
      h = atan2(o.px[j] - x, o.pz[j] - z),
      gun = GUNS[s.u.side ? 'allied' : 'french'][1],
      at = [x + sin(h) * 0.95, height(x, z) + (o.foot ? 1.95 : 2.15), z + cos(h) * 0.95];
    smoke.shot(...at, h, t, gun.muzzle * STEEL_SMOKE, gun.jet * 0.8);
    set.onShot?.(...at, s.u);
  }

  /** For the sound: 'clash' of blades, 'knock' of wood, 'thud' of a blow that goes home. */
  sounds(kind, s, i) {
    this.troops.set.onBlow?.(kind, s.px[i], s.pz[i], s.u);
  }

  /** He has fallen, by whatever hand. b: his body on the field, before it is drawn. */
  falls(s, i, b) {
    const { steel: st } = s;
    if (!st) return;
    const a = st.act[i],
      lay = down(s, i);
    if (st.rival[i] >= 0) this.drop(s, i);
    st.out[i] = 1;
    if (!b) return;
    if (st.drawn[i]) b.bears = (b.bears & 16) | 2;
    // He falls as he was struck: a thrust folds him up, a blow on the head drops him where he stands or throws him aside
    const by = st.hurt[i];
    if (by >= 0 && !lay && !b.lives && DIES.has(b.clip)) {
      const k = random();
      b.clip = POINT.has(by) ? (k < 0.55 ? C.dieKnees : k < 0.8 ? C.dieFront : C.dieBack) : CLUBS.has(by) ? (k < 0.5 ? C.dieDrop : C.dieSide) : k < 0.4 ? C.dieSide : k < 0.75 ? C.dieKnees : C.dieFront; // prettier-ignore
    }
    if (lay) {
      // struck where he lay: he does not get up to fall again
      const on = a === C.riseBack || a === C.riseFront ? a : null,
        back = a === C.knockFront || a === C.riseFront ? C.knockFront : a === C.knockSide ? C.knockSide : C.knockBack;
      Object.assign(b, {
        clip: back,
        h: s.ph[i],
        t: on ? CLIPS.foot[back].dur : st.at[i],
        slide: null,
        lives: false,
        stirs: 0,
      });
    }
  }

  /** Has he the sword in his hand instead of the musket? */
  sworded(s, i) {
    return s.steel.drawn[i] > 0;
  }

  /** After Men.put(), which returns q: what he has in his hand. */
  tools(q, s, i, row) {
    if (q === undefined || q > 150 * 150) return;
    const { men } = this.troops,
      draw = (tool, figure) => men.pose(tool, figure, s.px[i], men.height(s.px[i], s.pz[i]), s.pz[i], s.ph[i], s.clip[i], s.ct[i], s.pc[i], s.pt[i], s.bl[i], 0, row, s.seed[i], 0.1, 1); // prettier-ignore
    if (s.foot) draw(this.sword, 'person');
    else if (s.clip[i] === C.hShoot && s.ct[i] > 0.45 && s.ct[i] < 1.7) draw(this.pistol, 'horse');
  }
}
// how far to the side and ahead two riders have each other for a blow: Touch.reach() and stand() for a middling man
const BESIDE = { [C.hCut]: [1.2, 0.72], [C.hBackCut]: [1, 0.92], [C.hThrust]: [1.42, 1.04], [C.hCutLeft]: [STEEL.beside, STEEL.ahead] }; // prettier-ignore
const STEEL_SMOKE = 0.35; // a pistol's charge against a musket's: F has no figure for it, OURS
