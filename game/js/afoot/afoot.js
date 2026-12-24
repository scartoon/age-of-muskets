// Dragoons who fight on foot: how the men get down, tie their horses together and form up before them, who stays with the horses, and how they
// mount again. The battle only says that they do it and where (u.afoot, see rules.js); it never reads anything from here.
//
// A camp is the horses of one squadron and the men who belong to them. While the men get down or up, the camp moves them (s.camp is set and
// Troops leaves them alone); while they fight, they are an ordinary unit on foot, and only the horses and their holders are here.
import { C, CLIPS } from '../content/clips.js';
import { atan2, ceil, cos, floor, hypot, max, min, PI, sin, wrap } from '../core/maths.js';
import { keepOut, OPEN, part } from '../field/obstacles.js';
import { extent, stand } from '../field/shape.js';
import { roles } from '../regiment/people.js';
import { STIRRUP } from './clips.js';
import { bridle } from './shapes.js';
import { handmade } from '../draw/kit.js';
import { abreast, CHANGE, dress, FORM, frontOf, held, line, ranked } from './rules.js';

export const CAMP = {
  down: [1.5, 5], // seconds until a man swings himself down: the first, and by how much they differ
  ties: 11, // seconds after the order at which the front rank leaves the horses; the others follow
  after: 1.8, // seconds from one rank to the next
  close: [0.8, 0.84], // tied together the horses stand closer: share of the room between files, between ranks
  walk: 1.5, // metres a second
  run: 2.6,
  kept: 2, // seconds that a man is held up before he climbs over what lies in his way
  led: [1.6, 170], // horses that are led away: metres a second, and how far one sees them go
  fine: 80, // metres from the eye within which the bridles between the horses are drawn
};
const SPOT = {},
  HEAD = [0.62, 1.12]; // where a man stands at the head of his horse: metres to its left, ahead
const own = (seed, k) => (seed * k) % 1;

export class Dismounts {
  constructor(troops) {
    this.troops = troops;
    this.camps = new Map();
    this.shown = []; // the holders, for who.js
    this.tie = troops.men.tool(handmade(bridle()), 1000, 'horse');
  }

  clear() {
    this.camps.clear();
    this.shown.length = 0;
  }

  // ---------- the camp ----------
  /** Before the units take their step. */
  watch(units, eye, seen) {
    const { set, near, t } = this.troops;
    for (const u of units) {
      const A = u.afoot;
      let c = this.camps.get(u);
      if (c && c.A !== A && A) c = void this.camps.delete(u);
      if (!A || c || u.state === 'gone' || !seen(u)) continue;
      if (hypot(A.x - eye.x, A.z - eye.z) - (A.w || u.w) / 2 > set.reach) continue;
      this.camps.set(u, (c = this.pitch(u, A, near.get(u))));
      if (A.hold === 0 && A.on !== 'off')
        this.camps.delete(u); // led away before anybody looked
      else if (this.moves(c)) for (let T = 0; T < t - A.since - 0.3; T += 0.3) this.step(c, T, 0.3); // they have begun already
    }
  }

  /** Are its men on their way down or up? Then the camp has them. */
  moves(c) {
    const { on, since } = c.A;
    return (on === 'off' || on === 'up') && c.u.afoot === c.A && this.troops.t - since < CHANGE + 3;
  }

  /** The camp that has the men of this unit now, or null. */
  leads(u) {
    const c = this.camps.get(u);
    return c && this.moves(c) ? c : null;
  }

  pitch(u, A, s) {
    const { t, set, minds } = this.troops,
      form = set.horse,
      rider = s && !s.foot ? s : null,
      files = rider?.files ?? ceil(u.men0 / form.ranks),
      hold = held(u),
      k = cos(A.h),
      n = sin(A.h),
      c = { u, A, k, n, hold, row: dress(u), horses: [], men: [], front: -1e9, gone: 0, at: OPEN, back: 0 },
      list = roles({ ...u, type: 'horse' }, files, form.ranks),
      taken = new Set(list.filter(r => r.takes).map(r => r.c)),
      N = floor(A.men ?? u.men),
      late = A.on !== 'off', // the horses have been tied already
      put = (a, b, seed, h = 0) => {
        const g = { a, b, ca: a, cb: b, a0: a, b0: b, h, seed, tied: false, alone: true, group: null, kin: null, man: null, clip: C.hStand, t: seed * 4 };
        c.horses.push(g);
        return g;
      }; // prettier-ignore
    c.at = set.solid?.near(A.x, A.z, A.h, (A.w || u.w) + 8, 22, 0.8) ?? OPEN;
    const groups = Array.from({ length: hold }, (_, g) => ({ a: 0, n: 0, from: ceil((g * files) / hold), to: ceil(((g + 1) * files) / hold) - 1 })), // prettier-ignore
      grid = [];
    for (let q = 0; q < files * form.ranks; q++) {
      const i = rider ? rider.grid[q] : q < N && !taken.has(q) ? q : -1;
      if (i < 0) continue;
      const seed = rider ? rider.seed[i] : (((i + 1) * 0.618034 + u.seed * 7.13) % 1) * 0.998 + 0.001; // as in Troops.muster()
      stand(q, files, 1, form, SPOT);
      const col = q % files,
        row = floor(q / files),
        [a, b] = [-SPOT.right, -SPOT.back],
        g = put(a, b, seed);
      if (rider) {
        [g.a0, g.b0] = this.local(c, rider.px[i], rider.pz[i]);
        g.h = wrap(rider.ph[i] - A.h);
      }
      const group = groups[min(hold - 1, floor((col * hold) / files))],
        mid = -((group.from + group.to) / 2 - (files - 1) / 2) * form.file,
        front = ((form.ranks - 1) / 2) * form.rank;
      Object.assign(g, { group, alone: false, col, rank: row, ca: mid + (a - mid) * CAMP.close[0], cb: front - (front - b) * CAMP.close[1] }); // prettier-ignore
      Object.assign(group, { a: mid, front });
      grid[q] = g;
      if (col > group.from && grid[q - 1]) g.kin = grid[q - 1]; // the horse on its left, to which it is tied
      c.front = max(c.front, front);
      c.men.push((g.man = this.man(c, g, { at: i, seed, rank: row, col })));
    }
    // two or three men of each troop stay with the horses, from the rear rank
    for (const g of groups) {
      const mid = (g.from + g.to) / 2,
        m = c.men
          .filter(m => m.horse.group === g && !m.holds)
          .sort((p, q) => q.rank - p.rank || Math.abs(p.col - mid) - Math.abs(q.col - mid))[0];
      if (m) Object.assign(m, { holds: g });
    }
    // the captain, the cornets and the drummers
    for (const [i, role] of list.entries()) {
      const p = rider?.crew.find(p => p.k === i),
        seed = (((i + 1) * 0.618034 + u.seed * 3.71) % 1) * 0.998 + 0.001;
      if (rider && !p) continue;
      stand(role.r * files + role.c, files, 1, form, SPOT);
      const g = put(-SPOT.right - role.aside, -SPOT.back - role.back, seed);
      if (p) [g.a0, g.b0] = this.local(c, p.x, p.z);
      c.men.push((g.man = this.man(c, g, { p, k: i, kind: role.kind, seed, rank: 0, at: -1 })));
    }
    for (const g of c.horses) {
      if (late) Object.assign(g, { a0: g.ca, b0: g.cb, tied: true });
      this.settleHorse(c, g, late ? 1 : 0);
    }
    if (!rider) for (const m of c.men) this.beside(m, late ? HEAD : [0, 0]);
    c.order = c.men.filter(m => !m.holds && m.k === undefined).sort((p, q) => p.rank - q.rank || p.col - q.col);
    for (const m of c.men) if (m.holds && late) this.keeps(c, m);
    if (A.on === 'up') this.returns(c, null);
    c.since = t;
    c.minds = minds;
    return c;
  }

  man(c, horse, more) {
    return { horse, x: 0, z: 0, h: 0, v: 0, ox: 0, oz: 0, stage: 'ride', way: [], clip: C.hStand, t: more.seed * 4, was: C.hStand, wasT: 0, bl: 0, dead: false, spot: false, ...more }; // prettier-ignore
  }

  /** From the field into metres to the left of the middle of the horses and ahead of it, and back. */
  local({ A, k, n }, x, z) {
    return [(x - A.x) * k - (z - A.z) * n, (x - A.x) * n + (z - A.z) * k];
  }
  world({ A, k, n, back }, a, b) {
    b -= back;
    return [A.x + k * a + n * b, A.z - n * a + k * b];
  }

  /** f: how far this horse has gone from its place in the rank to its place in the group. */
  settleHorse(c, g, f) {
    const p = this.world(c, g.a0 + (g.ca - g.a0) * f, g.b0 + (g.cb - g.b0) * f);
    if (c.at.solid.length && !c.back) keepOut(c.at, p, 0.8);
    [g.x, g.z] = p;
    g.way = c.A.h + g.h * (1 - f) + (own(g.seed, 97) - 0.5) * 0.14;
    if (c.back || c.turn) g.way += PI * min(1, (c.turn ?? 0) / 4) * (g.seed > 0.5 ? 1 : -1);
  }

  /** He is at his horse: at its stirrup, at its head, or in the saddle [0, 0]. */
  beside(m, [a, b]) {
    const { x, z, way } = m.horse;
    m.x = m.ox = x + cos(way) * a + sin(way) * b;
    m.z = m.oz = z - sin(way) * a + cos(way) * b;
    m.h = way;
  }

  /** He stands before the horses of his group, or holds the reins of the first of them, looking at them. */
  keeps(c, m) {
    const g = m.holds;
    [m.x, m.z] = this.world(c, g.a + (own(m.seed, 31) - 0.5) * 0.8, c.front + 2.2);
    Object.assign(m, { ox: m.x, oz: m.z, stage: 'hold', h: c.A.h + PI + (own(m.seed, 53) - 0.5) * 0.9, clip: C.holds });
  }

  // ---------- where the men form ----------
  /** Each finds his place in the ranks: the same sums as Troops.place() makes when the unit has become foot. */
  forms(c) {
    const { u } = c,
      T = line(u),
      list = c.order.filter(m => !m.dead),
      n = min(list.length, max(0, floor(u.men) - c.hold - 2)),
      files = abreast(n, c.up ? u.full || u.w : frontOf(u.men)),
      [wide, deep] = extent(files, 1, FORM),
      near = this.troops.set.solid?.near(T.x, T.z, T.h, wide, deep + 2, 0.4, 0) ?? OPEN, // as in Troops.look()
      k = cos(T.h),
      s = sin(T.h);
    for (const [j, m] of list.entries()) {
      stand(j, files, 1, FORM, SPOT);
      const file = SPOT.right + (m.seed - 0.5) * 0.22,
        b = SPOT.back + (own(m.seed, 917) - 0.5) * 0.24,
        l = near.solid.length ? part(near, file, -b) : file;
      m.to = [T.x - k * l - s * b, T.z + s * l - k * b];
    }
    const foot = roles({ ...u, type: 'foot' }, files, FORM.ranks),
      as = {
        u,
        form: FORM,
        files,
        div: 1,
        x: T.x,
        z: T.z,
        h: T.h,
        near,
        mess: 0,
        foot: true,
        calm: false,
        gaps: [],
        deep,
      };
    for (const m of c.men) if (m.k !== undefined) m.to = this.troops.people.place(as, { role: foot[m.k], seed: m.seed, kind: foot[m.k].kind }, 0); // prettier-ignore
    c.faces = T.h;
    if (near.solid.length) for (const m of c.men) if (m.to) keepOut(near, m.to, 0.4);
  }

  /** They go back to their horses. s: the unit on foot, if it was in view. */
  returns(c, s) {
    c.up = true;
    if (!s) this.forms(c);
    for (const m of c.men) {
      if (m.holds) continue;
      if (s) {
        const q =
          m.k !== undefined ? m.p : m.at >= 0 ? { x: s.px[m.at], z: s.pz[m.at], h: s.ph[m.at], v: s.v[m.at] } : null;
        if (q) Object.assign(m, { x: q.x, z: q.z, h: q.h, v: q.v ?? 0 });
        else m.dead = true;
      } else [m.x, m.z] = m.to;
      Object.assign(m, { ox: m.x, oz: m.z, stage: 'back', way: null, go: 0.4 + (2 - m.rank) * CAMP.after + 1.6 * own(m.seed, 71) }); // prettier-ignore
      this.play(m, m.k === undefined ? C.stand : C.gStand, 0);
      m.bl = 0;
    }
  }

  // ---------- from horsemen to foot and back ----------
  /** The unit comes into view, or has changed: who its men are, and where. Troops.muster() asks; null if there is no camp. */
  hand(u) {
    const c = this.camps.get(u);
    if (!c) return null;
    const foot = u.type === 'foot',
      n = ranked(u);
    if (foot) {
      const men = c.order.filter(m => !m.dead).slice(0, n);
      for (const m of c.order) m.at = -1;
      men.forEach((m, i) => (m.at = i));
      return { c, men, n: men.length, placed: m => m?.stage === 'form' || m?.stage === 'go' };
    }
    // in the saddle again: the first rank from the right hand to the left, and the places of the cornets stay free
    const files = ceil(u.men0 / this.troops.set.horse.ranks),
      free = new Set(roles({ ...u }, files, this.troops.set.horse.ranks).filter(r => r.takes).map(r => r.c)), // prettier-ignore
      live = c.men.filter(m => !m.dead && m.k === undefined).sort((p, q) => p.rank - q.rank || p.col - q.col),
      men = [];
    for (let i = 0, j = 0; i < n; i++) men[i] = free.has(i) ? null : (live[j++] ?? null);
    for (const m of live) m.at = men.indexOf(m);
    return { c, men, n, placed: m => !!m };
  }

  /** After hand(), when the new unit s has its men and people. */
  join(s, { c, men, placed }) {
    s.who = men;
    for (const p of s.crew ?? []) {
      const m = c.men.find(m => m.k === p.k);
      if (!m || m.dead) continue;
      m.p = p;
      if (placed(m)) Object.assign(p, { x: m.x, z: m.z, ox: m.x, oz: m.z, h: m.h });
    }
  }

  /** Is this man of a unit that a camp leads out of the saddle? */
  down(s, i) {
    const m = s.camp && s.who?.[i];
    return !!m && m.stage !== 'ride';
  }

  // ---------- their steps ----------
  /** After the units have taken theirs. */
  move(dt) {
    const { near, t } = this.troops;
    for (const [u, c] of this.camps) {
      const s = near.get(u);
      if (u.afoot !== c.A) {
        this.strike(c);
        continue;
      }
      if (this.moves(c)) {
        if (s && !s.who) s.who = this.known(c, s);
        if (c.A.on === 'up' && !c.up) this.returns(c, s?.foot ? s : null);
        if (s) this.losses(c, s);
        if (dt > 0) this.step(c, t - c.A.since, dt);
        if (s) this.tell(c, s);
      } else {
        for (const g of c.horses) this.settleHorse(c, g, 1);
        for (const m of c.men) if (m.holds && m.stage !== 'hold') this.keeps(c, m);
        if (c.A.hold === 0 || u.state === 'gone') this.lead(c, dt);
      }
    }
  }

  /** s was drawn before the camp was: its men by their numbers. */
  known(c, s) {
    const who = [];
    for (const m of c.men) if (m.at >= 0) who[m.at] = m;
    return s.foot === (c.A.on === 'up') ? who : [];
  }

  losses(c, s) {
    const alive = new Set(s.grid);
    for (const m of c.men)
      if (m.k !== undefined) m.dead ||= !!m.p && !s.crew?.includes(m.p);
      else if (m.at >= 0 && s.who[m.at] === m && !alive.has(m.at)) m.dead = true;
  }

  /** What the others ask of a unit's men stays true: where each is and what he does. */
  tell(c, s) {
    for (const m of c.men) {
      const { p, at } = m;
      if (m.dead) continue;
      if (m.k !== undefined) {
        if (p) Object.assign(p, { ox: m.ox, oz: m.oz, x: m.x, z: m.z, h: m.h, v: m.v });
      } else if (at >= 0 && s.who[at] === m) {
        s.ox[at] = m.ox;
        s.oz[at] = m.oz;
        s.px[at] = m.x;
        s.pz[at] = m.z;
        s.ph[at] = m.h;
        s.clip[at] = s.pc[at] = m.clip;
        s.ct[at] = s.pt[at] = min(m.t, CLIPS[m.stage === 'ride' ? 'horse' : 'foot'][m.clip].dur);
      }
    }
  }

  /** The holders lead the horses away to the rear. */
  lead(c, dt) {
    c.turn = (c.turn ?? 0) + dt;
    c.back += dt * CAMP.led[0] * min(1, max(0, c.turn - 3) / 3);
    for (const m of c.men)
      if (m.holds) {
        Object.assign(m, { v: c.back ? CAMP.led[0] : 0 });
        [m.x, m.z] = this.world(c, m.holds.a + (own(m.seed, 31) - 0.5) * 0.8, c.front + 2.2);
        m.h = c.A.h + PI;
      }
    if (c.back > CAMP.led[1]) this.camps.delete(c.u);
  }

  /** All are in the saddle, or have run: the horses that nobody rides now are left standing. */
  strike(c) {
    const { loose, t } = this.troops;
    this.camps.delete(c.u);
    let n = 0;
    for (const g of c.horses)
      if (!g.man || g.man.dead)
        if (n++ < 12) {
          loose.add(c.u, g.x, g.z, g.way, g.seed, c.row, null, false);
          const p = loose.list.at(-1);
          Object.assign(p, { left: 0, looked: t });
        }
  }

  /** T: seconds since the order. */
  step(c, T, dt) {
    if (!c.up && !c.faces) this.forms(c);
    const f = c.up ? 1 - min(1, T / 9) : min(1, max(0, (T - CAMP.ties - 9) / 11));
    for (const g of c.horses) {
      this.settleHorse(c, g, f * f * (3 - 2 * f));
      g.tied = c.up ? T < 14 + 6 * own(g.seed, 13) : T > 9 + 3 * own(g.seed, 13);
    }
    for (const m of c.men) if (!m.dead) this[c.up ? 'mounts' : 'leaves'](c, m, T, dt);
  }

  /** One man on his way from the saddle to his place in the ranks, or before the horses. */
  leaves(c, m, T, dt) {
    if (m.stage === 'ride') {
      this.beside(m, [0, 0]);
      m.t = (m.t + dt) % CLIPS.horse[C.hStand].dur;
      if (T < (m.kind === 'captain' ? 0.6 : CAMP.down[0]) + CAMP.down[1] * own(m.seed, 71)) return;
      m.stage = 'down';
      Object.assign(m, { clip: C.getDown, was: C.getDown, t: 0, wasT: 0, bl: 0 });
    }
    if (m.stage === 'down') {
      this.beside(m, [STIRRUP, 0]);
      if (!this.play(m, C.getDown, dt * (0.9 + 0.25 * own(m.seed, 37)))) return;
      Object.assign(m, { stage: 'tie', way: [] });
    }
    if (m.stage === 'tie') {
      const g = m.horse,
        there = this.go(c, m, this.by(g, HEAD), dt, 0.8, g.way - PI / 2, C.links);
      if (!there || T < CAMP.ties + m.rank * CAMP.after + 2 * own(m.seed, 71) - (m.kind === 'captain' ? 3 : 0)) return;
      m.stage = m.holds ? 'post' : 'go';
      // along the lane beside his horse to the front, and then to his place
      m.way = g.b0 > c.front + 1 ? [] : [this.world(c, this.lane(c, g), c.front + 2.1)];
      if (m.holds) m.way.push(this.world(c, m.holds.a + (own(m.seed, 31) - 0.5) * 0.8, c.front + 2.2));
      else m.way.push(m.to);
    }
    if (m.stage === 'post' || m.stage === 'go') {
      const last = m.way.length < 2,
        at = m.holds ? c.A.h + PI + (own(m.seed, 53) - 0.5) * 0.9 : c.faces;
      if (!this.go(c, m, m.way[0], dt, m.holds ? CAMP.walk : CAMP.run, last ? at : null, m.holds ? C.holds : null))
        return;
      if (!last) return void m.way.shift();
      m.stage = m.holds ? 'hold' : 'form';
    } else if (m.stage === 'form') this.go(c, m, m.to, dt, CAMP.walk, c.faces, null);
    else if (m.stage === 'hold') this.play(m, C.holds, dt);
  }

  /** And back: before the horses, along his lane to the stirrup, and up. */
  mounts(c, m, T, dt) {
    const g = m.horse;
    if (m.stage === 'hold') {
      this.play(m, C.holds, dt);
      if (T < 14 + 2 * own(m.seed, 71)) return;
      m.stage = 'back';
      m.way = null;
      m.go = 0;
    }
    if (m.stage === 'back') {
      if (T < m.go) return void this.play(m, m.holds ? C.holds : m.k === undefined ? C.stand : C.gStand, dt);
      m.way ??= g.b0 > c.front + 1 ? [null] : [this.world(c, this.lane(c, g), c.front + 2.1), null];
      const to = m.way[0] ?? this.by(g, [STIRRUP, 0.1]),
        last = !m.way[0];
      if (!this.go(c, m, to, dt, CAMP.run, last ? g.way : null, last ? C.slungWalk : null, 0.35)) return;
      if (!last) return void m.way.shift();
      Object.assign(m, { stage: 'loose', until: T + 0.8 + 1.4 * own(m.seed, 43) });
    }
    if (m.stage === 'loose') {
      this.go(c, m, this.by(g, [STIRRUP, 0.1]), dt, 1, g.way, C.links);
      if (T < m.until || c.horses.some(o => o.kin === g && o.tied)) return;
      m.stage = 'up';
    }
    if (m.stage === 'up') {
      const { x, z } = m;
      this.beside(m, [STIRRUP, 0]);
      m.x = x + (m.x - x) * min(1, dt * 5);
      m.z = z + (m.z - z) * min(1, dt * 5);
      if (!this.play(m, C.getUp, dt * (0.9 + 0.25 * own(m.seed, 37)))) return;
      Object.assign(m, { stage: 'ride', clip: C.hStand, was: C.hStand, t: g.t, bl: 0, v: 0 });
    }
    if (m.stage === 'ride') {
      this.beside(m, [0, 0]);
      m.t = (m.t + dt) % CLIPS.horse[C.hStand].dur;
    }
  }

  /** The lane on the left of his horse, in metres to the left of the middle. Who is behind the ranks takes the nearest one between two files. */
  lane(c, g) {
    const near = g.alone ? c.horses.filter(o => !o.alone).sort((p, q) => Math.abs(p.a0 - g.a0) - Math.abs(q.a0 - g.a0))[0] : g; // prettier-ignore
    return HEAD[0] + (near && Math.abs(near.a0 - g.a0) < 0.7 ? near : g).a0;
  }

  by(g, [a, b]) {
    return [g.x + cos(g.way) * a + sin(g.way) * b, g.z - sin(g.way) * a + cos(g.way) * b];
  }

  /** Towards a place. face: which way he looks when he is there. still: the movement then. True when he has come. */
  go(c, m, [x, z], dt, pace, face, still, close = 0.12) {
    const dx = x - m.x,
      dz = z - m.z,
      d = hypot(dx, dz),
      top = d > 2.5 ? pace * (0.88 + 0.24 * own(m.seed, 19)) : min(pace, 1.5),
      go = d < 0.04 ? 0 : min(d, top * dt, max(0.5 * dt, d * dt * 3)),
      on = face === null ? 0.9 : close;
    // is he kept from going on, by a fallen horse in his lane for example? Then he climbs over it: see walks()
    const got = hypot(m.x - m.ox, m.z - m.oz);
    m.kept = m.over > 0 ? 0 : max(0, (m.kept ?? 0) + (d > 0.5 && got < 0.35 * dt ? dt : -dt));
    m.over = m.kept > CAMP.kept ? 2.2 : max(0, (m.over ?? 0) - dt);
    m.ox = m.x;
    m.oz = m.z;
    if (go) {
      m.x += (dx / d) * go;
      m.z += (dz / d) * go;
    }
    m.v += (go / dt - m.v) * min(1, dt * 5);
    const to = d > 0.5 || face === null ? atan2(dx, dz) : face;
    m.h += wrap(to - m.h) * min(1, dt * 6);
    if (m.v > 0.35) this.play(m, this.gait(m), (dt * m.v) / (m.v > 2 ? 3 : 1.35));
    else this.play(m, still ?? (m.k === undefined ? C.stand : m.p?.flag ? C.colHip : C.gStand), dt);
    return d < on;
  }

  gait(m) {
    const run = m.v > 2;
    if (m.k === undefined) {
      // on his way to the ranks he has unslung his firelock
      if (m.stage === 'go' || m.stage === 'form') return run ? C.run : C.walk;
      return run ? C.slungRun : C.slungWalk;
    }
    if (m.p?.flag) return run ? C.colHipRun : C.colHipWalk;
    if (m.kind === 'dragoonDrummer') return run ? C.drRestRun : C.drRestWalk;
    return run ? C.gRun : C.gWalk;
  }

  /** Goes on in a movement. True when one that is not repeated has ended. */
  play(m, clip, dt) {
    if (m.clip !== clip)
      Object.assign(m, { was: m.clip, wasT: m.t, bl: 1, clip, t: CLIPS.foot[clip].loop ? m.seed * 4 : 0 });
    const { dur, loop } = CLIPS.foot[clip];
    m.t += dt;
    if (loop) m.t %= dur;
    m.bl = max(0, m.bl - dt * 3.5);
    return m.t >= dur;
  }

  // ---------- nobody through anybody ----------
  /** The ground the horses stand on, as in apart.js. */
  grounds() {
    const { set } = this.troops;
    return [...this.camps.values()].map(c => ({
      u: { state: 'steady' },
      x: c.A.x - c.n * c.back,
      z: c.A.z - c.k * c.back,
      s: c.n,
      c: c.k,
      a: (c.A.w || c.u.w) / 2 + 2,
      b: set.horse.rank * 1.5 + 2,
    }));
  }

  crowd(apart) {
    this.first = apart.n;
    for (const c of this.camps.values()) {
      const leads = this.moves(c);
      for (const g of c.horses) {
        const i = apart.body(g.x, g.z, 0, 0, c.u.side);
        for (let k = -1; k < 2; k++) apart.circle(i, sin(g.way) * k * 0.86, cos(g.way) * k * 0.86, 0.33);
      }
      for (const m of c.men) if (this.walks(m, leads)) apart.man(m.x, m.z, m.stage === 'hold' ? 0.2 : 1, m.v > 0.4 ? 1 : 0, c.u.side); // prettier-ignore
    }
  }
  walks(m, leads) {
    return !m.dead && !(m.over > 0) && (leads || m.holds) && !['ride', 'down', 'up', 'loose'].includes(m.stage);
  }

  settle(apart) {
    let i = this.first;
    for (const c of this.camps.values()) {
      const leads = this.moves(c);
      i += c.horses.length;
      for (const m of c.men)
        if (this.walks(m, leads)) {
          m.x = apart.x[i];
          m.z = apart.z[i++];
        }
    }
  }

  // ---------- drawn ----------
  /** Are the horses of this unit drawn here, and not far off as part of the whole army? */
  has(u) {
    return this.camps.has(u);
  }

  show(dt, eye) {
    const { men, t, near, people, kit } = this.troops;
    this.shown.length = 0;
    for (const c of this.camps.values()) {
      const { u, row } = c,
        leads = this.moves(c),
        s = near.get(u);
      for (const g of c.horses) {
        const m = g.man;
        if (m && !m.dead && leads && m.stage === 'ride') this.rider(c, m, dt);
        else {
          const walks = c.back > 0;
          g.t = (g.t + dt * (walks ? CAMP.led[0] : 1)) % CLIPS.horse[walks ? C.hWalk : C.hStand].dur;
          const clip = walks ? C.hWalk : C.hStand;
          men.bear(0, 0, 0.22 * sin(t * 0.23 + g.seed * 40));
          const q = men.put('loose', g.x, g.z, g.way, clip, g.t, clip, g.t, 0, 0, row, g.seed, 0.2, u.side);
          if (q < CAMP.fine ** 2 && g.tied && g.kin) men.pose(this.tie, 'horse', g.x, men.height(g.x, g.z), g.z, g.way, clip, g.t, clip, g.t, 0, 0, row, g.seed, 0.2, 1); // prettier-ignore
        }
      }
      men.bear();
      for (const m of c.men) {
        if (m.dead || m.stage === 'ride' || !(leads || m.holds)) continue;
        if (m.stage === 'hold' && !leads) this.play(m, m.v > 0.4 ? C.slungWalk : C.holds, dt);
        if (m.holds && m.stage === 'hold') this.shown.push(Object.assign(m, { kind: 'holder', side: u.side, now: 'He holds the horses' })); // prettier-ignore
        const now = [m.clip, m.t, m.was, m.wasT, m.bl],
          crew = m.k !== undefined,
          dress = crew ? (m.p?.row ?? row) : row,
          q = men.put(crew ? 'person' : 'musket', m.x, m.z, m.h, ...now, crew || u.side ? 0 : 4, dress, m.seed, 0.15, u.side); // prettier-ignore
        if (!crew) kit.put(q, { flint: true, charges: u.side, steel: 0, bare: 0 }, m.x, m.z, m.h, ...now, dress, m.seed, 0.1); // prettier-ignore
        else if (q !== undefined && m.kind === 'dragoonDrummer' && m.stage !== 'down' && m.stage !== 'up') people.gives('drum', m, now, dress); // prettier-ignore
        if (m.p?.flag) people.colour(m.p, true, now, dt);
      }
      if (leads && s) for (const f of s.colours) if (f.drops) people.sink(f, dt);
    }
    men.bear();
  }

  /** One who has not got down yet, or is up again. */
  rider({ u, row }, m, dt) {
    const { men, people } = this.troops,
      crew = m.k !== undefined,
      [clip, , hands] = crew ? people.ride({ u }, { kind: m.kind, flag: m.p?.flag, v: 0 }) : [C.hStand, 1, ''],
      now = [clip, m.t, clip, m.t, 0],
      dress = m.p?.row ?? row,
      q = men.put('horse', m.x, m.z, m.h, ...now, hands ? 8 : 0, dress, m.seed, 0.1, u.side);
    if (m.p?.flag) people.colour(m.p, false, now, dt);
    if (q !== undefined && hands === 'K') people.gives('sideDrum', m, now, dress, 'horse');
  }
}
