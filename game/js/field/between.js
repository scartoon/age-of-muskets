// Life between the lines: brigadiers with their aides, the major of each battalion, messengers, the general's own party, and carts with
// powder and ball. They are only something to see. Orders reach the troops without them, and nobody of them can be hurt.
// From the books: the major and his adjutant served on horseback (Chandler p. 118); ammunition waggons stood between the two lines, the main
// park further back (Chandler pp. 209 to 210, after Saint-Remy); aides-de-camp carried orders at Fleurus (Relation, 1690, p. 182).
// Ours, for want of a source: how many there are, where exactly they wait, how often they ride, and the shape of the cart.
import * as THREE from 'three';
import { C, CLIPS } from '../content/clips.js';
import { PI, atan2, cos, floor, hypot, max, min, sin, sqrt, wrap } from '../core/maths.js';
import { LOOKROW } from '../draw/looks.js';
import { cart, wheel } from './cart.js';
import { ground } from './apart.js';
import { keepOut, thing } from './obstacles.js';
import { gait, SETTINGS } from './troops.js';

const { random } = Math; // looks only
export const TRAFFIC = {
  reach: 1000, // metres from the eye within which they are drawn
  messengers: 9, // to each army
  carts: 8,
  room: 3.5, // metres that a rider keeps from a body of troops as he rides round it
  walk: 1.6, // metres a second
  trot: 3.7,
  gallop: 6.6,
  cart: 1.25,
};
const STEP = 0.4, // seconds; longer steps are cut up
  LINK = [2.55, 2.75]; // metres from the axle to the shaft horse, and from him to the leader
const formed = u => u.state !== 'gone' && u.state !== 'broken' && u.men > 0;

/** Does the straight way from p to q cross this oblong, made larger by room? How far along (0 to 1), or 2 if not. */
function crosses(o, x, z, X, Z, room) {
  const A = o.a + room,
    B = o.b + room,
    side = (x, z) => (x - o.x) * o.c - (z - o.z) * o.s,
    on = (x, z) => (x - o.x) * o.s + (z - o.z) * o.c;
  let from = 0,
    to = 1;
  for (const [p, q, R] of [
    [side(x, z), side(X, Z), A],
    [on(x, z), on(X, Z), B],
  ]) {
    const d = q - p;
    if (Math.abs(d) < 1e-6) {
      if (Math.abs(p) >= R) return 2;
      continue;
    }
    const a = (-R - p) / d,
      b = (R - p) / d;
    from = max(from, min(a, b));
    to = min(to, max(a, b));
  }
  return from < to ? from : 2;
}

/** The first turning point on a way from x, z to X, Z round all these oblongs. */
export function wayRound(boxes, x, z, X, Z, room, depth = 0, met = new Set()) {
  let first = null,
    at = 2;
  for (const o of boxes) {
    if (met.has(o)) continue;
    const k = crosses(o, x, z, X, Z, room - 0.3);
    if (k < at) [at, first] = [k, o];
  }
  if (!first || depth > 5) return [X, Z];
  const o = first,
    corner = (i, j) => {
      const a = (o.a + room) * i,
        b = (o.b + room) * j;
      return [o.x + a * o.c + b * o.s, o.z - a * o.s + b * o.c];
    },
    on = (x - o.x) * o.s + (z - o.z) * o.c,
    off = (x - o.x) * o.c - (z - o.z) * o.s;
  let best = null,
    long = 1e9;
  for (const i of [-1, 1])
    for (const j of [-1, 1]) {
      const c = corner(i, j);
      // he can only make for a corner that he sees
      if (
        crosses(o, x, z, ...c, room - 0.3) < 2 &&
        !(Math.abs(off) < o.a + room - 0.3 && Math.abs(on) < o.b + room - 0.3)
      )
        continue;
      const d = corner(i, -j),
        rest =
          crosses(o, ...c, X, Z, room - 0.3) < 2
            ? hypot(d[0] - c[0], d[1] - c[1]) + hypot(X - d[0], Z - d[1])
            : hypot(X - c[0], Z - c[1]),
        shut = boxes.some(
          p =>
            p !== o &&
            Math.abs((c[0] - p.x) * p.c - (c[1] - p.z) * p.s) < p.a + room * 0.5 &&
            Math.abs((c[0] - p.x) * p.s + (c[1] - p.z) * p.c) < p.b + room * 0.5,
        ),
        l = hypot(c[0] - x, c[1] - z) + rest + (shut ? 400 : 0);
      if (l < long && hypot(c[0] - x, c[1] - z) > 0.8) [long, best] = [l, c];
    }
  if (!best) return [X, Z];
  met.add(o);
  return wayRound(boxes, x, z, ...best, room, depth + 1, met);
}

export class Between {
  /** troops: Troops, for its men, ground, houses and 'apart'. B: the map's battle, with units, brigades and general. */
  constructor(troops, scene, B, set = {}) {
    Object.assign(this, { troops, B, set: { ...TRAFFIC, ...set } });
    const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }),
      mesh = (g, n) => {
        const m = new THREE.InstancedMesh(g, material, n);
        m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        m.frustumCulled = false;
        m.castShadow = m.receiveShadow = true;
        scene.add(m);
        return m;
      };
    this.o = new THREE.Object3D();
    this.o.rotation.order = 'YXZ';
    this.carts = mesh(cart(), this.set.carts * 2);
    this.wheels = mesh(wheel(), this.set.carts * 4);
    this.muster();
  }

  muster() {
    const { B, set } = this;
    this.units = B.units;
    this.last = null;
    this.all = [];
    this.staffs = B.brigades
      .filter(b => b.type !== 'gun')
      .map(b => {
        const s = { b, side: b.side, x: b.x, z: b.z, h: b.h };
        s.party = [0, 1, 2].map(k => this.rider('staff', b.side, { s, k }));
        return s;
      });
    for (const u of B.units) if (u.type === 'foot') this.rider('major', u.side, { u });
    if (B.general) for (let k = 0; k < 6; k++) this.rider('suite', 0, { k });
    for (const side of [0, 1]) {
      for (let k = 0; k < set.messengers; k++) this.rider('messenger', side, { until: random() * 40 });
      for (let k = 0; k < set.carts; k++) this.rider('cart', side, { until: random() * 90, k });
    }
  }

  rider(kind, side, more) {
    const a = {
      kind,
      side,
      x: 0,
      z: 0,
      h: 0,
      v: 0,
      seed: random() * 0.998 + 0.001,
      clip: C.hStand,
      t: random() * 4,
      was: C.hStand,
      wasT: 0,
      bl: 0,
      until: 0,
      look: 0,
      idle: 0,
      new: true,
      ...more,
    };
    this.all.push(a);
    return a;
  }

  // ---------- where each wants to be ----------
  /** The brigadier's place: behind the middle of what is left of his brigade. */
  posts() {
    for (const s of this.staffs) {
      const up = s.b.units.filter(formed);
      s.up = up.length;
      if (!up.length) continue;
      const mx = up.reduce((q, u) => q + u.x, 0) / up.length,
        mz = up.reduce((q, u) => q + u.z, 0) / up.length,
        u = up.reduce((q, o) => (hypot(o.x - mx, o.z - mz) < hypot(q.x - mx, q.z - mz) ? o : q)),
        g = this.box.get(u),
        back = g.b + 24,
        x = u.x - g.s * back,
        z = u.z - g.c * back;
      s.moving = u.speed > 0.2;
      if (s.x === s.b.x || hypot(x - s.x, z - s.z) > (s.moving ? 4 : 14)) Object.assign(s, { x, z, h: u.h });
    }
  }

  /** Sets a.X, a.Z, the way he will face there (a.H) and his pace (a.pace). */
  wish(a, t) {
    const { set } = this;
    if (a.kind === 'major') {
      const { u } = a;
      a.off = !formed(u);
      if (a.off) return;
      const g = this.box.get(u);
      if (t > a.until) {
        a.until = t + 40 + random() * 100;
        a.along = (random() - 0.5) * 1.5;
      }
      const l = a.along * g.a,
        back = g.b + 6.5;
      a.X = u.x + g.c * l - g.s * back;
      a.Z = u.z - g.s * l - g.c * back;
      a.H = u.h;
      a.pace = max(hypot(a.X - a.x, a.Z - a.z) > 40 ? set.trot : set.walk, u.speed * 1.4);
    } else if (a.kind === 'staff') {
      const { s, k } = a;
      a.off = !s.up;
      if (a.off) return;
      const r = [0, -3.1, 3.3][k],
        b = [0, 3.4, 3.9][k];
      a.X = s.x + cos(s.h) * r - sin(s.h) * b;
      a.Z = s.z - sin(s.h) * r - cos(s.h) * b;
      a.H = s.h + (a.seed - 0.5) * 0.5;
      a.pace = hypot(a.X - a.x, a.Z - a.z) > 30 ? set.trot : set.walk;
    } else if (a.kind === 'suite') {
      const g = this.B.general,
        r = [0, -3, 3.1, -1.6, 1.7, 5.2][a.k],
        b = [0, 3.2, 3.6, 7, 7.3, 6][a.k];
      a.X = g.x + cos(g.h) * r - sin(g.h) * b;
      a.Z = g.z - sin(g.h) * r - cos(g.h) * b;
      a.H = g.h + (a.seed - 0.5) * 0.5;
      const far = hypot(a.X - a.x, a.Z - a.z);
      a.pace = far > 60 ? set.gallop : far > 14 ? set.trot : set.walk;
    } else if (a.kind === 'messenger') {
      if (!a.goal?.up || (a.there && t > a.until)) {
        // to another brigadier of his army, sooner to a near one; he does not ride across the whole field
        const list = this.staffs.filter(s => s.up && s.side === a.side && s !== a.goal);
        a.off = !list.length;
        if (a.off) return;
        const from = a.goal ?? list[floor(random() * list.length)];
        list.sort((p, q) => hypot(p.x - from.x, p.z - from.z) - hypot(q.x - from.x, q.z - from.z));
        a.goal = list[floor(random() ** 1.6 * min(9, list.length))];
        a.there = false;
        a.place = random() * 5 - 2.5;
      }
      const s = a.goal,
        r = a.place,
        b = -4.6; // he stops before the brigadier and salutes
      a.X = s.x + cos(s.h) * r - sin(s.h) * b;
      a.Z = s.z - sin(s.h) * r - cos(s.h) * b;
      a.H = s.h + PI;
      a.pace = set.gallop;
      if (!a.there && hypot(a.X - a.x, a.Z - a.z) < 1.6) {
        a.there = true;
        a.greet = t;
        a.until = t + 12 + random() * 35;
      }
    } else {
      // carts: between a stand behind the second line and the battalions that are firing
      if (!a.goal || !formed(a.goal) || (a.there && t > a.until)) {
        const foot = this.units.filter(u => u.type === 'foot' && u.side === a.side && formed(u));
        a.off = !foot.length;
        if (a.off) return;
        const hot = foot.filter(u => u.state === 'firing'),
          list = a.goal && !a.home ? foot : hot.length ? hot : foot,
          near = list
            .sort((p, q) => hypot(p.x - a.x, p.z - a.z) - hypot(q.x - a.x, q.z - a.z))
            .slice(0, a.new ? 99 : 6);
        a.home = a.goal ? !a.home : random() < 0.5; // next he goes back for more
        a.goal = near[floor(random() * near.length)];
        a.there = false;
        a.along = (random() - 0.5) * 1.4;
      }
      const g = this.box.get(a.goal),
        back = g.b + (a.home ? 120 : 15),
        l = a.along * g.a,
        X = g.x + g.c * l - g.s * back,
        Z = g.z - g.s * l - g.c * back;
      if (a.X === undefined || hypot(X - a.X, Z - a.Z) > 25) Object.assign(a, { X, Z });
      a.H = undefined;
      a.pace = set.cart;
      if (!a.there && hypot(a.X - a.x, a.Z - a.z) < 3) {
        a.there = true;
        a.until = t + 90 + random() * 150;
      }
    }
  }

  // ---------- the way there ----------
  /** The first turning point round troops and houses. Looked up again every second or so. */
  steer(a, t) {
    const room = a.kind === 'cart' ? 4.2 : this.set.room,
      near = [];
    for (const g of this.boxes) {
      const d = hypot(g.x - a.x, g.z - a.z);
      if (d < 420 + g.a) near.push(g);
    }
    const { solid } = this.troops.set;
    if (solid) for (const b of houses(solid, a.x, a.z, a.X, a.Z)) near.push(b);
    a.way = wayRound(near, a.x, a.z, a.X, a.Z, room);
    a.look = t + 0.7 + random() * 0.6;
  }

  ride(a, t, dt) {
    const last = hypot(a.X - a.x, a.Z - a.z);
    if (a.there && last < 6 && a.kind !== 'major') a.idle = 1;
    const still = last < (a.v < 0.1 ? 1.6 : 0.5) || (a.idle && last < 5);
    a.idle = 0;
    if (still) {
      a.v = max(0, a.v - 4 * dt);
      if (a.H !== undefined && a.v < 0.5) a.h += max(-0.9 * dt, min(0.9 * dt, wrap(a.H - a.h)));
      return;
    }
    if (t > a.look || !a.way || hypot(a.way[0] - a.x, a.way[1] - a.z) < 1.5) this.steer(a, t);
    const [X, Z] = a.way,
      dx = X - a.x,
      dz = Z - a.z,
      turn = wrap(atan2(dx, dz) - a.h),
      slow = a.kind === 'cart' ? 0.5 : 1.1,
      want =
        min(a.pace * (0.92 + a.seed * 0.16), sqrt(2 * slow * last) + 0.15) *
        max(a.kind === 'cart' ? 0.6 : 0.12, cos(turn)), // a cart must keep rolling to turn
      rate = a.kind === 'cart' ? 0.45 : 1.9;
    a.v += max(-3.5 * dt, min(1.8 * dt, want - a.v));
    a.h += max(-rate * dt, min(rate * dt, turn));
    let go = min(a.v * dt, last);
    const p = [a.x + sin(a.h) * go, a.z + cos(a.h) * go];
    this.clear(a, p, go);
    a.x = p[0];
    a.z = p[1];
  }

  /** Trees and walls that he meets on the way. */
  clear(a, p, go) {
    const { solid } = this.troops.set;
    if (!solid) return;
    const near = solid.near(p[0], p[1], a.h, 1, 2, 0.95);
    if (near.solid.length) keepOut(near, p, 0.95, a.way, [a.x, a.z], go);
  }

  // ---------- each picture ----------
  /** After Troops.move(): everybody takes his step and is told to 'apart'. */
  move(units, t, dt, eye, seen = () => true) {
    const { troops } = this;
    if (units !== this.units) this.muster();
    this.eye = eye;
    this.box = new Map();
    this.boxes = [];
    for (const u of units) {
      if (u.state === 'gone' || !(u.men > 0)) continue;
      const g = ground(u, SETTINGS[u.type]);
      if (u.state === 'broken') {
        g.a += 5;
        g.b += 14;
      }
      this.box.set(u, g);
      this.boxes.push(g);
    }
    this.posts();
    const jumped = this.last === null || t < this.last || t - this.last > dt + 5; // the map covered the field meanwhile
    this.last = t;
    for (const a of this.all) {
      this.wish(a, t);
      if (a.off) {
        a.new = true;
        continue;
      }
      if (a.new || (jumped && a.kind !== 'messenger' && a.kind !== 'cart') || hypot(a.X - a.x, a.Z - a.z) > 6000)
        this.set_(a);
      for (let left = dt; left > 1e-6; left -= STEP) this.ride(a, t, min(STEP, left));
      if (a.kind === 'cart') this.draw_(a, dt);
      this.act(a, t, dt);
    }
    const { apart } = troops;
    troops.about = [];
    this.shown = [];
    for (const a of this.all) {
      if (a.off || hypot(a.x - eye.x, a.z - eye.z) > this.set.reach) continue;
      this.shown.push(a);
      if (hypot(a.x - eye.x, a.z - eye.z) > SETTINGS.reach) {
        a.at = -1;
        continue;
      }
      troops.about.push(a);
      const horse = q => apart.horse(q.x, q.z, sin(q.h), cos(q.h), a.v > 0.2 ? 0.5 : 0.25, a.v > 0.2 ? 1 : 0, a.side);
      a.at = horse(a);
      if (a.kind === 'cart') {
        a.shaft.at = horse(a.shaft);
        a.bed.at = apart.body(a.bed.x, a.bed.z, 0.02, 0, a.side);
        for (const k of [-0.75, 0, 0.75]) apart.circle(a.bed.at, sin(a.bed.h) * k, cos(a.bed.h) * k, 0.45);
        for (const k of [-0.6, 0.6]) apart.circle(a.bed.at, cos(a.bed.h) * k, -sin(a.bed.h) * k, 0.45);
        a.man.at = apart.man(a.man.x, a.man.z, 1, 1, a.side);
        const n = sin(a.bed.h),
          c = cos(a.bed.h);
        if (a.v < 0.3) troops.things.push((a.wide = thing(a.bed.x - n * 1.3, a.bed.z - c * 1.3, a.x + n * 1.3, a.z + c * 1.3, 1.1, a.side, a.wide))); // prettier-ignore
      }
    }
  }

  /** Puts him where he wants to be, on a spot that is free. */
  set_(a) {
    a.new = false;
    a.x = a.X;
    a.z = a.Z;
    if (a.kind === 'cart' || a.kind === 'messenger') {
      // somewhere on his way already
      a.x += (random() - 0.5) * 60;
      a.z += (random() - 0.5) * 60;
    }
    a.h = a.H ?? random() * 6.28;
    a.v = 0;
    a.way = null;
    for (let k = 0; k < 6; k++)
      for (const g of this.boxes) {
        const l = (a.x - g.x) * g.c - (a.z - g.z) * g.s,
          f = (a.x - g.x) * g.s + (a.z - g.z) * g.c;
        if (Math.abs(l) >= g.a + 3 || Math.abs(f) >= g.b + 3) continue;
        const to = -g.b - 4 - f;
        a.x += g.s * to;
        a.z += g.c * to;
      }
    const p = [a.x, a.z];
    this.clear(a, p, 0);
    [a.x, a.z] = p;
    if (a.kind !== 'cart') return;
    const back = d => ({ x: a.x - sin(a.h) * d, z: a.z - cos(a.h) * d, h: a.h });
    a.shaft = back(LINK[1]);
    a.bed = Object.assign(back(LINK[0] + LINK[1]), { roll: 0 });
    a.man = Object.assign(back(LINK[1]), { v: 0, t: random() });
    a.man.x += cos(a.h) * 1.2;
    a.man.z -= sin(a.h) * 1.2;
  }

  /** The leader pulls the shaft horse, he the cart; the driver walks on the left, at the head of the shaft horse. */
  draw_(a, dt) {
    const pull = (q, by, d) => {
      const dx = by.x - q.x,
        dz = by.z - q.z,
        l = hypot(dx, dz) || 1;
      q.h = atan2(dx, dz);
      const on = l - d;
      q.x += (dx / l) * on;
      q.z += (dz / l) * on;
      return on;
    };
    pull(a.shaft, a, LINK[1]);
    a.bed.roll += pull(a.bed, a.shaft, LINK[0]) / 0.72;
    // the shafts hold the horse nearly straight before the cart
    a.shaft.h = a.bed.h + max(-0.45, min(0.45, wrap(a.shaft.h - a.bed.h)));
    const m = a.man,
      s = a.shaft,
      X = s.x + cos(s.h) * 1.15 + sin(s.h) * 0.9,
      Z = s.z - sin(s.h) * 1.15 + cos(s.h) * 0.9,
      dx = X - m.x,
      dz = Z - m.z,
      d = hypot(dx, dz),
      go = d > 30 ? d : min(d, 1.9 * dt);
    if (d > 0.01) {
      m.x += (dx / d) * go;
      m.z += (dz / d) * go;
    }
    if (dt > 0) m.v += (min(3, go / dt) - m.v) * min(1, dt * 5);
    m.h = s.h;
    m.t += dt * (m.v > 0.25 ? m.v / 1.35 : 1);
  }

  act(a, t, dt) {
    let clip,
      rate = 1;
    if (a.kind === 'messenger' && a.there && t - a.greet < 2.5 && a.v < 0.3) clip = C.hSalute;
    else [clip, rate] = gait(a.v);
    if (clip !== a.clip)
      Object.assign(a, { was: a.clip, wasT: a.t, bl: 1, clip, t: clip === C.hSalute ? 0 : a.seed * 4 });
    const { dur, loop } = CLIPS.horse[clip];
    a.t = clip === C.hSalute ? min(dur, a.t + dt) : a.t + dt * rate;
    if (loop) a.t %= dur;
    a.bl = max(0, a.bl - dt * 4.5);
  }

  /** After Troops.settle(). */
  show() {
    const { apart, men } = this.troops;
    let carts = 0,
      wheels = 0;
    const back = q => {
      if (q.at < 0) return;
      q.x = apart.x[q.at];
      q.z = apart.z[q.at];
    };
    for (const a of this.shown) {
      const row = LOOKROW[a.kind === 'cart' ? (a.side ? 'gunD' : 'gunF') : a.side ? 'staffA' : 'staffF'],
        horse = (figure, q, off) =>
          men.put(
            figure,
            q.x,
            q.z,
            q.h,
            a.clip,
            (a.t + off) % CLIPS.horse[a.clip].dur,
            a.was,
            a.wasT,
            a.bl,
            0,
            row,
            (a.seed + off) % 1,
            0.2,
            a.side,
          );
      back(a);
      if (a.kind !== 'cart') {
        men.put('horse', a.x, a.z, a.h, a.clip, a.t, a.was, a.wasT, a.bl, 0, row, a.seed, 0.1, a.side);
        continue;
      }
      if (a.at >= 0) {
        a.shaft.at = a.at < 0 ? -1 : a.shaft.at;
        back(a.shaft);
        back(a.man);
      }
      horse('draft', a, 0);
      horse('draft', a.shaft, 0.37);
      const m = a.man,
        walks = m.v > 0.25,
        clip = walks ? C.gWalk : C.gStand;
      men.put(
        'musket',
        m.x,
        m.z,
        m.h,
        clip,
        m.t % CLIPS.foot[clip].dur,
        clip,
        0,
        0,
        2,
        row,
        m.seed ?? (m.seed = (a.seed * 7.7) % 1),
        0.5,
        a.side,
      );
      this.cart(a.bed, carts++, wheels);
      wheels += 2;
    }
    this.carts.count = carts;
    this.wheels.count = wheels;
    this.carts.instanceMatrix.needsUpdate = this.wheels.instanceMatrix.needsUpdate = true;
  }

  cart(b, i, j) {
    const { o } = this,
      { height } = this.troops,
      s = sin(b.h),
      c = cos(b.h),
      y = height(b.x, b.z),
      pitch = -atan2(height(b.x + s, b.z + c) - height(b.x - s, b.z - c), 2);
    o.position.set(b.x, y, b.z);
    o.rotation.set(pitch, b.h, 0);
    o.updateMatrix();
    this.carts.setMatrixAt(i, o.matrix);
    for (const k of [-1, 1]) {
      o.position.set(b.x + c * k * 0.78, y + 0.72, b.z - s * k * 0.78);
      o.rotation.set(pitch + (b.roll % (2 * PI)), b.h, 0);
      o.updateMatrix();
      this.wheels.setMatrixAt(j++, o.matrix);
    }
  }
}

/** Houses near the straight way, for as far as he looks ahead. */
function houses(solid, x, z, X, Z) {
  const l = hypot(X - x, Z - z) || 1,
    far = min(l, 160),
    found = new Set();
  for (let d = 0; d <= far; d += 30) {
    const i = floor((x + ((X - x) * d) / l) / 40),
      j = floor((z + ((Z - z) * d) / l) / 40);
    for (let a = i - 1; a <= i + 1; a++)
      for (let b = j - 1; b <= j + 1; b++)
        for (const o of solid.cells.get(`${a},${b}`) ?? []) if (!o.round || o.a > 2) found.add(o);
  }
  return found;
}
