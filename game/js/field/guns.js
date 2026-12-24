// Batteries for the closer view of the command map: the pieces, their crews at the steps of Saint-Remy's drill, and their smoke.
// Like troops.js it only shows what the map's battle says: a battery fires, moves, stands or has fled.
import * as THREE from 'three';
import { goesDown } from '../minds/struck.js';
import { round as way } from '../minds/way.js';
import { post, STEPS } from '../cannon/crew.js';
import { PIECES } from '../cannon/data.js';
import { GRIP } from '../cannon/clips.js';
import { duty, ITEMS, restless, spot, STORES, turned } from '../cannon/duties.js';
import { barrel, carriage, peg, reserve, ropes, stores, TOOLS, vent, wheel } from '../cannon/shapes.js';
import { C, CLIPS } from '../content/clips.js';
import { F } from '../content/facts.js';
import { PI, abs, atan2, ceil, cos, floor, hypot, max, min, sin, wrap } from '../core/maths.js';
import { handmade } from '../draw/kit.js';
import { matchSmoke } from '../draw/match-smoke.js';
import { LOOKROW } from '../draw/looks.js';
import { keepOut, OPEN, part, thing } from './obstacles.js';
import { TEAM, Teams } from './teams.js';
import { gait } from './troops.js';

const { random } = Math; // looks only
const ORDER = Object.keys(STEPS);
const LIT = 1.1; // seconds from the match to the shot
const AIM = 22; // of the time that is left over between two rounds, so many seconds go to laying the gun, the rest to cleaning and cooling it before it is loaded again
const FLIGHT = 40; // seconds for which gunners who leave their guns are seen running
const PATIENT = 8; // seconds he waits for a tool that another still has
/** Where each thing lies that there is one of: [the word in g.lies, the item, its place, its shape]. */
const LYING = Object.entries(ITEMS)
  .filter(([, i]) => i.lies)
  .map(([k, i]) => [i.lies === true ? k : i.lies, i, i.shape ?? k]);
const lies = k => (ITEMS[k].lies === true ? k : ITEMS[k].lies),
  lays = k => (ITEMS[k].lies === true ? k : ITEMS[k].lays);

export const GUN_SETTINGS = {
  reach: 460, // metres from the camera within which a battery is drawn whole
  guns: 10, // pieces in a battery
  gap: 13, // metres between them, as in army-command/js/army.js
  cycle: 75, // seconds of work from shot to shot; the battle may leave the crew longer
  piece: u => PIECES[u.side ? 3 : 8], // French 8-pounders and Dutch 3-pounders: which guns stood at Fleurus is not known
};

// what a man at the touch-hole of a small gun does lower down: see cannon/clips.js
const CREW = 2.1; // metres to either side of a gun in which its men work
const SMALL = Object.fromEntries(['gVent', 'gPrick', 'gPrime', 'gFire'].map(k => [C[k], C[k + '3']]));
const HEAPS = [
  ['chest', 0.25],
  ['bucket', 0.17],
  ['straw', 0.3],
  ['pile', 0.3],
  ['rear', 0.25],
]; // how much ground the stores cover

/** Where they stand while the gun is turned far round: four at the trail with handspikes, two at the wheels, the others out of the way. Metres right, metres ahead. */
const SHIFT = [[0.75, -2.1], [-0.75, -2.1], [0.75, -1.3], [-0.75, -1.3], [1.15, -0.2], [-1.15, -0.2], [3, -1], [-3, -1], [3, -2.4], [-3, -2.4], [3, -3.8], [-3, -3.8]]; // prettier-ignore

/** Barrel, carriage and trail as circles: metres right, metres ahead, radius. */
function solid(p) {
  const list = [];
  for (let f = -p.trail; f < p.barrel * 0.62 - 0.1; f += 0.28) list.push([0, f, 0.17]);
  return list;
}

/** Nobody climbs over the gun: he goes round the wheel, or behind the trail to the other side. */
function round(g, m, P) {
  const s = sin(g.h),
    c = cos(g.h),
    own = (x, z) => [(z - g.z) * s - (x - g.x) * c, (x - g.x) * s + (z - g.z) * c],
    [a, f] = own(m.x, m.z),
    [A, F] = own(P.x, P.z),
    end = -g.piece.trail - 0.65,
    w = g.piece.wheel + 0.3,
    go = (right, ahead) => ({ x: g.x - c * right + s * ahead, z: g.z + s * right + c * ahead });
  if (a * A < 0 && max(f, F) > end + 0.2) {
    const cross = f + ((F - f) * a) / (a - A); // where the straight way meets the gun
    if (cross > end && cross < g.piece.barrel * 0.62 + 0.4)
      return f > end + 0.3 ? go((a < 0 ? -1 : 1) * max(0.6, abs(a)), end) : go((A < 0 ? -1 : 1) * 0.7, end);
  }
  if (abs(a) < 1.15 && (f - F) * f > 0 && abs(f) > w - 0.25 && f * F < 0)
    return go((A < 0 ? -1 : 1) * 1.25, (f < 0 ? -1 : 1) * w); // past the wheel
  if (abs(A) < 1.15 && abs(f) < w - 0.12 && abs(F) > w - 0.25 && abs(a) < 1.4)
    return go((A < 0 ? -1 : 1) * 1.25, (F < 0 ? -1 : 1) * w);
  return P;
}

export class Guns {
  /** troops: Troops, for its men, smoke, ground and dead. most: guns on the whole field. set: anything in GUN_SETTINGS. */
  constructor(troops, scene, { most = 160, ...set } = {}) {
    Object.assign(this, { troops, scene, set: { ...GUN_SETTINGS, ...set } });
    this.near = new Map();
    this.o = new THREE.Object3D();
    this.o.rotation.order = 'YXZ';
    this.material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    this.parts = new Map(); // piece: its meshes, each drawn once a gun
    this.tools = new Map();
    this.smoke = matchSmoke(
      troops.men,
      [{ bone: 11, at: [0.03, 0, 0.725], high: 1, wide: 0.07, thick: 0.75, steps: 16 }],
      most,
      160,
    ); // of the match on the linstock
    this.teams = new Teams(this, scene, this.material, most); // their horses
    for (const p of Object.values(PIECES)) {
      const mesh = (g, n) => {
        const m = new THREE.InstancedMesh(g, this.material, n);
        m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        m.frustumCulled = false;
        m.castShadow = m.receiveShadow = true;
        m.count = 0;
        scene.add(m);
        return m;
      };
      this.parts.set(p, {
        barrel: mesh(barrel(p), most),
        carriage: mesh(carriage(p), most),
        wheel: mesh(wheel(p), most * 2),
        peg: mesh(peg(p), most),
        ropes: mesh(ropes(p), most),
        stores: mesh(stores(p), most),
        reserve: mesh(reserve(p), most),
      });
      this.tools.set(
        p,
        Object.fromEntries(
          Object.entries(TOOLS).map(([k, shape]) => [k, troops.men.tool(handmade(shape(p)), most * 3)]),
        ),
      );
    }
  }

  has(u) {
    return this.near.has(u);
  }

  clear() {
    this.near.clear();
  }

  /**
   * Before the picture, between Men.start() and Men.done(). First move(), with the arguments of Troops.move() and after it: every gun and
   * gunner takes his step and is told to 'apart'. When Troops.settle() has cleared them from each other's way, show().
   */
  move(units, t, dt, eye, seen = () => true) {
    this.t = t;
    this.eye = eye;
    this.shown = [];
    this.teams.begin();
    for (const m of this.parts.values()) for (const q of Object.values(m)) q.count = 0;
    for (const u of units) {
      if (u.type !== 'gun') continue;
      let s = this.near.get(u);
      const here = u.state === 'broken' || u.state === 'gone' ? (s ?? u) : u; // a battery that fled leaves its guns behind
      if (
        !seen(u) ||
        hypot(here.x - eye.x, here.z - eye.z, this.troops.height(here.x, here.z) - eye.y) - u.w / 2 > this.set.reach
      ) {
        if (s && u.state !== 'broken' && u.state !== 'gone') this.near.delete(u);
        continue;
      }
      if (!s) {
        this.near.set(u, (s = this.muster(u)));
      }
      this.serve(s, dt);
      this.stand(s);
      this.fence(s);
      this.shown.push(s);
    }
  }

  show(dt) {
    const { apart } = this.troops;
    for (const s of this.shown) {
      for (const g of s.guns) {
        this.draw(g);
        this.teams.show(s, g, dt, gait);
      }
      for (const m of s.men) {
        const p = [apart.x[m.at], apart.z[m.at]];
        if (s.near.solid.length && (p[0] !== m.x || p[1] !== m.z)) keepOut(s.near, p, 0.4);
        [m.x, m.z] = p;
        this.gunner(s, m, dt);
      }
    }
    this.troops.men.bear();
    this.teams.done();
    for (const m of this.parts.values()) for (const q of Object.values(m)) q.instanceMatrix.needsUpdate = true;
  }

  muster(u) {
    const piece = this.set.piece(u),
      s = { u, piece, x: u.x, z: u.z, h: u.h, guns: [], men: [], near: OPEN, late: 0 };
    this.look(s);
    for (let k = 0; k < this.set.guns; k++) {
      const g = {
        u,
        piece,
        back: 0,
        wheel: 0,
        shots: floor(random() * 10),
        stage: 'ready',
        since: random() * this.set.cycle,
        h: u.h,
        seed: random(),
        lies: {},
      };
      s.guns.push(g);
      this.place(s, g, k);
    }
    if (u.state === 'gone')
      s.away = FLIGHT; // guns that were left before anyone looked
    else this.crew(s);
    s.fresh = true;
    return s;
  }

  /** The men of a battery at their guns, or so many metres behind them, on their way. */
  crew(s, behind = 0) {
    const { u } = s,
      at = {};
    s.men = [];
    for (let i = 0; i < u.men; i++) {
      const g = s.guns[i % s.guns.length],
        r = floor(i / s.guns.length);
      post(null, g, r, at);
      const p = [at.x - sin(s.h) * behind, at.z - cos(s.h) * behind];
      keepOut(s.near, p, 0.4);
      const seed = (((i + 1) * 0.618034 + u.seed * 7.13) % 1) * 0.998 + 0.001;
      s.men.push({
        g,
        r,
        x: p[0],
        z: p[1],
        h: u.h,
        v: 0,
        clip: C.gStand,
        t: random() * 4,
        was: C.gStand,
        wasT: 0,
        bl: 0,
        seed,
      });
    }
  }

  /** Houses and trees in the way of the battery where it is now: Obstacles, from Troops. */
  look(s) {
    const { solid } = this.troops.set;
    if (solid) s.near = solid.near(s.x, s.z, s.h, (this.set.guns * this.set.gap) / 2 + 6, 20, 1.7, s.late);
    s.late = 0;
  }

  place(s, g, k, dt = 0) {
    // the gun itself goes round a house, no faster than it can be dragged; then it stands as far back as it has recoiled
    const gap = this.set.gap * (s.u.full ? min(1, s.u.w / s.u.full) : 1),
      off = part(s.near, (k - (this.set.guns - 1) / 2) * gap, -2.4),
      x = s.x - cos(s.h) * off - sin(s.h) * 2.4,
      z = s.z + sin(s.h) * off - cos(s.h) * 2.4,
      room = 1.3;
    let p = [x, z];
    if (g.stood) {
      const [ox, oz] = g.stood,
        d = hypot(x - ox, z - oz),
        go = min(d, max(1, s.u.speed * 1.6) * dt);
      s.late = max(s.late, min(150, d));
      if (d < 150 && d > 1e-6) {
        p = [ox + ((x - ox) / d) * go, oz + ((z - oz) / d) * go];
        if (s.near.solid.length) keepOut(s.near, p, room, d > 0.5 ? [x, z] : null, g.stood, go);
      } else if (d > 0) keepOut(s.near, p, room);
    } else keepOut(s.near, p, room);
    g.stood = p;
    g.x = p[0] - sin(g.h) * g.back;
    g.z = p[1] - cos(g.h) * g.back;
  }

  serve(s, dt) {
    const { u } = s,
      gone = u.state === 'gone',
      left = u.state === 'broken' || gone;
    if (gone) {
      s.away = (s.away ?? 0) + dt;
      if (s.away > FLIGHT) s.men.length = 0;
    } else {
      if (s.away) this.crew(s, 45); // they come back to their guns
      s.away = 0;
      this.lose(s);
    }
    if (!left) {
      const x = s.x,
        z = s.z,
        pull = min(1, dt / 0.5);
      if (hypot(u.x - x, u.z - z) > 60) [s.x, s.z] = [u.x, u.z];
      s.x += (u.x - s.x) * pull;
      s.z += (u.z - s.z) * pull;
      s.h += wrap(u.h - s.h) * pull;
      this.teams.order(s, this.t, dt);
      s.moving = u.speed > 0.2 || s.on || s.about > 0; // nobody serves a gun that hangs on its limber
      s.go = ((s.x - x) * sin(s.h) + (s.z - z) * cos(s.h)) / s.piece.wheel; // how far the wheels turn
    } else s.moving = false;
    this.look(s);
    s.guns.forEach((g, k) => {
      if (!left) this.load(s, g, dt, u.state === 'firing' && s.men.some(m => m.g === g), this.set.guns - 1 - k);
      if (!left) this.turn(s, g, this.set.guns - 1 - k, dt);
      this.place(s, g, k, dt);
      g.moving = s.moving || g.shifts;
      g.about = s.about ?? 0;
      if (s.moving) g.wheel += g.about > 0.5 ? -s.go : s.go;
      if (!left) this.teams.move(s, g, dt);
      else if (gone && s.away > FLIGHT) g.team = null;
    });
    if (s.fresh || s.moving || left || dt > this.set.cycle / 3) this.tidy(s, !s.moving && !left);
    s.fresh = false;
    for (const m of s.men) this.step(s, m, dt, left);
  }

  /** It points where the battle has it point (js/guns.js, turn()): turned on its wheels, by the trail. If that is far, everything lying about it is cleared away first. */
  turn(s, g, i, dt) {
    const to = s.moving ? s.h : (s.u.turned?.[i] ?? s.h),
      off = wrap(to - g.h),
      far = abs(wrap(to - (g.base ?? to))),
      go = s.fresh || dt > 5 ? off : off * min(1, dt / 0.4);
    g.h += go;
    g.pivot = (g.pivot ?? 0) + (go * 0.72) / g.piece.wheel;
    const up = s.moving || !s.u.tilt ? null : s.u.tilt[i];
    g.tilt = up === null ? null : (g.tilt ?? up) + (up - (g.tilt ?? up)) * min(1, dt / 0.6);
    if (s.moving || s.fresh || dt > 5 || g.base === undefined) {
      g.base = g.h;
      g.shifts = false;
    } else if (!g.shifts && far > 0.12) {
      g.shifts = true;
      this.tidy(s, false, g);
    } else if (g.shifts && abs(off) < 0.004) {
      g.shifts = false;
      g.base = g.h;
    }
  }

  /** What troops go round: a gun with its crew at work, and its horses. Whoever wants to take it comes up to the gun itself. */
  fence(s) {
    const { things } = this.troops,
      { side, state } = s.u,
      left = state === 'broken' || state === 'gone';
    for (const g of s.guns) {
      const n = sin(g.h + PI * (g.about ?? 0)),
        c = cos(g.h + PI * (g.about ?? 0)),
        box = (from, to, a, o) => thing(g.x + n * from, g.z + c * from, g.x + n * to, g.z + c * to, a, side, o);
      g.slim = box(-g.piece.trail, 1.2, 0.95, g.slim);
      if (left) things.push(g.slim);
      else {
        g.wide = box(-6, 2.4, CREW, g.wide);
        g.wide.slim = g.slim;
        things.push(g.wide);
      }
      if (!g.team) continue;
      const [a, b] = [g.team.line[0], g.team.line.at(-1)],
        l = hypot(b.x - a.x, b.z - a.z) || 1,
        [x, z] = [((b.x - a.x) / l) * 1.4, ((b.z - a.z) / l) * 1.4];
      things.push((g.team.wide = thing(a.x - x, a.z - z, b.x + x, b.z + z, 1.35, side, g.team.wide)));
    }
  }

  /** Every tool in its place; and if the crew is seen at work for the first time (busy), each man where he should be, with his. */
  tidy(s, busy, only = null) {
    for (const g of s.guns) {
      if (only && g !== only) continue;
      g.lies = Object.fromEntries(LYING.map(([k]) => [k, k !== 'empty']));
      g.stopped = !['prime', 'up', 'lay', 'aim', 'wait', 'ready', 'fire', 'clear'].includes(g.stage);
    }
    for (const m of s.men) {
      if (only && m.g !== only) continue;
      m.hand = m.doing = m.spent = null;
      if (!busy) continue;
      const { place, act } = this.job(m.g, m.r);
      if (act.tool) this.take(m, act.tool);
      spot(m.g, place, m);
    }
  }

  take(m, k) {
    m.hand = k;
    if (lies(k)) m.g.lies[lies(k)] = false;
  }

  lay(m) {
    if (lays(m.hand)) m.g.lies[lays(m.hand)] = true;
    m.hand = null;
  }

  /** What the guns, their stores and their crews take up. The circles leave free every place where a gunner has work to do. */
  stand(s) {
    const { apart } = this.troops;
    for (const g of s.guns) {
      this.teams.stand(g);
      const n = sin(g.h + PI * (g.about ?? 0)),
        c = cos(g.h + PI * (g.about ?? 0)),
        i = apart.body(g.x, g.z, 0),
        put = (right, ahead, r) => apart.circle(i, -c * right + n * ahead, n * right + c * ahead, r),
        w = g.piece.wheel;
      for (const [right, ahead, r] of (g.piece.solid ??= solid(g.piece))) put(right, ahead, r);
      for (const k of [-1, 1]) for (let a = -1; a < 2; a++) put(k * 0.76, a * (w - 0.24), 0.13);
      if (g.moving) continue;
      for (const [k, r] of HEAPS) put(STORES[k][0], STORES[k][1] + g.back, r);
    }
    for (const m of s.men) m.at = apart.man(m.x, m.z, 0.8, m.v > 0.4 ? 1 : 0, s.u.side);
  }

  /**
   * Where a gun is in its round. It goes on loading if the enemy leaves, and then waits, loaded. The battle says when gun i fires
   * (u.lay[i]: the next time, u.shot[i]: the last), for it is the battle's ball that is seen to fly: the crew is ready by then.
   */
  load(s, g, dt, firing, i) {
    const { cycle } = this.set,
      busy = cycle - 6,
      p = g.piece,
      lay = firing ? (s.u.lay?.[i] ?? -1) - this.t : -9,
      due = lay > -5 ? lay : null,
      last = s.u.shot?.[i] ?? null,
      went = last !== null && g.last !== undefined && last !== g.last && this.t - last < 2;
    const fresh = g.last === undefined || dt > cycle / 3; // not seen before, or the battle ran on unseen
    g.last = last;
    if (s.moving) {
      g.back = 0;
      g.stage = 'ready';
      g.since = busy + random() * 4;
      return;
    }
    if (fresh)
      g.since =
        due === null || last === null
          ? max(0, min(cycle - LIT, max(last === null ? cycle : this.t - last, due === null ? 0 : cycle - due)))
          : max(min(2.2, this.t - last), min(busy, cycle - due + AIM), min(cycle - LIT, cycle - due));
    else if (
      g.since >= 2.2 &&
      g.since < 2.2 + dt + 0.01 &&
      !g.tended &&
      due !== null &&
      due - (cycle - g.since) > AIM + 1
    ) {
      this.chore(g, 'tend', dt);
      g.back = p.recoil;
      g.wait = 1;
      if (!went) return;
    } else if (g.since >= busy && g.since < busy + dt + 0.01 && (due === null || due - (cycle - g.since) > 1)) {
      this.chore(g, due === null ? 'wait' : 'aim', dt);
      g.back = 0;
      g.prog = g.wait = 1;
      if (!went) return;
    } else if (g.since < cycle - LIT) {
      if (g.since > 2.2) g.tended = true;
      const haste = due === null ? 1 : max(1, min(2, (cycle - LIT - g.since) / max(1, due - LIT)));
      const to = min(cycle - LIT, g.since + dt * haste);
      g.since = g.since < 2.2 && to > 2.2 ? 2.2 : g.since < busy && to > busy ? busy : to; // no step is passed over
    } else g.since = due === null ? cycle - LIT : min(cycle, max(cycle - LIT, cycle - due));
    g.wait = due === null || due > LIT ? 1 : 0; // loaded and waiting for the word
    if (went) {
      g.since = 0;
      g.tended = false;
      g.shots++;
      this.shoot(s, g, i);
    }
    const q = g.since,
      wet = g.shots % 10 === 0, // sponged every tenth shot: Chandler p. 206
      from = wet ? 0 : STEPS.sponge;
    if (q <= 2.2) {
      g.stage = 'clear';
      g.part = q / 2.2;
      g.prog = 0;
      g.back = p.recoil * (1 - (1 - min(1, q / 1.1)) ** 2);
    } else if (q <= busy) {
      g.prog = from + ((1 - from) * (q - 2.2)) / (busy - 2.2);
      const k = max(0, g.prog < 1 ? ORDER.findIndex(n => g.prog < STEPS[n]) : ORDER.length - 1),
        a = k ? STEPS[ORDER[k - 1]] : 0;
      g.stage = ORDER[k];
      g.part = (g.prog - a) / (STEPS[g.stage] - a);
      const up = (g.prog - STEPS.prime) / (STEPS.up - STEPS.prime);
      const back = p.recoil * (1 - min(1, max(0, up)));
      if (g.stage === 'up') g.wheel += (g.back - back) / p.wheel;
      g.back = back;
    } else {
      g.back = 0;
      g.prog = 1;
      const lit = q > cycle - LIT && !(g.wait > 0);
      g.stage = lit ? 'fire' : 'ready';
      g.part = lit ? 1 - (cycle - q) / LIT : firing && !(g.wait > 0) ? (q - busy) / (cycle - LIT - busy) : 0;
    }
  }

  /** Work that goes on until it is time for the next step. */
  chore(g, stage, dt) {
    if (g.stage !== stage) g.spent = 0;
    g.stage = stage;
    g.spent += dt;
  }

  shoot(s, g, i) {
    const { smoke, height } = this.troops,
      { t } = this,
      p = g.piece,
      X = sin(g.h),
      Z = cos(g.h),
      ground = height(g.x, g.z),
      out = p.barrel * 0.62,
      x = g.x + X * out,
      z = g.z + Z * out,
      y = ground + p.bore + (g.tilt ? sin(g.tilt) * out : 0),
      area = F.solids * F.extinction * F.airborne * p.charge,
      reach = F.jet * (p.charge / 11.5) ** 0.25;
    // the vent spits straight up a moment before
    for (let k = 0; k < 3; k++)
      smoke.puff(
        g.x - X * p.barrel * 0.33,
        y + 0.12 + k * 0.3,
        g.z - Z * p.barrel * 0.33,
        g.h,
        t + k * 0.02,
        2,
        1.6,
        0,
        3.9,
        true,
      );
    smoke.fire.cannon(
      () => [g.x + X * out, y, g.z + Z * out],
      [g.x - X * p.barrel * 0.33, y + 0.12, g.z - Z * p.barrel * 0.33],
      g.h,
      t,
      p.charge,
    );
    const clouds = ceil((area * 0.9) / 90),
      parcels = min(44, ceil(area / 45));
    for (let k = 0; k < clouds; k++) {
      const off = random() + random() - 1;
      smoke.puff(
        x,
        y + (random() - 0.4) * 0.5,
        z,
        g.h + off * 0.13,
        t,
        0,
        (area * 0.9) / clouds,
        1,
        reach * (0.5 + 0.75 * random()) * (1 - abs(off) * 0.4),
        true,
      );
    }
    // so much smoke shows to its very edge, so each parcel of the jet starts part way along and swells half as wide
    for (let k = 0; k < parcels; k++) {
      const a = 0.08 + (0.9 * k) / parcels,
        h = g.h + (random() - 0.5) * 0.09,
        r = reach * (0.9 + 0.16 * random());
      smoke.puff(x + sin(h) * 0.5 * a * r, y, z + cos(h) * 0.5 * a * r, h, t, 4, (area * 0.7) / parcels, a, r * 0.5);
    }
    this.set.onShot?.(x, y, z, s.u, i);
  }

  lose(s) {
    const { u } = s;
    while (s.men.length > max(0, u.men)) {
      const hit = this.troops.struck(u),
        far = hit && s.men.map(m => hypot(m.x - hit.x, m.z - hit.z)),
        [m] = s.men.splice(hit ? far.indexOf(min(...far)) : floor(random() * s.men.length), 1);
      if (m.hand) this.lay(m);
      const b = this.troops.body(
        { type: 'foot', side: u.side, look: u.side ? 'gunD' : 'gunF' },
        m.x,
        m.z,
        m.h,
        m.seed,
        0,
      );
      Object.assign(b, { u, kind: 'gunner', bears: 2 });
      goesDown(b, hit, { h: m.h });
      // those who wait behind take the empty places
      const next = s.men.filter(o => o.g === m.g && o.r > m.r).sort((a, b) => b.r - a.r)[0];
      if (next) next.r = m.r;
    }
  }

  // ---------- the pieces ----------
  put(m, x, y, z, h, pitch, roll, k) {
    const { o } = this;
    o.position.set(x, y, z);
    o.rotation.set(pitch, h, roll);
    o.scale.setScalar(k);
    o.updateMatrix();
    m.setMatrixAt(m.count++, o.matrix);
  }

  draw(g) {
    const { height, men } = this.troops,
      p = g.piece,
      m = this.parts.get(p),
      about = g.about ?? 0,
      h = g.h + PI * about, // which way the muzzle points: backwards behind horses
      tip = about * atan2(TEAM.hold, p.trail), // the trail lies on the limber
      s = sin(h),
      c = cos(h),
      y = height(g.x, g.z),
      k = men.swell ? men.swell(hypot(g.x - this.eye.x, g.z - this.eye.z, y - this.eye.y)) : 1,
      pitch = tip - atan2(height(g.x + s, g.z + c) - height(g.x - s, g.z - c), 2),
      at = (ahead, left, up) => [
        g.x + (s * ahead * cos(pitch) + c * left) * k,
        y + (up - ahead * sin(pitch)) * k,
        g.z + (c * ahead * cos(pitch) - s * left) * k,
      ],
      turn = pitch + (g.wheel % (2 * PI)),
      spin = (g.pivot ?? 0) % (2 * PI),
      raised = g.moving || g.tilt == null ? pitch - 0.02 : max(pitch - 0.24, min(pitch + 0.1, -g.tilt));
    this.put(
      m.carriage,
      g.x - s * p.wheel * sin(tip) * k,
      y + p.wheel * (1 - cos(tip)) * k,
      g.z - c * p.wheel * sin(tip) * k,
      h,
      pitch,
      0,
      k,
    ); // it tips about the axle
    this.put(m.barrel, ...at((p.bore - p.wheel) * sin(tip), 0, p.bore), h, raised, 0, k);
    const [up, along] = vent(p);
    if (g.stopped) this.put(m.peg, ...at(along, 0, p.bore + up), h, pitch, 0, k);
    else this.put(m.peg, ...at(along - 0.03, -up - 0.012, p.bore - 0.1), h, pitch, 0.2, k); // it hangs from the breech by its cord
    this.put(m.wheel, ...at(0, 0.72, p.wheel), h, turn - spin, 0, k);
    this.put(m.wheel, ...at(0, -0.72, p.wheel), h, turn + spin, 0, k);
    const X = g.x + s * g.back,
      Z = g.z + c * g.back; // the chest and the balls stay where they are when the gun recoils
    if (g.moving) {
      if (!about && !g.shifts && this.near.get(g.u)?.men.length) this.put(m.ropes, g.x, y, g.z, g.h, pitch, 0, k);
      return;
    }
    const b = g.base ?? g.h,
      n = sin(b),
      e = cos(b);
    this.put(m.stores, X, height(X, Z), Z, b, pitch, 0, k);
    const [right, ahead] = STORES.rear,
      rx = X - e * right + n * ahead,
      rz = Z + n * right + e * ahead;
    this.put(m.reserve, rx, height(rx, rz), rz, b, 0, 0, k);
    this.lying(g, k);
  }

  /** Tools and sacks that nobody has. Each is drawn as the man will find it who takes it: in the hands of one who is not drawn. */
  lying(g, size) {
    const { height, men } = this.troops,
      far = hypot(g.x - this.eye.x, g.z - this.eye.z, height(g.x, g.z) - this.eye.y);
    if (far > 200) return;
    const P = {};
    const one = (item, shape, layer = this.tools.get(g.piece)[shape]) => {
      const t = GRIP * CLIPS.foot[C[item.take]].dur;
      spot(g, item.from, P);
      const y = height(P.x, P.z),
        h = turned(g, item.from);
      men.pose(layer, 'musket', P.x, y, P.z, h, C[item.take], t, C[item.take], t, 0, 0, 0, 0, 0, size);
    };
    for (const [k, item, shape] of LYING)
      if (g.lies[k]) {
        one(item, shape);
        if (shape === 'linstock') one(item, shape, this.smoke);
      }
    one(ITEMS.fresh, 'sack'); // there is always one more in the rear
  }

  // ---------- the crews ----------
  /**
   * What he must do now to have the right thing in his hands: lay down what he has, take up what he needs, or, if he has it, his task.
   * Whatever he has begun he finishes.
   */
  want(m, { act }) {
    if (m.doing) return m.doing;
    const need = m.spent === act ? null : (act.tool ?? null);
    if (m.hand && m.hand !== need) return { item: m.hand, back: true, place: ITEMS[m.hand].to ?? ITEMS[m.hand].from };
    if (need && !m.hand) return { item: need, back: false, place: ITEMS[need].from };
    return null;
  }

  /** Taking up and laying down: down to the thing, hands round it, up again. */
  handle(s, m, dt, d) {
    const { errand } = m,
      { g } = m,
      item = ITEMS[errand.item];
    if (!m.doing) {
      m.near = d < 0.6 ? (m.near ?? 0) + dt : 0;
      if (d > 0.12 && !(m.near > 1.5)) return; // if someone is in his way he reaches for it from where he is
      m.doing = { ...errand, t: 0, wait: 0 };
      m.near = 0;
    }
    const q = m.doing;
    if (abs(wrap(turned(g, q.place) - m.h)) > 0.35) return;
    const was = q.t;
    q.t = min(1, q.t + dt / CLIPS.foot[C[item.take]].dur);
    if (q.back) {
      if (was < 1 - GRIP && q.t >= 1 - GRIP) this.lay(m);
    } else if (was < GRIP && q.t >= GRIP) {
      const k = lies(q.item);
      if (k && !g.lies[k]) {
        const other = s.men.find(o => o.g === g && o.hand && lies(o.hand) === k);
        q.wait += dt;
        if (q.wait < PATIENT && (other || !item.lays)) {
          q.t = was;
          return;
        }
        if (other) other.hand = null; // whoever had it has forgotten it
      }
      this.take(m, q.item);
    }
    if (q.t >= 1) m.doing = null;
  }

  /** One step towards the place where he is wanted. */
  step(s, m, dt, fled) {
    const { u } = s,
      { g, r } = m,
      P = {};
    let job = null;
    if (fled) {
      // away from the enemy, each his own way
      const back = 110 + ((m.seed * 917) % 1) * 50,
        side = (m.seed - 0.5) * (u.w + 80);
      P.x = s.x - sin(s.h) * back - cos(s.h) * side;
      P.z = s.z - cos(s.h) * back + sin(s.h) * side;
    } else if (g.about > 0) {
      // beside the gun, half of them on each side
      const right = (r % 2 ? 1 : -1) * 1.9,
        ahead = 2.6 - floor(r / 2) * 1.5;
      P.x = g.x - cos(g.h) * right + sin(g.h) * ahead;
      P.z = g.z + sin(g.h) * right + cos(g.h) * ahead;
    } else if (g.shifts) {
      const [right, ahead] = SHIFT[r % SHIFT.length];
      spot(g, [right, ahead < -1 ? ahead - g.piece.trail + 2.4 : ahead], P);
    } else if (g.moving) post(null, g, r, P);
    else {
      job = this.job(g, r);
      if (m.act !== job.act) Object.assign(m, { act: job.act, spent: null, did: 0 });
      m.errand = this.want(m, job);
      spot(g, m.errand?.place ?? job.place, P);
    }
    const far = hypot(P.x - m.x, P.z - m.z),
      W = fled && far > 6 ? this.away(m, P, far) : fled || g.moving || far > 12 ? P : round(g, m, P),
      dx = W.x - m.x,
      dz = W.z - m.z,
      d = hypot(dx, dz);
    s.late = max(s.late, min(150, far));
    if (dt > 0) {
      if (d > (fled ? 400 : s.near.solid.length ? 150 : 90)) {
        const p = [P.x, P.z];
        keepOut(s.near, p, 0.4);
        Object.assign(m, { x: p[0], z: p[1], v: 0 });
      } else {
        const most = fled ? 3.4 : job ? (d > 5 ? 1.7 : 1.5) : d > 9 ? 2.4 : max(1.5, u.speed * 1.5),
          go = min(d * min(1, dt / 0.3), most * dt);
        if (d > 0.01) {
          const p = [m.x + (dx / d) * go, m.z + (dz / d) * go];
          if (s.near.solid.length) keepOut(s.near, p, 0.4, d > 0.5 ? [W.x, W.z] : null, [m.x, m.z], go);
          m.x = p[0];
          m.z = p[1];
        }
        m.v += (go / dt - m.v) * min(1, dt * 6);
      }
    }
    m.job = job;
    m.to = W;
    m.fled = fled;
    if (job && m.errand) this.handle(s, m, dt, far);
  }

  /** He runs round whoever stands in order between him and safety. */
  away(m, P, far) {
    const [x, z] = way(this.troops.minds.formed, null, m.x, m.z, (P.x - m.x) / far, (P.z - m.z) / far, m.seed);
    return { x: m.x + x * far, z: m.z + z * far };
  }

  /** What he does there, and his picture. */
  gunner(s, m, dt) {
    const { u } = s,
      { g, job, fled } = m,
      P = m.to,
      d = hypot(P.x - m.x, P.z - m.z);
    let [clip, rate, at, face, tool, more] = this.task(s, m, P, d, fled, job, dt);
    if (g.piece.barrel < 1.7) clip = SMALL[clip] ?? clip;
    m.h += wrap(face - m.h) * min(1, dt * 5);
    if (clip !== m.clip)
      Object.assign(m, { was: m.clip, wasT: m.t, bl: 1, clip, t: CLIPS.foot[clip].loop && !job ? m.seed * 4 : 0 });
    const { dur, loop } = CLIPS.foot[clip];
    m.t = at === undefined ? m.t + dt * rate : min(1, max(0, at)) * dur;
    if (loop) m.t %= dur;
    m.bl = max(0, m.bl - dt * 4.5);
    const row = LOOKROW[u.side ? 'gunD' : 'gunF'];
    const { men, height, minds } = this.troops,
      foe = u.foe ?? null;
    minds.single(m, dt, { threat: foe, near: foe && u.gap < 300 ? 0.7 : 0.2, shaken: fled ? 1 : 0, work: !!job });
    men.put('musket', m.x, m.z, m.h, clip, m.t, m.was, m.wasT, m.bl, 14, row, m.seed, 0.6, u.side);
    if (!tool && !more && m.r) return;
    const y = height(m.x, m.z),
      far = hypot(m.x - this.eye.x, m.z - this.eye.z, y - this.eye.y);
    if (far > 200) return; // beyond this nobody can make out a rammer
    const size = men.swell?.(far) ?? 1,
      show = (k, layer = this.tools.get(g.piece)[k]) =>
        men.pose(layer, 'musket', m.x, y, m.z, m.h, clip, m.t, m.was, m.wasT, m.bl, 0, row, m.seed, 0, size);
    if (tool) show(tool);
    if (tool === 'linstock') show(tool, this.smoke);
    if (more) show(more);
    if (!m.r && more !== 'horn') show('hornWorn');
  }

  /** What the drill asks of a man now: { place, act, part }. Whoever is late does not skip his task. */
  job(g, r) {
    const [stage, , place, act, part] = duty(min(r, 9), g.stage, g.part, g.spent);
    if (part !== undefined) return { place, act, part };
    return { place, act, part: stage === g.stage ? g.part : 1 }; // what belongs to a stage that is over, or was left out, is done
  }

  /** How a gunner does it: movement, its speed, how far through it he is if that is set, which way he faces, what he holds. */
  task(s, m, P, d, fled, job, dt) {
    const { g, r } = m,
      go = atan2(P.x - m.x, P.z - m.z);
    if (fled) return m.v > 0.4 ? [C.gRun, max(0.5, m.v / 2.6), undefined, go] : [C.gStand, 1, undefined, m.h];
    if (g.about > 0.98 || (s.on && s.u.speed < 0.2))
      return [
        m.v > 0.3 ? C.gWalk : C.gStand,
        m.v > 0.3 ? max(0.5, m.v / 1.35) : 1,
        undefined,
        m.v > 0.3 && d > 1 ? go : g.h,
      ];
    if (g.shifts) {
      if (d > 0.5) return [C.gWalk, max(0.5, m.v / 1.35), undefined, go];
      if (r < 4) return [C.gHeave, 0.9, undefined, g.h + (r % 2 ? 1 : -1) * 0.5, 'spike'];
      return r < 6 ? [r % 2 ? C.gWheelL : C.gWheelR, 0.7, undefined, g.h] : [C.gStand, 1, undefined, g.h];
    }
    if (g.moving)
      return [
        r > 7 ? C.gWalk : r > 5 ? C.gPush : r % 2 ? C.gPullL : C.gPullR,
        max(0.35, s.u.speed / 1.1),
        undefined,
        g.h,
      ];
    const { act, part } = job;
    if (d < 0.3 && act.clip === 'gVent') g.stopped = true;
    const item = m.hand && ITEMS[m.hand],
      held = item ? (item.shape ?? m.hand) : '';
    if (m.doing) {
      const { t, back, place } = m.doing;
      return [C[ITEMS[m.doing.item].take], 1, back ? 1 - t : t, turned(g, place), held];
    }
    m.walks = d > 0.6 || (m.v > 0.25 && d > (m.errand || m.walks ? 0.12 : 0.35));
    if (m.walks) return [C[item ? item.walk : 'gWalk'], max(0.4, m.v / 1.35), undefined, go, held];
    if (m.errand)
      return [C[item?.hold || restless(m.seed, this.t, !!item)], 1, undefined, turned(g, m.errand.place), held];
    const to = this.facing(g, m, act.face),
      idle = C[item?.hold || restless(m.seed, this.t, !!item)];
    let k = -1;
    if (act.by) k = (part - act.by[0]) / (act.by[1] - act.by[0]);
    else if (act.once) k = m.did = min(1, (m.did ?? 0) + dt / CLIPS.foot[C[act.clip]].dur);
    else return [act.clip ? C[act.clip] : idle, act.rate * (0.88 + 0.24 * m.seed), undefined, to, held];
    if (k < 0 || k >= 1) return [idle, 1, undefined, to, held];
    if (act.gone && k > act.gone && m.hand) {
      m.hand = null; // it is in the barrel
      m.spent = act;
      return [C[act.clip], 1, k, to];
    }
    // powder: from the sack into the ladle, and out of the ladle at the bottom of the bore
    if (act.clip === 'gPrick' && k > 0.3) g.stopped = false; // out with the peg
    if (act.clip === 'gPour' && k > 0.25 && k < 0.8) return [C.gPour, 1, k, to, held, 'grains'];
    const full = (act.clip === 'gFill' && k > 0.35) || (act.clip === 'gLadle' && k < 0.55);
    return [C[act.clip], 1, k, to, full && held ? 'loaded' : held, act.belt && k > 0.15 && k < 0.93 ? act.belt : ''];
  }

  facing(g, m, face) {
    if (face === 'enemy') return g.h;
    const L = g.piece.barrel,
      across = (g.x - m.x) * cos(g.h) - (g.z - m.z) * sin(g.h) > 0 ? 1 : -1;
    if (face === 'across') return g.h + across * (PI / 2);
    let a = [0, 0];
    if (face === 'muzzle') a = [0, L * 0.62];
    if (face === 'vent') a = [0, vent(g.piece)[1]];
    if (face === 'breech') a = [0, -L * 0.38];
    if (face === 'trail') a = [0, 0.35 - g.piece.trail];
    if (face === 'wheel') a = [across * 0.72, 0.6];
    if (face === 'spoon') a = [-0.05, 0.42, 'spoon'];
    if (face === 'stores') {
      // whichever heap he stands at
      let near = 9;
      const q = {};
      for (const [right, f] of Object.values(STORES)) {
        spot(g, [right, f, 'ground'], q);
        const d = hypot(q.x - m.x, q.z - m.z);
        if (d < near) [near, a] = [d, [right, f, 'ground']];
      }
    }
    const q = spot(g, a, {});
    return atan2(q.x - m.x, q.z - m.z);
  }
}
