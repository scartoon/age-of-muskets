// The people of a battalion or squadron who are not in its ranks: the ensigns with the colours, officers, sergeants, drummers, a fifer, the
// chaplain and the surgeon; on horseback the captain, the cornets with the standards, trumpeters, a kettledrummer. They come on top of
// the unit's men and decide nothing. Which there are and where they stand is in roles(), below. The evidence is in README.md.
import * as THREE from 'three';
import { onFoot } from '../afoot/rules.js';
import { AHEAD, person, preaches } from '../alive/alive.js';
import { C, CLIPS } from '../content/clips.js';
import { FACING, facing } from '../field/facing.js';
import { atan2, cos, floor, hypot, max, min, round, sin, wrap } from '../core/maths.js';
import { handmade } from '../draw/kit.js';
import { FLAGS } from '../draw/flags.js';
import { LOOKROW } from '../draw/looks.js';
import { keepOut } from '../field/obstacles.js';
import { bend, sheltered } from '../field/brace.js';
import { half, square, stand } from '../field/shape.js';
import { goesDown } from '../minds/struck.js';
import { run } from '../minds/way.js';
import { ON_FOOT, ON_HORSE } from './shapes.js';

const { random } = Math; // looks only
export const PEOPLE = {
  company: 50, // men to a company
  clear: 300, // metres: with an enemy nearer than this nobody stands before the front
  fine: 60, // metres from the eye within which sashes and drumsticks are drawn
  // when drums beat: the same rules as MapDrums in the map's js/map-music.js, so that one sees who is heard
  share: 0.35, // of a brigade's battalions must be on the march
  attack: 600, // metres from the enemy at which an attack beats faster
  trumpets: () => false, // (unit): is its trumpet to be heard now? The map has no sound for it yet
  kettles: () => false, // (unit): and its kettledrum? The map sets this
};
const ROYAL = /\broi\b|royal|reine|dauphin|gardes|navarre|champagne|picardie|cravates/i; // regiments in the king's livery: our reading of their names

/** The livery of a unit's drummers or trumpeters. */
const livery = u =>
  u.side ? 'drumDutch' : ROYAL.test(u.name) ? 'drumKing' : (u.b?.id ?? '').length % 2 ? 'drumBuff' : 'drumGreen';

/**
 * Everyone's place. c, r: the file (from the left) and rank he goes by; aside, back: metres to the right of that man and behind him.
 * fore: his place when no enemy is near. col: his place when the unit marches in divisions.
 */
export function roles(u, files, ranks) {
  const list = [],
    add = (kind, o) => list.push({ kind, aside: 0, back: 0, ...o }),
    last = ranks - 1,
    mid = floor(files / 2),
    first = /\b1$/.test(u.name ?? ''); // first battalion or squadron of its regiment
  if (u.type === 'horse') {
    const n = max(2, round(u.men0 / PEOPLE.company));
    add('captain', { c: mid, r: 0, back: -3.7 });
    for (const [c, r, aside, back] of [[0, 0, -1.7, 0.6], [files - 1, 0, 1.7, 0.6], [mid + 4, last, 0, 3.7]]) add('captain', { c, r, aside, back }); // prettier-ignore
    for (let k = 0; k < 2; k++) add('cornet', { c: mid - 1 + k * 3, r: 0, takes: true, flag: k });
    const dragoons = /dragon/i.test(u.name);
    for (let k = 0; k < n; k++) add(dragoons ? 'dragoonDrummer' : 'trumpeter', { c: k % 2 ? 0 : files - 1, r: 1, aside: (k % 2 ? -1 : 1) * 1.7, back: floor(k / 2) * 3.6 - 0.6 }); // prettier-ignore
    if (!dragoons && first) add('kettledrummer', { c: mid - 4, r: last, back: 3.7 });
    return list;
  }
  if (onFoot(u)) {
    // dragoons who have got down: the same people in the same order as on horseback, for each is still himself
    const n = max(2, round(u.men0 / PEOPLE.company)),
      lane = -0.475;
    add('officer', { c: mid + 1, r: last, aside: lane, back: 2.7, fore: { r: 0, back: -3 } });
    for (const [c, r, aside, back] of [[0, 0, -1, 0], [files - 1, 0, 1, 0], [mid + 5, last, lane, 2.8]]) add('officer', { c, r, aside, back }); // prettier-ignore
    for (let k = 0; k < 2; k++) add('ensign', { c: mid - 1 + k * 3, r: last, aside: lane, back: 0.9, flag: k });
    for (let k = 0; k < n; k++) add('drummer', { c: k % 2 ? 2 : files - 3, r: last, aside: lane, back: 2.9 + floor(k / 2) * 1.5 }); // prettier-ignore
    return list;
  }
  const n = max(4, round(u.men0 / PEOPLE.company)),
    at = k => ((k + 0.5) / n) * files, // the middle of company k
    c = x => max(1, min(files - 1, round(x))),
    lane = -0.475, // between two files
    flags = FLAGS[u.side ? 'dutch' : 'navarre'].count;
  // near the enemy the colours are in the third rank (Boxel), else before the front
  for (let k = 0; k < flags; k++)
    add('ensign', {
      c: c(mid + (k - (flags - 1) / 2) * 3),
      r: 2,
      aside: lane,
      back: 0.65,
      flag: k,
      fore: { r: 0, back: -3.4 },
    });
  add('officer', { c: c(mid + 1), r: last, aside: lane, back: 2.7, fore: { r: 0, back: -6 } });
  add('drummer', { c: c(mid - 1), r: last, aside: lane, back: 2.9, fore: { r: 0, back: -6.3 } });
  // the other drummers in three groups behind the middle and the wings (Chandler, p. 119)
  for (let k = 0; k < n - 1; k++) {
    const g = k % 3,
      i = floor(k / 3),
      of = files * [0.5, 0.87, 0.13][g] + ((i % 2) - 0.5) * 1.5;
    add('drummer', { c: c(of), r: last, aside: lane, back: 4.3 + floor(i / 2) * 1.5, col: i });
  }
  if (first) add('fifer', { c: c(mid + 3), r: last, aside: lane, back: 4.4, col: 4 });
  for (let k = 0; k < n; k++) {
    if (Math.abs(at(k) - mid) > 5)
      add('officer', { c: c(at(k)), r: last, aside: lane, back: 2.8, fore: { r: 0, back: -2 } });
    add('officer', { c: c(at(k) + 3), r: last, aside: lane, back: 2.9 });
  }
  // sergeants on both flanks, the rest behind the last rank
  for (const [k, r] of [
    [0, 0],
    [0, last],
    [1, 0],
    [1, last],
  ])
    add('sergeant', { c: k ? files - 1 : 0, r, aside: k ? 1 : -1 });
  for (let k = 0; k < 2 * n - 4; k++)
    add('sergeant', { c: c(((k + 0.5) / (2 * n - 4)) * files), r: last, aside: lane, back: 1.4 });
  if (first) {
    add('priest', { c: c(mid - 5), r: last, aside: lane, back: 13, col: 'rear', fore: AHEAD });
    add('surgeon', { c: c(mid + 5), r: last, back: 14, col: 'rear' });
    add('surgeon', { c: c(mid + 7), r: last, back: 14.6, col: 'rear' });
  }
  return list;
}

const SPOT = {},
  M = new THREE.Matrix4(),
  AT = new THREE.Vector3(),
  WAY = new THREE.Vector3();
const THING = { officer: 'esponton', sergeant: 'halberd', drummer: 'drum', surgeon: 'bag', fifer: 'fife' };
const RIDES = { cornet: 'S', trumpeter: 'R', kettledrummer: 'K', dragoonDrummer: 'K' };

export class People {
  constructor(troops) {
    this.troops = troops;
    const { men } = troops,
      most = k => ({ esponton: 1600, sash: 1600, halberd: 1600, drum: 900, sticks: 900 })[k] ?? 300;
    this.things = {};
    for (const [k, make] of Object.entries(ON_FOOT)) this.things[k] = men.tool(handmade(make()), most(k));
    for (const [k, make] of Object.entries(ON_HORSE)) this.things[k] = men.tool(handmade(make()), 400, 'horse');
    this.beat = new Map();
    this.beatAt = -1e9;
  }

  muster(s) {
    const { u, files, form, foot } = s,
      { flags, colours } = this.troops.set,
      left = u.men0 > 0 ? u.men / u.men0 : 1;
    s.calm = true;
    s.looked = -1e9;
    s.crew = [];
    s.colours = [];
    for (const [k, role] of roles(u, files, form.ranks).entries()) {
      const seed = (((k + 1) * 0.618034 + u.seed * 3.71) % 1) * 0.998 + 0.001;
      if (role.flag === undefined && (seed * 331) % 1 > left) continue; // he has fallen before
      const { kind } = role,
        p = {
          k,
          role,
          kind,
          seed,
          row: LOOKROW[this.dress(kind, u)] ?? 0,
          clip: 0,
          t: random() * 4,
          was: 0,
          wasT: 0,
          bl: 0,
          v: 0,
          off: 0,
          h: u.h,
        };
      p.clip = p.was = foot ? C.gStand : C.hStand;
      if (role.takes) s.grid[role.c] = -1; // he rides in the front rank, in the place of a trooper
      if (role.flag !== undefined && flags) {
        p.flag = {
          ...flags.carried(colours(u), role.flag),
          at: new THREE.Vector3(),
          way: new THREE.Vector3(0, 1, 0),
          held: 1,
          lies: 0,
        };
        s.colours.push(p.flag);
      }
      s.crew.push(p);
    }
    this.watch(s);
    for (const p of s.crew) {
      const at = this.place(s, p, 0);
      keepOut(s.near, at, s.room);
      [p.x, p.z] = at;
      p.ox = p.x;
      p.oz = p.z;
      p.h = u.h;
    }
  }

  dress(kind, u) {
    if (kind === 'sergeant') return u.look;
    if (kind === 'priest' || kind === 'surgeon') return kind;
    if (onFoot(u) && kind !== 'drummer') return kind === 'ensign' ? u.look : u.side ? 'capA' : 'capF';
    if (kind === 'officer' || kind === 'ensign') return u.side ? 'offA' : 'offF';
    if (kind === 'captain') return u.side ? 'capA' : 'capF';
    if (kind === 'cornet') return u.look;
    return livery(u);
  }

  leave(s) {
    for (const f of s.colours) this.troops.men.scene.remove(f.group);
  }

  // ---------- where they belong ----------
  /** Is an enemy near? Looked up twice a second. */
  watch(s) {
    const { units, t } = this.troops,
      { u } = s;
    if (Math.abs(t - s.looked) < 0.5) return;
    s.looked = t;
    const R = PEOPLE.clear + (s.calm ? 0 : 40);
    s.calm =
      (u.state === 'steady' || u.state === 'moving') &&
      !s.box &&
      !units?.some(
        o => o.side !== u.side && o.state !== 'gone' && o.state !== 'broken' && hypot(o.x - u.x, o.z - u.z) < R,
      );
  }

  /** on: metres that the ranks have gone forward to meet the enemy. */
  place(s, p, on) {
    const { form, files } = s,
      { role, seed } = p,
      loose = s.u.state === 'broken' ? 1 : s.mess; // as in Troops.place()
    let { c, r, aside, back } = role,
      face = 0;
    if (s.div > 1 && s.foot) {
      // in divisions the drums go before the first one, the others in the room between two
      const per = Math.ceil(files / s.div);
      if (role.col === 'rear') c = 3 + (c % 5);
      else if (role.col !== undefined || p.kind === 'drummer') {
        const i = role.col ?? 5;
        c = max(
          1,
          files -
            round(per / 2) -
            2 +
            (i % 3) * 2 +
            (role.c > files * 0.7 ? 1 : role.c < files * 0.3 ? -1 : 0) * min(6, per * 0.3),
        );
        r = 0;
        back = -2.2 - floor(i / 3) * 1.5;
      } else if (r === form.ranks - 1 && back > 0) back = 1.3;
    } else if (s.calm && role.fore && (p.kind !== 'priest' || preaches(s.u, this.troops.t))) {
      ({ r, back } = role.fore);
      face = role.fore.turn ?? 0;
    }
    const line = s.div === 1 && s.brace;
    if (line) [r, back] = sheltered(line, form.ranks, r, back);
    const q = r * files + c,
      o = s.box ? square(q, files, form, s.box, SPOT) : stand(q, files, s.div, form, SPOT);
    if (line) bend(o, q, files, form, line);
    const turn = s.box || line ? o.turn : 0;
    if (s.box) {
      const in_ = half(files, form) - form.ranks * form.rank - 1.5; // what room there is inside the square
      back = min(back, max(1.3, in_));
    }
    aside += (seed - 0.5) * (0.12 + 13.9 * loose);
    back += (((seed * 917) % 1) - 0.5 + 0.2 * loose) * (0.2 + 23.8 * loose);
    const l = o.right + cos(turn) * aside + sin(turn) * back,
      b = o.back + cos(turn) * back - sin(turn) * aside - on,
      { right, ahead } = this.troops.aside(s, l, -b),
      k = cos(s.h),
      n = sin(s.h);
    return [s.x - k * right + n * ahead, s.z + n * right + k * ahead, turn + face];
  }

  walk(s, units, dt) {
    if (!s.crew) return;
    const { u, foot } = s,
      broken = u.state === 'broken',
      melee = u.state === 'melee',
      on = melee ? this.troops.contact(u, units) : 0,
      top = max(u.speed * 1.35, foot ? 2.1 : melee ? 5 : 2.6);
    this.watch(s);
    for (const p of s.crew) {
      if (broken) {
        // they run with the men, the officers last
        if (hypot(p.x - s.x, p.z - s.z) > u.w / 2 + 90) {
          [p.x, p.z] = this.place(s, p, 0); // the battle has jumped
          p.ran = '';
        }
        p.ox = p.x;
        p.oz = p.z;
        p.off = 1;
        if (p.ran !== s.mind.state) Object.assign(p, { ran: s.mind.state, fx: p.x - s.x, fz: p.z - s.z, go: this.troops.t + 1 + (p.kind === 'officer' || p.flag ? 3 : 2) * p.seed }); // prettier-ignore
        if (dt > 0 && this.troops.t > p.go) run(this.troops.minds, s, p, dt);
        continue;
      }
      p.ran = '';
      const task = p.after ? null : this.duty(s, p),
        to = p.after ? [p.after.at.x, p.after.at.z, 0] : (task ?? this.place(s, p, on)),
        dx = to[0] - p.x,
        dz = to[1] - p.z,
        d = hypot(dx, dz),
        wx = p.x - p.ox, // the way he went since the last picture
        wz = p.z - p.oz;
      p.off = d;
      p.ox = p.x;
      p.oz = p.z;
      if (!(dt > 0)) continue;
      if (d > (s.near.solid.length ? 150 : 60)) {
        keepOut(s.near, to, s.room);
        [p.x, p.z] = to;
        [p.ox, p.oz] = to;
      } else if (d > 0.01) {
        const slack = !task && s.mess > 0.12 ? min(1, max(0, (d - 1) / 2)) : 1,
          go = min(d * min(1, dt / 0.45), (d > 9 ? top * 1.25 : top) * dt) * slack,
          at = [p.x + (dx / d) * go, p.z + (dz / d) * go];
        if (s.near.solid.length) keepOut(s.near, at, s.room, d > 0.5 ? to : null, [p.x, p.z], go);
        [p.x, p.z] = at;
      }
      const away = u.fall || u.about ? wrap((u.fall ? atan2(u.fall[0] - u.x, u.fall[1] - u.z) : u.about) - s.h) : 0,
        // who has some way to go looks where he is going
        face = p.v > 0.5 && d > 1.2 ? atan2(dx, dz) : s.h + (away || to[2]);
      p.h += wrap(facing(face, wx, wz, p.v, foot || d > 1.5 ? 4 : FACING.horse) - p.h) * min(1, dt * 3.5);
    }
  }

  /**
   * Sergeants, and the officers behind the ranks, see to the files nearest to them: where men edge back they go and push them into their
   * places. Returns where to stand for that, or null.
   */
  duty(s, p) {
    const { t, minds } = this.troops,
      behind = p.role.back > 0 && (p.kind === 'sergeant' || p.kind === 'officer');
    if (!s.foot || !behind || s.box || s.brace || s.div > 1 || p.flag) return null;
    if (p.task === undefined || (p.task < 0 && t > (p.sees ?? 0))) {
      p.sees = t + 0.8 + 1.4 * random();
      p.task = minds.weakest(s, p.role.c, p.kind === 'sergeant' ? 7 : 11, i =>
        s.crew.some(o => o !== p && o.task >= 0 && hypot(s.px[o.task] - s.px[i], s.pz[o.task] - s.pz[i]) < 2),
      );
      p.push = 0;
      p.sent = t;
    }
    const i = p.task;
    if (!(i >= 0)) return null;
    if ((p.push && t > p.push) || t - p.sent > 9 || !s.grid.includes(i)) {
      p.task = -1;
      return null;
    }
    const n = sin(s.h),
      c = cos(s.h),
      at = [s.px[i] - n * 0.75, s.pz[i] - c * 0.75, 0];
    if (!p.push && hypot(at[0] - p.x, at[1] - p.z) < 0.55) {
      p.push = t + 2 + 1.5 * random();
      minds.steady(s, s.px[i], s.pz[i]);
    }
    return at;
  }

  /** After the men of the unit in 'apart', in the same order in which settle() takes them back. */
  crowd(s, heavy, fights) {
    const { apart } = this.troops,
      { side } = s.u;
    for (const p of s.crew) {
      const gives = heavy * (p.off < 0.35 ? 0.6 : 1),
        busy = (p.off > 0.6 ? 1 : 0) | fights;
      const at = s.foot
        ? apart.man(p.x, p.z, gives, busy, side)
        : apart.horse(p.x, p.z, sin(p.h), cos(p.h), gives, busy, side);
      apart.near(at, s.near.solid);
    }
  }

  /** k: the number of the first of them in 'apart', or less than 0 if they are not in it. */
  settle(s, k, dt) {
    const { apart } = this.troops;
    for (const p of s.crew) {
      if (k >= 0) {
        const at = [apart.x[k], apart.z[k++]];
        if (s.near.solid.length && (at[0] !== p.x || at[1] !== p.z)) keepOut(s.near, at, s.room * 0.7);
        [p.x, p.z] = at;
      }
      if (dt > 0) p.v += (min(9, hypot(p.x - p.ox, p.z - p.oz) / dt) - p.v) * min(1, dt * 6);
    }
  }

  // ---------- losses ----------
  /** A man of the unit has fallen: now and then it is one of these as well. */
  hit(s, ball) {
    const { crew, u } = s;
    if (!crew.length) return;
    let p;
    // a cannonball goes on through whoever stands in its way behind the ranks
    if (ball) p = random() < 0.5 && crew.find(o => inWay(o, ball));
    else if (random() < crew.length / max(1, u.men)) p = crew[floor(random() * crew.length)];
    if (!p) return;
    crew.splice(crew.indexOf(p), 1);
    const b = this.troops.body(u, p.x, p.z, p.h, p.seed, 0);
    Object.assign(b, { row: p.row, kind: p.kind });
    if (s.foot) Object.assign(b, { figure: 'person', bears: 2 });
    goesDown(b, ball, { h: p.h, v: p.v });
    b.thing = s.foot && !(p.kind === 'officer' && onFoot(u)) ? THING[p.kind] : undefined;
    if (!p.flag) return;
    // the colour lies where it fell until somebody takes it up
    Object.assign(p.flag, { held: 0, drops: 1 });
    if (u.state === 'broken') return;
    const next = crew
      .filter(o => !o.flag && (s.foot ? o.kind === 'sergeant' || o.kind === 'officer' : o.kind === 'captain'))
      .sort((a, o) => hypot(a.x - p.x, a.z - p.z) - hypot(o.x - p.x, o.z - p.z))[0];
    if (next) Object.assign(next, { flag: p.flag, after: p.flag, role: p.role, kind: p.kind, off: 99 });
  }

  /** One of them has a thing in his hands while somebody else moves him: js/afoot/. now: as in Men.put(). */
  gives(thing, { x, z, h, seed }, now, row, figure = 'musket') {
    const { men } = this.troops;
    men.pose(this.things[thing], figure, x, men.height(x, z), z, h, ...now, 0, row, seed, 0.1, 1);
  }

  /** What a fallen man had in his hands lies with him. */
  drop(b) {
    const { men } = this.troops;
    men.pose(
      this.things[b.thing],
      'musket',
      b.x,
      men.height(b.x, b.z),
      b.z,
      b.h,
      b.clip,
      b.t,
      b.clip,
      b.t,
      0,
      0,
      b.row,
      b.seed,
      0.5,
      1,
    );
  }

  // ---------- what they do ----------
  /** Whose drums beat, and how: brigade to 'march' or 'attack'. */
  beats() {
    const { units, t } = this.troops;
    if (Math.abs(t - this.beatAt) < 0.25) return this.beat;
    this.beatAt = t;
    this.beat.clear();
    const all = new Map();
    for (const u of units) {
      if (u.type !== 'foot' || u.state === 'gone' || u.state === 'broken') continue;
      const key = u.b ?? u,
        g = all.get(key) ?? { n: 0, go: [] };
      all.set(key, g);
      g.n++;
      if (u.state === 'moving') g.go.push(u);
    }
    for (const [b, { n, go }] of all) {
      if (!go.length || go.length < n * PEOPLE.share) continue;
      const near =
        b.order === 'attack' &&
        go.some(u =>
          units.some(
            e =>
              e.side !== u.side &&
              e.state !== 'gone' &&
              e.state !== 'broken' &&
              hypot(u.x - e.x, u.z - e.z) < PEOPLE.attack,
          ),
        );
      this.beat.set(b, near ? 'attack' : 'march');
    }
    return this.beat;
  }

  /** The movement for a man on foot, and how fast to play it. */
  act(s, p, beat) {
    const { u } = s,
      { v, kind } = p,
      go = v > 0.25,
      run = v > 2.1,
      pace = run ? v / 3 : v / 1.35,
      pick = (still, walk, fast) => (run ? [C[fast], pace] : go ? [C[walk], pace] : [C[still], 0.85 + p.seed * 0.3]);
    const does = u.does && person(this.troops, s, p);
    if (does) return does;
    if (p.after || (kind === 'ensign' && !p.flag)) return pick('gStand', 'gWalk', 'gRun');
    if (kind === 'ensign')
      return s.calm && s.div < 2 // in a column there is no room for it behind him
        ? pick('colShoulder', 'colMarch', 'colHipRun')
        : pick('colHip', 'colHipWalk', 'colHipRun');
    if (p.task >= 0 && p.push && !run) return [C[kind === 'sergeant' ? 'armPush' : 'armUrge'], 1];
    if ((kind === 'officer' && !onFoot(u)) || kind === 'sergeant') return pick('armPlant', 'armTrail', 'armRun');
    const plays = beat && u.state === 'moving';
    if (kind === 'drummer') {
      if (plays && !run) return go ? [C.drMarch, pace] : [C.drBeat, 1];
      return pick('drRest', 'drRestWalk', 'drRestRun');
    }
    if (kind === 'fifer') {
      if (plays && !run) return go ? [C.fifePlay, pace] : [C.fifeStand, 1];
      return pick('fifeRest', 'fifeRestWalk', 'armRun');
    }
    return pick((p.seed * 71) % 1 < 0.5 ? 'gStand' : 'gLook', 'gWalk', 'gRun');
  }

  ride(s, p) {
    const base = p.v < 0.3 ? 0 : p.v < 2 ? 1 : p.v < 4.6 ? 2 : p.v < 7 ? 3 : 4,
      rate = [0.85 + p.seed * 0.3, p.v, p.v / 3.8, p.v / 6.8, p.v / 7.5][base],
      name = ['hStand', 'hWalk', 'hTrot', 'hGallop', 'hCharge'][base];
    let hands = p.kind === 'cornet' && (!p.flag || p.after) ? '' : (RIDES[p.kind] ?? '');
    if (hands === 'R' && PEOPLE.trumpets(s.u)) hands = 'T';
    if (hands === 'K' && PEOPLE.kettles(s.u)) hands = 'D';
    return [C[name + hands], rate, hands];
  }

  show(s, dt) {
    const { troops, things } = this,
      { men } = troops,
      { foot, u } = s,
      list = CLIPS[foot ? 'foot' : 'horse'],
      figure = foot ? 'person' : 'horse',
      beat = foot && this.beats().get(u.b ?? u);
    for (const p of s.crew) {
      const [clip, rate, hands] = foot ? (troops.steel.leader(s, p, dt) ?? this.act(s, p, beat)) : this.ride(s, p);
      if (clip !== p.clip) {
        Object.assign(p, { was: p.clip, wasT: p.t, bl: 1, clip });
        // drummers of one battalion keep together, or nearly
        p.t =
          clip === C.drMarch || clip === C.drBeat || clip === C.fifePlay
            ? (troops.t + p.seed * 0.09) % list[clip].dur
            : p.seed * 4;
      }
      p.t = foot && hands !== undefined ? hands : (p.t + dt * rate) % list[clip].dur; // foot: 'hands' are seconds into it
      if (p.bl > 0) p.bl = max(0, p.bl - dt * 3.5);
      troops.minds.person(s, p, dt);
      const own = [p.clip, p.t, p.was, p.wasT, p.bl],
        q = men.put(
          figure,
          p.x,
          p.z,
          p.h,
          ...own,
          foot ? (p.kind === 'priest' || p.kind === 'surgeon' ? 4 : 0) : hands ? 8 : 0,
          p.row,
          p.seed,
          0.1,
          u.side,
        );
      if (p.flag) this.colour(p, foot, own, dt);
      if (q === undefined) continue;
      const y = men.height(p.x, p.z),
        draw = k => men.pose(things[k], foot ? 'musket' : 'horse', p.x, y, p.z, p.h, ...own, 0, p.row, p.seed, 0.1, 1),
        near = q < PEOPLE.fine ** 2;
      if (!foot) {
        if (hands === 'R' || hands === 'T') draw('trumpet');
        else if (hands === 'K' || hands === 'D') draw(p.kind === 'kettledrummer' ? 'kettles' : 'sideDrum');
        continue;
      }
      if (THING[p.kind] && !p.after && !(p.kind === 'officer' && onFoot(u))) draw(THING[p.kind]);
      if (!near) continue;
      if (p.kind === 'drummer') draw('sticks');
      else if (p.kind === 'officer' || p.kind === 'ensign') draw('sash');
      if (clip === C.colHip || clip === C.colHipWalk || clip === C.colHipRun) draw('sword');
    }
    for (const f of s.colours) if (f.drops) this.sink(f, dt);
  }

  /** The colour in his hand, or on its way there. */
  colour(p, foot, own, dt) {
    const { men, set } = this.troops,
      { flag } = p;
    if (p.after) {
      if (p.off > 0.9) return;
      p.after = null;
      flag.drops = 0;
    }
    flag.held = min(1, flag.held + dt / 0.9);
    men.bone(foot ? 'musket' : 'horse', foot ? 11 : 18, p.x, p.z, p.h, ...own, p.seed, M);
    AT.setFromMatrixPosition(M);
    WAY.setFromMatrixColumn(M, 2).normalize();
    const k = flag.held * flag.held * (3 - 2 * flag.held);
    flag.at.lerp(AT, k);
    flag.way.lerp(WAY, k).normalize();
    flag.lies *= 1 - k;
    set.flags.hold(flag, flag.at, flag.way, sin(p.h) * p.v, cos(p.h) * p.v, flag.lies);
  }

  /** It falls to the ground and lies there. */
  sink(f, dt) {
    const { men, set } = this.troops,
      k = min(1, dt * 2.6),
      way = atan2(f.way.x, f.way.z);
    f.lies += (1 - f.lies) * k;
    f.at.y += (men.height(f.at.x, f.at.z) + 0.07 - f.at.y) * k;
    f.way.lerp(WAY.set(sin(way), 0.02, cos(way)), k).normalize();
    set.flags.hold(f, f.at, f.way, 0, 0, f.lies);
  }
}

/** Does he stand where this cannonball goes on, within some metres behind the man it struck? */
function inWay(p, { x, z, h }) {
  const on = (p.x - x) * sin(h) + (p.z - z) * cos(h),
    aside = (p.x - x) * cos(h) - (p.z - z) * sin(h);
  return on > -0.5 && on < 12 && Math.abs(aside) < 0.45;
}
