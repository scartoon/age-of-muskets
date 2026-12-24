// Who comes to the fallen, and when. While the line fights nearly all of them lie where they fell; of the French a few are carried back by
// comrades, who are in no hurry to return. Once the fighting has moved on, men of the army that holds the ground go among them: a friend with
// water, a surgeon, the chaplain, and more who strip the dead. The sources are in README.md. Nobody here is counted in the battle, which never reads this.
import { C, CLIPS } from '../content/clips.js';
import { atan2, ceil, cos, floor, hypot, max, min, sin, wrap } from '../core/maths.js';
import { LOOKROW } from '../draw/looks.js';
import { keepOut, OPEN } from '../field/obstacles.js';
import { round } from '../minds/way.js';
import { BEARERS } from './care-clips.js';

const { PI, random } = Math; // looks only
export const CARE = {
  sees: 280, // metres round the eye within which anybody comes
  most: 36, // people at once
  // while they fight
  fetched: [0.12, 0], // share of the wounded whom comrades carry off, French and Allies
  pairs: 7,
  priests: 2, // each regiment has one
  returns: 0.35, // share of the bearers who go back to their battalion
  // afterwards
  quiet: 260, // metres: no enemy in order nearer than this
  over: 1100, // none nearer than this, and it is over here
  each: 8, // fallen men for each who goes among them
  roles: { priest: 0.1, surgeon: 0.12, bearers: 0.14, comrade: 0.26, plunderer: 0.38 },
  stays: { priest: [50, 110], surgeon: [60, 140], comrade: [40, 100], plunderer: [18, 50], bearers: [5, 7] }, // seconds with one man
  visits: [3, 8], // men each goes to before he returns
  walk: 1.15,
  carry: 0.75, // metres a second with a man between them
  flees: 3,
};
const between = ([a, b]) => a + (b - a) * random(),
  formed = u => u.type !== 'gun' && u.state !== 'gone' && u.state !== 'broken' && u.men > 0,
  fights = u => u.state === 'melee' || u.state === 'charging' || u.state === 'firing',
  FRONT = new Set([C.dieFront, C.dieKnees, C.knockFront]);
export const FRIGHT = 130; // metres from a formed enemy at which a plunderer makes off

const DOES = {
  priest: ['shrives', 1.05, 0.72, 'He kneels by a dying man, hears his confession and gives him absolution'],
  surgeon: ['tends', 0.6, 0.85, 'He is on his knees beside a wounded man and binds him up'],
  comrade: ['waters', 1.05, 0.72, 'He gives a wounded man to drink'],
  plunderer: ['strips', 0.75, 0.78, 'He strips a dead man of his coat and whatever he has on him'],
}; // movement, metres from his feet towards his head, metres from his side

/** The place beside a man who lies there, for one who comes from x, z and does this for him: { x, z, h }. */
export function beside(b, role, x, z) {
  const s = sin(b.h),
    c = cos(b.h),
    [, up, side] = DOES[role],
    on = !b.hurt && FRONT.has(b.clip) ? up : -up, // the wounded all lie with the head away from where they stood
    left = (x - b.x) * c - (z - b.z) * s > 0 ? 1 : -1;
  return { x: b.x + s * on + c * side * left, z: b.z + c * on - s * side * left, h: b.h - (left * PI) / 2 };
}

export class Care {
  constructor(minds) {
    this.minds = minds;
    this.clear();
  }
  clear() {
    this.list = [];
    this.laid = []; // those who were carried to the surgeons
    this.shown = []; // for who.js
    this.looked = -1e9;
    this.eye = null;
    this.bares = LOOKROW.stripped;
  }

  /** Whose ground is it here? The side, or -1 if they still fight over it. */
  holds(x, z) {
    let near = 1e9,
      foe = 1e9,
      side = -1;
    for (const u of this.minds.troops.units) {
      if (!formed(u)) continue;
      const d = hypot(u.x - x, u.z - z) - u.w / 2;
      if (fights(u) && d < CARE.quiet) return -1;
      if (d < near) [near, side] = [d, u.side];
    }
    if (side < 0 || near > 700) return -1;
    for (const u of this.minds.troops.units)
      if (u.side !== side && formed(u)) foe = min(foe, hypot(u.x - x, u.z - z) - u.w / 2);
    // the Allies let nobody leave his rank before it is over (Boxel); of the French many went, for charity or for plunder (Saint-Hilaire)
    return foe > (side ? CARE.over : CARE.quiet) ? side : -1;
  }

  // ---------- who comes ----------
  look() {
    const { troops, eye } = this.minds,
      { t } = troops;
    if (Math.abs(t - this.looked) < 2) return;
    this.looked = t;
    const came = !this.eye || hypot(eye.x - this.eye.x, eye.z - this.eye.z) > 120; // the eye has only just come here
    if (came) this.eye = { x: eye.x, z: eye.z };
    const down = troops.bodies.list.filter(
      b => b.figure !== 'horse' && !b.taken && hypot(b.x - eye.x, b.z - eye.z) < CARE.sees,
    );
    this.down = down;
    this.fetch(down);
    if (!down.length) return;
    // a dozen of the fallen tell whose ground this is
    const free = [];
    for (let k = 0; k < 12; k++) {
      const b = down[floor(random() * down.length)],
        side = this.holds(b.x, b.z);
      if (side >= 0) free.push([b, side]);
    }
    const here = this.list.filter(p => p.role !== 'rests' && !p.fight).length,
      want = min(CARE.most, ceil((down.length * free.length) / 12 / CARE.each));
    for (let n = came ? want - here : min(2, want - here); n > 0 && free.length; n--) {
      const [b, side] = free[floor(random() * free.length)];
      this.come(b, side, came);
    }
  }

  /** While the line stands and fires, two of his company carry off a wounded man. */
  fetch(down) {
    const pairs = this.list.filter(p => p.role === 'bearers').length;
    let room = CARE.pairs - pairs;
    for (const b of down) {
      if (!b.lives || b.crawls || b.fetch !== undefined) continue;
      const { u } = b;
      if (b.t < 6) continue; // nobody moves at once
      const { near, strays } = this.minds.troops,
        s = near.get(u),
        spare = s?.spare?.bearers ?? 0; // men whom the battle has taken off for this already: strays.js
      b.fetch = u.type === 'foot' && CARE.fetched[u.side] > 0 && random() < CARE.fetched[u.side] * (spare > 3 ? 3 : 1);
      if (!b.fetch || room <= 0 || u.state === 'melee' || !formed(u) || hypot(u.x - b.x, u.z - b.z) > u.w / 2 + 30)
        continue;
      if (!s || s.camp) continue;
      const one = strays.out(s, b.x, b.z),
        two = one && strays.out(s, one.x, one.z);
      if (!two) {
        if (one) strays.back(one, one);
        continue;
      }
      room = 0; // the next two only at the next look
      const p = this.add('bearers', u, (one.x + two.x) / 2, (one.z + two.z) / 2, one.h);
      p.fight = true;
      p.returns = random() < CARE.returns;
      if (!p.returns) s.spare.bearers -= 2;
      p.pair = [one, two];
      [p.seed, p.mate] = [one.seed, two.seed];
      p.out = 1; // so far they are still from walking side by side
      p.clip = p.was = C.slungWalk;
      this.goTo(p, b);
    }
  }

  come(b, side, came) {
    const { troops } = this.minds;
    let role = 'plunderer',
      a = random();
    for (const [k, share] of Object.entries(CARE.roles)) if ((a -= share) < 0) { role = k; break; } // prettier-ignore
    if (role === 'priest' && this.list.filter(p => p.role === 'priest').length >= CARE.priests) role = 'comrade';
    if (role === 'priest' && side) role = 'comrade'; // of the Allies' preachers nothing is told
    // from the nearest battalion in order
    let u = null,
      near = 1e9;
    for (const o of troops.units) {
      if (o.side !== side || o.type !== 'foot' || !formed(o)) continue;
      const d = hypot(o.x - b.x, o.z - b.z);
      if (d < near) [near, u] = [d, o];
    }
    if (!u) return;
    const way = atan2(u.x - b.x, u.z - b.z),
      off = min(near, 90),
      far = near < 240 && !came,
      p = this.add(role, u, far ? u.x - sin(u.h) * 12 : b.x + sin(way) * off, far ? u.z - cos(u.h) * 12 : b.z + cos(way) * off, way + PI), // prettier-ignore
      to = this.next(p, b);
    if (!to) return void this.list.pop();
    this.goTo(p, to);
    if (came) {
      // they have been at it for some time
      [p.x, p.z] = [p.to.x, p.to.z];
      p.h = p.to.h;
      this.begin(p);
      p.left *= random();
    }
  }

  add(role, u, x, z, h) {
    const p = { role, u, side: u.side, x, z, h, seed: random() * 0.98 + 0.01, mate: random() * 0.98 + 0.01, v: 0, clip: C.gWalk, t: 0, was: C.gWalk, wasT: 0, bl: 0, at: 'goes', left: 0, visits: ceil(between(CARE.visits)), near: OPEN, looked: -1e9, seen: random() }; // prettier-ignore
    p.row =
      role === 'priest' ? (LOOKROW.priest ?? 0) : role === 'surgeon' ? (LOOKROW.surgeon ?? 0) : (LOOKROW[u.look] ?? 0);
    this.list.push(p);
    return p;
  }

  /** Whom he goes to: near 'from', and such as he is looking for. */
  next(p, from) {
    let best = null,
      least = 90;
    for (const b of this.down ?? []) {
      if (b.taken || b.tended || b.crawls || b.sought || b.t < 4) continue;
      const own = b.side === p.side;
      let d = hypot(b.x - from.x, b.z - from.z) * (0.6 + 0.8 * random());
      if (p.role === 'plunderer') {
        if (b.lives || b.bare) continue;
        d += own ? 25 : 0;
      } else {
        if (!b.lives || (b.lie?.front && p.role !== 'surgeon') || (p.role !== 'surgeon' && b.eased === p.role))
          continue;
        d += own ? 0 : 45; // his own first
      }
      if (d < least) [least, best] = [d, b];
    }
    return best;
  }

  /** The place beside him from which to reach him. */
  goTo(p, b) {
    if (p.b) p.b.sought = false;
    b.sought = true;
    p.b = b;
    p.at = 'goes';
    p.visits--;
    this.aim(p);
  }

  aim(p) {
    const { b } = p;
    const s = sin(b.h),
      c = cos(b.h);
    if (p.role === 'bearers') {
      // p is where the middle of him will be when they have him up
      p.to = { x: b.x - s * 0.4, z: b.z - c * 0.4, h: b.h, reach: 1.6 };
      return;
    }
    p.to = { ...beside(b, p.role, p.x, p.z), reach: 0.12 };
  }

  begin(p) {
    p.at = 'does';
    p.v = 0;
    p.left = between(CARE.stays[p.role]);
    if (p.b.lives) p.b.tended = true;
    this.turn(p, p.role === 'bearers' ? C.tends : C[DOES[p.role][0]]);
  }

  turn(p, clip) {
    if (p.clip !== clip) Object.assign(p, { was: p.clip, wasT: p.t, bl: 1, clip, t: p.seed * CLIPS.foot[clip].dur });
  }

  let(p) {
    if (p.b && !p.up) p.b.tended = p.b.sought = false;
    p.b = null;
  }

  // ---------- what they do ----------
  move(dt) {
    const { troops, eye } = this.minds,
      R = troops.set.reach + 40;
    this.list = this.list.filter(p => {
      const stays = !p.gone && hypot(p.x - eye.x, p.z - eye.z) < R;
      if (!stays) this.let(p);
      return stays;
    });
    if (hypot(eye.x, eye.z) < 1e5) this.look();
    if (!(dt > 0)) return;
    for (const p of this.list) this.step(p, dt);
  }

  step(p, dt) {
    const { troops } = this.minds,
      { t } = troops;
    if (t - p.looked > 1) {
      p.looked = t;
      if (troops.set.solid) p.near = troops.set.solid.near(p.x, p.z, p.h, 3, 5, 0.5);
      p.seen += 0.25;
      // the enemy comes back, and they run; two with a man between them keep on
      if (p.seen > 1 && !p.fight && p.role !== 'rests' && p.at !== 'home' && !p.up) {
        p.seen = 0;
        if (this.holds(p.x, p.z) !== p.side) this.home(p, true);
      }
    }
    if (p.at === 'sits') return;
    if (p.at === 'does' || p.at === 'lowers') {
      p.left -= dt;
      if (p.left <= 0) this.done(p);
      return;
    }
    if (p.at === 'goes' && (!p.b || p.b.taken || !troops.bodies.list.includes(p.b))) return this.onward(p);
    if (p.at === 'home') p.to = { x: p.u.x - sin(p.u.h) * 10, z: p.u.z - cos(p.u.h) * 10, h: p.h, reach: 5 };
    if (p.at === 'goes' && hypot(p.b.x - p.x, p.b.z - p.z) < 4) {
      // he may have crawled on since; now he sees that somebody comes, and waits
      if (p.b.lives && !p.b.tended) p.b.tended = true;
      if (p.b.x !== p.to.bx || p.b.z !== p.to.bz) {
        this.aim(p);
        Object.assign(p.to, { bx: p.b.x, bz: p.b.z });
      }
    }
    const { to } = p,
      dx = to.x - p.x,
      dz = to.z - p.z,
      l = hypot(dx, dz);
    if (l <= to.reach) return this.arrive(p);
    const top = p.up ? CARE.carry : p.flees ? CARE.flees : CARE.walk * (0.85 + 0.3 * p.seed),
      d =
        l > 6
          ? round(this.minds.formed, p.at === 'home' || p.gone_ ? p.u : null, p.x, p.z, dx / l, dz / l, p.seed)
          : [dx / l, dz / l],
      want = atan2(d[0], d[1]),
      rate = p.up ? 0.6 : 3.5;
    p.h += max(-rate * dt, min(rate * dt, wrap(want - p.h)));
    // close by he goes straight there; two with a load turn before they go
    const go = min(l, top * dt * max(p.up ? 0.05 : 0.3, cos(wrap(want - p.h)))),
      dir = l < 1.5 ? want : p.h,
      at = [p.x + sin(dir) * go, p.z + cos(dir) * go];
    if (p.near.solid.length) keepOut(p.near, at, p.up ? 0.9 : 0.4, [to.x, to.z], [p.x, p.z], go);
    p.v = hypot(at[0] - p.x, at[1] - p.z) / dt;
    [p.x, p.z] = at;
    this.turn(p, p.up ? C.borne : p.flees ? (p.fight ? C.slungRun : C.gRun) : p.fight ? C.slungWalk : C.gWalk);
  }

  arrive(p) {
    if (p.at === 'goes') {
      p.x = p.to.x;
      p.z = p.to.z;
      if (p.role === 'bearers') p.b.tended = true;
      p.h += wrap(p.to.h - p.h);
      return this.begin(p);
    }
    if (p.at === 'home') {
      if (p.man) this.minds.troops.strays.back(p.man, p);
      return void (p.gone = true);
    }
    if (p.at === 'carries') {
      p.at = 'lowers';
      p.left = 4;
      return;
    }
    if (p.at === 'rest') {
      p.at = 'sits';
      this.turn(p, C.sits);
    }
  }

  done(p) {
    const { b } = p;
    if (p.at === 'lowers') return this.lay(p);
    if (p.role === 'bearers') {
      if (!b.lives) return this.onward(p); // he has died under their hands
      p.at = 'carries';
      p.up = b;
      b.taken = true;
      Object.assign(p, { was: b.lie?.clip ?? C.lieStill, wasT: b.lie?.t ?? 0, bl: 1, clip: C.borne, t: 0 });
      p.to = this.place(p);
      return;
    }
    if (p.role === 'plunderer') {
      b.bare = true;
      b.row = LOOKROW.stripped ?? b.row;
      b.bears |= 2; // his weapon goes too
    } else b.eased = p.role;
    this.onward(p);
  }

  onward(p) {
    this.let(p);
    const b = p.visits > 0 && !p.fight && this.next(p, p);
    if (b) this.goTo(p, b);
    else if (p.pair) {
      // the man they came for is dead: they part, and go back
      const at = this.pair(p);
      p.pair.forEach((man, k) => {
        const q = this.add('rests', p.u, ...at[k]);
        Object.assign(q, { row: p.row, seed: man.seed, fight: true, man, clip: C.slungWalk, was: p.clip, bl: 1 });
        this.home(q);
      });
      if (!p.returns && p.pair[0].s.spare) p.pair[0].s.spare.bearers += 2;
      p.gone = true;
    } else this.home(p);
  }

  home(p, flees = false) {
    this.let(p);
    p.at = 'home';
    p.flees = flees;
  }

  /** Where they carry him: to the surgeons, in rows of their own on the side of the field; or, if there are none, out of the fire. */
  place(p) {
    const at = this.minds.troops.rear.at[p.side],
      k = this.laid.filter(q => q.side === p.side).length + this.list.filter(q => q !== p && q.side === p.side && q.up).length; // prettier-ignore
    if (at) {
      const a = ((k % 8) - 3.5) * 2.2,
        b = -4.5 - floor(k / 8) * 3.6,
        to = [at.x + cos(at.h) * a - sin(at.h) * b, at.z - sin(at.h) * a - cos(at.h) * b];
      if (at.near?.solid.length) keepOut(at.near, to, 1.4);
      return { x: to[0], z: to[1], h: at.h, reach: 0.5 };
    }
    const a = (p.seed - 0.5) * 50;
    return { x: p.x - sin(p.u.h) * 170 + cos(p.u.h) * a, z: p.z - cos(p.u.h) * 170 - sin(p.u.h) * a, h: p.h, reach: 1 };
  }

  lay(p) {
    const s = sin(p.h),
      c = cos(p.h),
      // his feet are 0.4 ahead of the middle by which he was carried
      m = {
        x: p.x + s * 0.4,
        z: p.z + c * 0.4,
        h: p.h,
        seed: p.up.seed,
        row: p.up.row,
        side: p.up.side,
        cap: p.up.bears & 16,
      };
    this.laid.push(m);
    if (this.laid.length > 60) this.laid.shift();
    p.up = p.b = null;
    // two men again
    const back = p.fight ? p.returns : true;
    for (const k of [0, 1]) {
      const q = this.add(p.fight ? 'rests' : 'comrade', p.u, p.x + s * BEARERS[k], p.z + c * BEARERS[k], p.h);
      Object.assign(q, {
        row: p.row,
        seed: k ? p.mate : p.seed,
        fight: p.fight,
        man: back ? p.pair?.[k] : null,
        clip: C.tends,
        was: C.tends,
      });
      if (back) this.home(q);
      else {
        q.at = 'rest';
        const a = p.h + PI + (random() - 0.5) * 1.6,
          r = 7 + random() * 9;
        q.to = { x: p.x + sin(a) * r, z: p.z + cos(a) * r, h: p.h, reach: 0.6 };
      }
    }
    p.gone = true;
  }

  // ---------- nobody through anybody ----------
  crowd(apart) {
    this.first = apart.n;
    for (const p of this.list) {
      const goes = p.at !== 'does' && p.at !== 'sits' && p.at !== 'lowers';
      if (p.role !== 'bearers') apart.man(p.x, p.z, goes ? 1 : 0.1, goes ? 1 : 2, p.side);
      else {
        const i = apart.body(p.x, p.z, goes ? 0.5 : 0, goes ? 1 : 2, p.side);
        for (const k of this.pair(p)) apart.circle(i, k[0] - p.x, k[1] - p.z, 0.25);
        if (p.up) apart.circle(i, 0, 0, 0.3);
      }
    }
  }
  settle(apart) {
    let k = this.first;
    for (const p of this.list) {
      const at = [apart.x[k], apart.z[k++]];
      if (p.near.solid.length) keepOut(p.near, at, 0.4);
      [p.x, p.z] = at;
    }
  }

  /** Where the two stand: [x, z, h] each. */
  pair(p) {
    const s = sin(p.h),
      c = cos(p.h);
    if (p.at === 'carries') return BEARERS.map(b => [p.x + s * b, p.z + c * b, p.h]);
    if (p.at === 'does' || p.at === 'lowers')
      return [[p.x - s * 1.5, p.z - c * 1.5, p.h], [p.x + s * 0.35 + c * 0.75, p.z + c * 0.35 - s * 0.75, p.h - PI / 2]]; // prettier-ignore
    return [
      [p.x - c * 0.5, p.z + s * 0.5, p.h],
      [p.x + c * 0.5, p.z - s * 0.5, p.h],
    ]; // side by side
  }

  show(dt) {
    const { men, t, set } = this.minds.troops,
      { eye } = this.minds;
    this.shown.length = 0;
    const note = (o, more) => this.shown.push(Object.assign(o, more));
    for (const m of this.laid) {
      if (hypot(m.x - eye.x, m.z - eye.z) > set.reach) continue;
      const q = (t * (0.8 + 0.3 * m.seed) + m.seed * 40) % CLIPS.foot[C.lieStill].dur;
      men.put('musket', m.x, m.z, m.h, C.lieStill, q, C.lieStill, q, 0, 2 | m.cap, m.row, m.seed, 0.5, m.side);
      note(m, { kind: 'tended', lies: true, now: 'Two of his company carried him here, and he waits for a surgeon' });
    }
    for (const p of this.list) {
      const { dur } = CLIPS.foot[p.clip],
        rate = p.clip === C.gWalk || p.clip === C.slungWalk ? max(0.4, p.v / 1.25) : p.clip === C.gRun ? max(0.5, p.v / 3) : p.clip === C.borne ? max(0.3, p.v / 0.75) : 1; // prettier-ignore
      p.t = (p.t + dt * rate) % dur;
      p.bl = max(0, p.bl - dt * 1.6);
      if (p.role === 'bearers') {
        this.showPair(p, men, note, dt);
        continue;
      }
      const does = p.at === 'does',
        plain = p.role === 'priest' || p.role === 'surgeon';
      men.put(plain ? 'person' : 'musket', p.x, p.z, p.h, p.clip, p.t, p.was, p.wasT, p.bl, plain ? 4 : p.fight ? (p.side ? 0 : 4) : 2, p.row, p.seed, 0.4, p.side); // prettier-ignore
      const alien = does && p.b && p.b.side !== p.side ? '. The man is an enemy' : '';
      note(p, {
        kind: p.role,
        now:
          p.at === 'sits'
            ? 'He has carried a wounded friend here, and is in no hurry to go back'
            : p.flees
              ? 'The enemy is near again, and he runs back to his battalion'
              : p.at === 'home' || p.at === 'rest'
                ? p.fight ? 'He has brought a wounded man to the rear' : 'He goes back to his battalion' // prettier-ignore
                : does
                  ? DOES[p.role][3] + alien
                  : p.role === 'plunderer'
                    ? 'He looks for somebody worth stripping'
                    : 'He looks for those who are still alive',
      });
    }
  }

  showPair(p, men, note, dt) {
    const low = p.at === 'does' || p.at === 'lowers',
      seeds = [p.seed, p.mate],
      up = p.at === 'carries',
      // the three keep step
      clips = up ? [C.bearsHead, C.bearsFeet] : low ? [C.tends, C.tends] : [p.clip, p.clip],
      arms = p.fight ? (p.side ? 0 : 4) : 2; // out of the ranks, with the musket on his back
    p.two ??= [{ u: p.u }, { u: p.u }];
    if (p.out > 0) p.out = max(0, p.out - dt / 2);
    this.pair(p).forEach(([x, z, h], k) => {
      if (p.out > 0) {
        const { x: X, z: Z } = p.pair[k];
        p.off ??= [];
        p.off[k] ??= [X - x, Z - z];
        x += p.off[k][0] * p.out;
        z += p.off[k][1] * p.out;
      }
      const time = up || !low ? p.t : (p.t + seeds[k] * 3) % CLIPS.foot[C.tends].dur;
      men.put('musket', x, z, h, clips[k], time, up ? C.tends : clips[k], time, up ? p.bl : 0, arms, p.row, seeds[k], 0.5, p.side); // prettier-ignore
      note(p.two[k], { x, z, kind: 'bearer', side: p.side, seed: seeds[k], now: up ? 'They carry a wounded man of their company to the rear' : low ? 'They take hold of a wounded man' : 'They go to a man who cannot walk' }); // prettier-ignore
    });
    if (!p.up) return;
    const { up: b } = p;
    if (low) {
      // let down again: the movement of lying, with what is left of being carried
      const a = max(0, p.left / 4),
        x = p.x + sin(p.h) * 0.4 * (1 - a),
        z = p.z + cos(p.h) * 0.4 * (1 - a);
      men.put('musket', x, z, p.h, C.lieStill, 0.1, C.borne, p.t, a, 2 | (b.bears & 16), b.row, b.seed, 0.5, b.side);
    } else {
      const a = p.bl;
      men.put('musket', p.x + sin(p.h) * 0.4 * a, p.z + cos(p.h) * 0.4 * a, p.h, C.borne, p.t, p.was, p.wasT, a, 2 | (b.bears & 16), b.row, b.seed, 0.5, b.side); // prettier-ignore
    }
  }
}
