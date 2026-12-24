// What goes on in each man near the eye: what he notices, how afraid he is, where he looks and what he does about it. The rules are the
// same for every man in every battle; what differs is his courage and what happens near him. He only shows what the battle has
// decided: nobody here is hit, breaks or rallies unless his unit does. The evidence is in README.md.
import { C } from '../content/clips.js';
import { LOADING } from '../draw/load-poses.js';
import { ground } from '../field/apart.js';
import { abs, atan2, clamp, exp, floor, hypot, max, min, wrap } from '../core/maths.js';
import { Hurt } from './hurt.js';
import { run } from './way.js';

const { random } = Math; // looks only

/** Things that happen. R: metres within which one notices; stoop: how low one ducks right beside it, look: seconds one looks that way, fear: what it adds. OURS. */
export const HAPPENS = {
  ball: { R: 11, stoop: 1, look: 1.6, fear: 0.3 }, // a cannonball strikes the ground, or the men
  pass: { R: 6, stoop: 0.85, look: 0.5, fear: 0.07 }, // and flies past
  roll: { R: 4, stoop: 0.1, look: 1.4, fear: 0.08 }, // one comes rolling
  bullet: { R: 1.7, stoop: 0.45, look: 0.2, fear: 0.05 }, // musket balls that miss
  fall: { R: 2.7, stoop: 0, look: 1.5, fear: 0.12, down: 0.55 }, // the next man falls
  rout: { R: 16, stoop: 0, look: 2, fear: 0.16 }, // friends come running past
};
export const MIND = {
  sees: 450, // metres at which an enemy holds the eye
  hiss: 5, // balls that pass close for each that hits: far fewer than there were, or everybody would duck all the time. OURS
  wavers: 0.42, // fear at which a man begins to edge back
  back: 2.7, // metres that the most frightened man of the last rank goes back
  held: [3, 11], // seconds for which a sergeant's push keeps him in his place
};

const AIMS = new Set(['present', 'fire', 'kneelPresent', 'kneelFire', 'stoopPresent', 'stoopFire', 'pikeLevel', 'pikeBrace', 'pikeThrust', 'thrust', 'club'].map(n => C[n])), // prettier-ignore
  WORKS = new Set(Object.keys(LOADING).map(n => C[n]));
const smooth = x => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x)),
  up = u => u.state !== 'gone' && u.state !== 'broken' && u.men > 0;

export class Minds {
  constructor(troops) {
    this.troops = troops;
    this.new = []; // happenings that nobody has noticed yet: { x, z, t, kind }
    this.recent = []; // and those of the last moment, for the people outside the ranks
    this.formed = []; // the ground of every unit in order, for those who must go round it
    this.hurt = new Hurt(this);
  }

  /** Something happens at x, z; t: when, if not now. */
  happen(kind, x, z, t = this.troops.t) {
    if (this.new.length < 400) this.new.push({ kind, x, z, t });
  }

  /** A unit comes into view. */
  muster(s) {
    const n = s.u.men,
      f = () => new Float32Array(n);
    s.mind = {
      // of each man
      brave: Float32Array.from(s.seed, k => (((k * 271) % 1) + ((k * 733) % 1)) / 2), // most are middling
      fear: f(),
      shock: f(), // what has just frightened him; it wears off
      look: f(), // how he bears himself now: see Men.bear()
      down: f(),
      stoop: f(),
      turn: f(),
      toLook: f(),
      toDown: f(),
      next: f(), // when he looks elsewhere, seconds of battle
      since: f(),
      met: f().fill(-99), // what he noticed last: when, where, how strongly he ducks, how long he looks
      ex: f(),
      ez: f(),
      ducks: f(),
      looks: f(),
      nods: f(),
      back: f(), // metres he has edged back
      hold: f(), // he does not move before this moment
      held: f(), // somebody keeps him in his place until then
      go: f().fill(-1), // when he takes to his heels, once the unit is broken
      rival: new Int32Array(n).fill(-1), // hand to hand: whom he fights, a man of 'foe'
      close: f(), // see closes()
      foe: null,
      fx: f(), // his place in the running crowd, from its middle
      fz: f(),
      // and of all together
      shaken: this.shaken(s.u),
      near: 0,
      threat: null,
      watched: -1e9,
      routs: 0,
      uneasy: 0,
      state: s.u.state,
      t0: this.troops.t, // of battle, so that small numbers stay exact
    };
  }

  /** 0 firm, 1 about to break: from the unit's morale, which breaks at 24, and the share of its men lost in the last half minute. */
  shaken(u) {
    return clamp((70 - (u.morale ?? 70)) / 44 + 2 * (u.stung ?? 0), 0, 1);
  }

  /** Before everybody's step. */
  begin(units, eye) {
    const R = this.troops.set.reach + 80;
    this.eye = eye;
    this.formed.length = 0;
    for (const u of units)
      if (u.type !== 'gun' && up(u) && hypot(u.x - eye.x, u.z - eye.z) - u.w / 2 < R)
        this.formed.push(ground(u, this.troops.set[u.type]));
  }

  /** What has happened reaches those who are near enough. */
  notice() {
    const { t, near } = this.troops,
      wait = [];
    this.recent = this.recent.filter(e => t - e.t < 0.4 && t >= e.t);
    for (const e of this.new) {
      if (e.t > t) {
        wait.push(e);
        continue;
      }
      if (t - e.t > 1) continue; // the clock runs too fast to follow
      const H = HAPPENS[e.kind];
      this.recent.push(e);
      for (const s of near.values()) {
        const { u, mind: m } = s,
          reach = max(s.files * s.form.file, 12) / 2 + 14 + H.R + (u.state === 'broken' ? 30 : 0);
        if ((e.x - s.x) ** 2 + (e.z - s.z) ** 2 > reach * reach || e.from === u) continue;
        for (const i of s.grid) {
          if (i < 0) continue;
          const d = hypot(s.px[i] - e.x, s.pz[i] - e.z);
          if (d > H.R) continue;
          const k = 1 - (d / H.R) ** 2;
          m.shock[i] = min(1, m.shock[i] + H.fear * k * (1.3 - m.brave[i]));
          // old soldiers duck too (Davies at Dettingen, in Chandler, p. 208), some hardly at all
          const a = H.stoop * k * (1.15 - 0.75 * m.brave[i]) * (0.6 + 0.6 * random());
          if (this.age(m, i) < 0.7 && a <= m.ducks[i]) continue;
          m.met[i] = t - m.t0 + 0.08 + 0.22 * random();
          m.ducks[i] = min(1, a);
          m.looks[i] = H.look * k * (0.5 + random());
          m.nods[i] = d < 5 ? (H.down ?? 0) : 0;
          m.ex[i] = e.x;
          m.ez[i] = e.z;
        }
      }
    }
    this.new = wait;
  }

  age(m, i) {
    return this.troops.t - m.t0 - m.met[i];
  }

  /** What the whole unit sees, twice a second; and what it is going through. */
  watch(s, units) {
    const { u, mind: m } = s,
      { t } = this.troops;
    if (u.state !== m.state) this.change(s, m.state);
    if (abs(t - m.watched) < 0.5) return;
    m.watched = t;
    m.shaken = this.shaken(u);
    let e =
      u.alarm ??
      (typeof u.fear === 'object' ? u.fear : null) ??
      (u.foe && u.foe.state !== 'gone' && !(u.foe.men <= 0) ? u.foe : null);
    if (!e) {
      let best = MIND.sees;
      for (const o of units) {
        if (o.side === u.side || o.state === 'gone' || (o.state === 'broken' && u.state !== 'broken')) continue;
        const d = hypot(o.x - u.x, o.z - u.z);
        if (d < best) [best, e] = [d, o];
      }
    }
    m.threat = e;
    m.foe = u.state === 'melee' ? this.opposite(s) : null;
    const d = e ? hypot(e.x - u.x, e.z - u.z) : 1e9;
    m.near = clamp(1 - (d - 25) / 260, 0, 1) * (u.alarm || e?.state === 'charging' ? 1 : 0.6);
    if (u.state !== 'broken' && t > m.routs)
      for (const o of units)
        if (o !== u && o.side === u.side && o.state === 'broken' && hypot(o.x - u.x, o.z - u.z) < u.w / 2 + 25) {
          m.routs = t + 2 + 2 * random();
          this.new.push({ kind: 'rout', x: o.x, z: o.z, t, from: o });
        }
  }

  /** The unit he is fighting hand to hand, if it is in view. */
  opposite(s) {
    const { near } = this.troops,
      { u } = s;
    let best = near.get(u.against) ?? null,
      d = 70;
    if (!best)
      for (const o of near.values())
        if (o.u.side !== u.side && o.u.state !== 'broken' && hypot(o.x - s.x, o.z - s.z) < d) {
          d = hypot(o.x - s.x, o.z - s.z);
          best = o;
        }
    return best;
  }

  /** Each man turns to the enemy nearest to him, and rather to the one he is already fighting. */
  pick(s, i) {
    const m = s.mind,
      { foe } = m,
      x = s.px[i],
      z = s.pz[i];
    let best = -1,
      least = 64;
    if (foe)
      for (const j of foe.grid) {
        if (j < 0) continue;
        const q = ((foe.px[j] - x) ** 2 + (foe.pz[j] - z) ** 2) * (j === m.rival[i] ? 0.5 : 1);
        if (q < least) [least, best] = [q, j];
      }
    m.rival[i] = best;
  }

  /** Metres to his rival, or 99. */
  gap(s, i) {
    const { foe, rival } = s.mind,
      j = rival[i];
    return foe && j >= 0 ? hypot(foe.px[j] - s.px[i], foe.pz[j] - s.pz[i]) : 99;
  }

  /** Which way his rival is. */
  bearing(s, i) {
    const { foe, rival } = s.mind;
    return atan2(foe.px[rival[i]] - s.px[i], foe.pz[rival[i]] - s.pz[i]);
  }

  /** Metres he goes forward from his place to come within reach of his rival: a musket's length and the bayonet. */
  closes(s, i, gap, dt) {
    const c = s.mind.close;
    if (gap < 7) c[i] = clamp(c[i] + clamp(gap - 1.8, -1, 1) * dt, -0.8, 1.6);
    else if (c[i]) c[i] = abs(c[i]) < 0.05 ? 0 : c[i] * (1 - min(1, dt));
    return c[i];
  }

  /** He strikes at his rival, who starts back or bends aside. */
  blow(s, i) {
    const { foe, rival } = s.mind,
      j = rival[i];
    if (!foe || j < 0 || !foe.mind || this.gap(s, i) > 3) return;
    const m = foe.mind;
    if (this.age(m, j) < 1 || random() < 0.35) return;
    m.met[j] = this.troops.t - m.t0 + 0.25;
    m.ducks[j] = 0.25 + 0.3 * random();
    m.looks[j] = 0.6;
    m.nods[j] = 0;
    m.ex[j] = s.px[i];
    m.ez[j] = s.pz[i];
  }

  /** The unit breaks, or comes together again. */
  change(s, was) {
    const { u, mind: m } = s,
      now = this.troops.t - m.t0,
      { ranks } = s.form;
    m.state = u.state;
    for (const i of s.grid) {
      if (i < 0) continue;
      if (u.state === 'broken') {
        // it starts behind, and the boldest are the last to turn
        const r = s.rank[i] % (ranks + 1);
        m.go[i] =
          now + 0.2 + (s.foot ? 0.28 : 0.4) * (ranks - 1 - min(r, ranks - 1)) + m.brave[i] * 2.4 + 0.7 * random();
        m.fx[i] = s.px[i] - s.x;
        m.fz[i] = s.pz[i] - s.z;
        m.fear[i] = max(m.fear[i], 0.85);
      } else if (was === 'broken') {
        m.hold[i] = now + m.fear[i] * 14 * random(); // some take longer to come back
        m.back[i] = 0;
        m.shock[i] = 0.3;
      }
    }
  }

  /** Every man: how he feels, where he looks. */
  think(s, dt) {
    const { u, mind: m, foot } = s,
      t = this.troops.t - m.t0,
      broken = u.state === 'broken',
      melee = u.state === 'melee',
      { threat } = m,
      ranks = s.form.ranks;
    if (!(dt > 0)) return;
    const ease = min(1, dt * 7);
    m.uneasy = 0;
    for (const i of s.grid) {
      if (i < 0) continue;
      const seed = s.seed[i],
        clip = s.clip[i],
        aims = foot && AIMS.has(clip),
        works = foot && WORKS.has(clip) && clip !== C.stand,
        r = s.rank[i] % (ranks + 1);
      if (t >= m.next[i]) this.choose(s, i, t, { broken, melee, works, aims });
      // what has just happened goes before everything
      let look = m.toLook[i],
        down = m.toDown[i],
        stoop = broken ? 0.12 : 0.2 * max(0, m.fear[i] - 0.35);
      const a = t - m.met[i];
      if (a > 0 && a < 3.5) {
        const k = m.ducks[i],
          stay = 0.22 + 0.45 * k;
        stoop = max(stoop, k * smooth(a / 0.15) * (1 - smooth((a - stay) / 0.7)));
        if (a > stay * 0.6 && a < stay + m.looks[i]) {
          look = this.toward(s, i, m.ex[i], m.ez[i]);
          down = m.nods[i];
        }
      }
      if (aims && !melee) {
        look = down = 0; // his cheek is at the butt
        stoop *= melee ? 0.8 : 0.2;
      }
      // a horse turns its head too, and away from what frightens it
      const shy =
        foot || a > 1.6 || !(a > 0)
          ? 0
          : -Math.sign(this.toward(s, i, m.ex[i], m.ez[i])) * 0.75 * min(1, m.ducks[i] * 1.5);
      const turn = !foot
        ? shy || clamp(m.toLook[i] * (seed - 0.3), -0.4, 0.4)
        : works || aims
          ? 0
          : max(-0.55, min(0.55, look - clamp(look, -0.85, 0.85)));
      look = clamp(look - (foot ? turn : 0), -1.15, 1.15);
      m.look[i] += (look - m.look[i]) * ease;
      m.down[i] += (down - m.down[i]) * ease;
      m.turn[i] += (turn - m.turn[i]) * ease;
      m.stoop[i] += (stoop - m.stoop[i]) * min(1, dt * 14);
      // edging back: the last rank first and farthest
      let back = 0;
      if (foot && !broken && t > m.held[i] && m.fear[i] > MIND.wavers)
        back =
          ((m.fear[i] - MIND.wavers) / (1 - MIND.wavers)) *
          (0.3 + (0.7 * r) / (ranks - 1)) *
          (0.45 + ((seed * 509) % 1)) *
          MIND.back *
          (s.box || melee ? 0.35 : 1);
      // in steps, now one man and now another, not all of them sliding together
      if (abs(back - m.back[i]) > 0.38 + 0.3 * ((seed * 61) % 1) || (!back && m.back[i])) m.back[i] = back;
      if (m.back[i] > m.uneasy) m.uneasy = m.back[i];
    }
    // the enemy is at our backs?
    m.way = threat ? atan2(u.x - threat.x, u.z - threat.z) : s.h + (broken ? 0 : Math.PI);
  }

  /** The angle from the way his body faces to a place. */
  toward(s, i, x, z) {
    return wrap(atan2(x - s.px[i], z - s.pz[i]) - s.ph[i]);
  }

  /** He makes up his mind: how afraid he is, and what to look at next. */
  choose(s, i, t, { broken, melee, works, aims }) {
    const { mind: m, u } = s,
      { threat, near, shaken } = m,
      brave = m.brave[i],
      past = min(20, t - m.since[i]);
    m.since[i] = t;
    m.shock[i] *= exp(-past / 16);
    const goal = clamp(
      shaken * (1.15 - 0.5 * brave) + near * 0.3 * (1 - brave) + m.shock[i] * 0.7 - 0.18 * brave,
      0,
      1,
    );
    if (melee) this.pick(s, i);
    else m.rival[i] = -1;
    m.fear[i] = broken ? 1 : m.fear[i] + (goal - m.fear[i]) * (1 - exp(-past / 2));
    const f = m.fear[i],
      moving = u.speed > 0.1,
      calm = near < 0.05;
    // the drill says: eyes to the front. What draws them away, and how strongly
    const ahead = works ? 2.5 : moving ? 1.7 : calm ? 1.2 : 0.9,
      enemy = threat ? (0.35 + 2.6 * near) * (works ? 0.5 : 1) : 0,
      behind = works || melee ? 0 : broken ? 0.5 : 2.2 * max(0, f - 0.4),
      beside = calm && !moving ? 0.9 : works ? 0.1 : 0.3 + 0.5 * f,
      about = calm && !moving ? 0.6 : 0.1;
    let k = random() * (ahead + enemy + behind + beside + about),
      look = 0,
      down = 0;
    if (aims || (k -= ahead) < 0) look = (random() - 0.5) * 0.2;
    else if ((k -= enemy) < 0)
      look = this.toward(s, i, threat.x + (random() - 0.5) * (threat.w ?? 20) * 0.7, threat.z + (random() - 0.5) * (threat.w ?? 20) * 0.7); // prettier-ignore
    else if ((k -= behind) < 0) look = (random() < 0.5 ? -1 : 1) * (1.5 + 0.2 * random());
    else if ((k -= beside) < 0) {
      look = (random() < 0.5 ? -1 : 1) * (0.8 + 0.45 * random());
      down = 0.05;
    } else {
      look = (random() - 0.5) * 1.5;
      down = random() < 0.4 ? 0.3 : -0.08;
    }
    if (works && abs(look) > 1.2) look = 0; // he cannot turn round with a ramrod in his hands
    m.toLook[i] = clamp(look, -1.7, 1.7);
    m.toDown[i] = down;
    // calm men look long, frightened men here and there
    if (melee && m.rival[i] >= 0) {
      // hand to hand he looks at nobody else
      m.toLook[i] = clamp(this.toward(s, i, m.foe.px[m.rival[i]], m.foe.pz[m.rival[i]]), -1.2, 1.2);
      m.toDown[i] = 0;
      m.next[i] = t + 0.3 + 0.4 * random();
      return;
    }
    m.next[i] = t + (calm ? 2 : 1.1 - 0.7 * f) * (0.5 + 1.6 * random());
  }

  // ---------- what comes of it ----------
  /** Has he taken to his heels? */
  runs(s, i) {
    return s.mind.state === 'broken' && this.troops.t - s.mind.t0 >= s.mind.go[i];
  }

  /** In flight: has he thrown his arms away by now? share: how many do in the end. */
  drops(s, i, share) {
    const k = (s.seed[i] * 389) % 1;
    return k < share && this.troops.t - s.mind.t0 > s.mind.go[i] + 0.8 + (k / share) * 9;
  }

  /** Does he stand where he is for the moment? */
  waits(s, i) {
    return this.troops.t - s.mind.t0 < s.mind.hold[i] || (s.mind.state === 'broken' && !this.runs(s, i));
  }

  /** One step of his flight: he keeps with the crowd, and finds his way round whoever and whatever stands there. */
  flee(s, i, dt) {
    const m = s.mind,
      o = (this.o ??= {});
    o.x = s.px[i];
    o.z = s.pz[i];
    o.h = s.ph[i];
    o.fx = m.fx[i];
    o.fz = m.fz[i];
    o.seed = s.seed[i];
    run(this, s, o, dt);
    s.px[i] = o.x;
    s.pz[i] = o.z;
    s.ph[i] = o.h;
    m.fx[i] = o.fx;
    m.fz[i] = o.fz;
    return o.off;
  }

  /** The unit has lost a man, i, at x, z: what his neighbours see and hear. ball: a cannonball did it. */
  lost(s, x, z, ball) {
    const { t } = this.troops,
      { u } = s;
    this.happen('fall', x, z);
    if (ball) return void this.happen('ball', x, z);
    if (u.state === 'melee' || u.state === 'broken') return;
    for (let k = 0; k < MIND.hiss; k++) {
      const i = s.grid[floor(random() * s.grid.length)];
      if (i >= 0) this.happen('bullet', s.px[i], s.pz[i], t + random() * 0.4);
    }
  }

  /** A man steps into the gap in front of him, but not at once, if he is afraid. */
  steps(s, i) {
    const m = s.mind;
    m.hold[i] = max(m.hold[i], this.troops.t - m.t0 + 0.4 + 1.1 * random() + 2.2 * m.fear[i]);
  }

  /** Somebody at x, z pushes and shouts: those near him go back to their places. */
  steady(s, x, z) {
    const { mind: m } = s,
      t = this.troops.t - m.t0;
    for (const i of s.grid)
      if (i >= 0 && hypot(s.px[i] - x, s.pz[i] - z) < 1.7) {
        m.held[i] = t + MIND.held[0] + (MIND.held[1] - MIND.held[0]) * random() * (1.2 - m.shaken);
        m.hold[i] = 0;
        m.shock[i] *= 0.4;
      }
  }

  /** Whom should a sergeant or officer who looks after the files round c see to? taken(i): is somebody with him? */
  weakest(s, c, wide, taken) {
    const { mind: m, files, grid } = s,
      t = this.troops.t - m.t0;
    let best = -1,
      most = 0.5;
    for (let f = max(0, c - wide); f <= min(files - 1, c + wide); f++)
      for (let q = f; q < grid.length; q += files) {
        const i = grid[q];
        if (i < 0 || t < m.held[i] || m.back[i] - abs(f - c) * 0.03 < most || taken(i)) continue;
        most = m.back[i] - abs(f - c) * 0.03;
        best = i;
      }
    return best;
  }

  /** Before Men.put(): how he bears himself. */
  bear(s, i) {
    const m = s.mind;
    this.troops.men.bear(m.look[i] || 1e-4, m.stoop[i], m.turn[i], m.down[i]);
  }

  /** Does this horse rear? It stands, and something has just struck beside it. */
  rears(s, i) {
    const m = s.mind,
      a = this.age(m, i);
    return a > 0 && a < 1.7 && m.ducks[i] > 0.42 && (s.seed[i] * 149) % 1 < 0.45;
  }

  // ---------- those outside the ranks: officers, sergeants, drummers, gunners, messengers ----------
  /**
   * The same for one man by himself: p { x, z, h, seed }. threat: whom he watches, near: how close that is (0 to 1), work: his hands are full.
   * calm: how much less than others he ducks (0 to 1).
   */
  single(p, dt, { threat = null, near = 0, shaken = 0, work = false, calm = 0 } = {}) {
    const { t } = this.troops,
      b = (p.mind ??= { look: 0, down: 0, stoop: 0, turn: 0, to: 0, nod: 0, next: 0, met: -99, ducks: 0, looks: 0 });
    if (dt > 0) {
      const to = (x, z) => wrap(atan2(x - p.x, z - p.z) - p.h);
      for (const e of this.recent) {
        const H = HAPPENS[e.kind],
          d = hypot(e.x - p.x, e.z - p.z);
        if (d > H.R || (e === b.e && t - b.met < 2)) continue;
        const k = 1 - (d / H.R) ** 2,
          a = H.stoop * k * (1.1 - 0.7 * ((p.seed * 271) % 1)) * (1 - calm);
        if (t - b.met < 0.7 && a <= b.ducks) continue;
        Object.assign(b, { e, met: t + 0.05 + 0.2 * random(), ducks: min(1, a), looks: H.look * k, ex: e.x, ez: e.z });
      }
      if (t >= b.next) {
        const k = random();
        b.to = !threat || k < 0.3 ? (random() - 0.5) * 2 : k < 0.3 + 0.5 * near ? to(threat.x, threat.z) : k < 0.9 ? 0 : (random() - 0.5) * 3; // prettier-ignore
        if (work) b.to *= k < 0.75 ? 0 : 0.6;
        b.next = t + (0.6 + 1.8 * random()) * (1.2 - 0.5 * shaken);
      }
      let look = clamp(b.to, -1.6, 1.6),
        stoop = 0;
      const a = t - b.met;
      if (a > 0 && a < 3) {
        const stay = 0.22 + 0.45 * b.ducks;
        stoop = b.ducks * smooth(a / 0.15) * (1 - smooth((a - stay) / 0.7));
        if (a > stay * 0.6 && a < stay + b.looks) look = to(b.ex, b.ez);
      }
      const turn = work ? 0 : clamp(look - clamp(look, -0.85, 0.85), -0.4, 0.4),
        ease = min(1, dt * 7);
      b.look += (clamp(look - turn, -1.1, 1.1) - b.look) * ease;
      b.turn += (turn - b.turn) * ease;
      b.stoop += (stoop - b.stoop) * min(1, dt * 14);
    }
    this.troops.men.bear(b.look || 1e-4, b.stoop, b.turn, 0);
  }

  /** One of the people of a regiment. Officers were to set an example, and duck less. */
  person(s, p, dt) {
    const { threat, near, shaken } = s.mind;
    this.single(p, dt, { threat, near, shaken, calm: p.kind === 'officer' || p.kind === 'captain' ? 0.6 : 0.2 });
  }
}
