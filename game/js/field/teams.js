// The horses of the guns. A gun that has far to go is hung by its trail on a limber, a pair of wheels with shafts, and drawn by horses one
// before the other; the crew walks beside it. The battle says when (js/guns.js, haul()): it halts the battery while the horses are put to, and
// again while they are taken off. Short ways, and back into the line when the enemy comes, the gunners push the gun themselves.
// From the books: limber with shafts, horses in tandem, and both sent to the rear once the gun stands (Chandler pp. 144, 187, 209-210); civilian
// drivers (Chandler p. 145, Lynn p. 501); two horses for a light iron 3-pounder (Chandler p. 178). Ours: four for an 8-pounder, how close behind
// the guns they wait, how the gun is turned about, and the shape of the limber.
import * as THREE from 'three';
import { C, CLIPS } from '../content/clips.js';
import { PI, atan2, cos, hypot, max, min, sin, wrap } from '../core/maths.js';
import { LOOKROW } from '../draw/looks.js';
import { merge } from '../draw/mesh.js';
import { wheel } from '../cannon/shapes.js';

const { random } = Math; // looks only
export const TEAM = {
  horses: p => (p.kg > 2 ? 4 : 2),
  wait: -34, // metres ahead of the gun: where the leader stands while the gun is served
  lane: 5.6, // metres to the right of the gun: the way past it
  walk: 1.5, // metres a second
  trot: 3.1,
  hook: 12, // seconds after the order at which the crew begins to turn the gun about
  turn: 7, // and how long that takes
  hold: 0.62, // how high the limber carries the end of the trail
  wheel: 0.52,
};
const LINK = [2.35, 2.75]; // metres from the axle to the shaft horse, and from each horse to the next
const smooth = k => k * k * (3 - 2 * k);

/** The axle is at 0, wheel, 0; the shafts point along +z to the horse. */
function limber() {
  const OAK = '#6a5638',
    DARK = '#54452f',
    box = (w, h, d, x, y, z, rx = 0) => new THREE.BoxGeometry(w, h, d).rotateX(rx).translate(x, y, z),
    q = [
      [box(1.3, 0.12, 0.13, 0, TEAM.wheel, 0), DARK],
      [box(0.6, 0.1, 0.22, 0, TEAM.wheel + 0.1, 0), OAK],
      [box(0.8, 0.09, 0.1, 0, 0.72, 0.75), OAK],
    ];
  for (const s of [-1, 1]) q.push([box(0.08, 0.09, 3.1, s * 0.4, 0.78, 1.5, -0.1), DARK]);
  return merge(q);
}

/** From the breast of one horse to the breast of the next, along both flanks. */
function traces() {
  const q = [];
  for (const s of [-1, 1])
    q.push([
      new THREE.CylinderGeometry(0.013, 0.013, LINK[1], 5)
        .rotateX(PI / 2)
        .translate(s * 0.33, 1.02, LINK[1] / 2 + 0.45),
      '#a08c62',
    ]);
  return merge(q);
}

export class Teams {
  /** guns: Guns. most: limbers on the whole field. */
  constructor(guns, scene, material, most) {
    this.guns = guns;
    const mesh = (g, n) => {
      const m = new THREE.InstancedMesh(g, material, n);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.frustumCulled = false;
      m.castShadow = m.receiveShadow = true;
      m.count = 0;
      scene.add(m);
      return m;
    };
    this.limbers = mesh(limber(), most);
    this.traces = mesh(traces(), most * 3);
    this.wheels = mesh(wheel({ wheel: TEAM.wheel }), most * 2);
  }

  begin() {
    this.limbers.count = this.traces.count = this.wheels.count = 0;
  }

  /** What the battle wants of a battery: 'on' when its guns go behind horses, else 'off'; and how the guns are turned. */
  order(s, t, dt) {
    const { b } = s.u,
      on = t - (b.hauled ?? -1e9) < 3 && !!b.goal;
    if (s.on === undefined) Object.assign(s, { on, onSince: 99 });
    if (on !== s.on) Object.assign(s, { on, onSince: 0 });
    s.onSince += dt;
    const k = (s.onSince - (on ? TEAM.hook : 2.5)) / TEAM.turn,
      part = smooth(max(0, min(1, k)));
    s.about = on ? part : 1 - part; // 0: muzzle to the enemy, 1: trail forward
  }

  /** One gun's team takes its step. */
  move(s, g, dt) {
    const T = (g.team ??= this.muster(s, g)),
      n = T.line.length - 1, // line[0] is the limber, the last is the leader
      s_ = sin(s.h),
      c_ = cos(s.h),
      at = (right, ahead) => [g.x - c_ * right + s_ * ahead, g.z + s_ * right + c_ * ahead],
      bound = T.bound,
      lead = T.line[n],
      hook = g.piece.trail - 0.15,
      front = hook + LINK[0] + LINK[1] * (n - 1);
    if (dt > 5) return void (g.team = this.muster(s, g));
    // the way he has still to go, as points beside the gun
    if (s.on !== T.on) {
      T.on = s.on;
      T.way = s.on
        ? [
            [TEAM.lane, -20],
            [TEAM.lane, 1.5],
            [3.6, 7],
            [0, 10.5],
            [0, front + 5],
          ]
        : [
            [0, front + 5],
            [3, front + 9],
            [TEAM.lane + 0.6, front + 4],
            [TEAM.lane + 0.6, TEAM.wait - 14],
            [3, TEAM.wait - 20],
            [0, TEAM.wait - 14],
            [0, TEAM.wait],
          ];
      T.bound = 0;
      T.near = 1e9;
    }
    if (!s.on && !T.way.length && s.moving)
      T.way = [[0, TEAM.wait - 30]]; // the gun comes back by hand: they make room
    else if (!T.way.length && !s.on && hypot(...at(0, TEAM.wait).map((v, i) => v - (i ? lead.z : lead.x))) > 9)
      T.way = [
        [4, TEAM.wait - 26],
        [0, TEAM.wait - 16],
        [0, TEAM.wait],
      ];
    if (T.way.length) {
      const [X, Z] = at(...T.way[0]),
        d = hypot(X - lead.x, Z - lead.z),
        to = atan2(X - lead.x, Z - lead.z),
        a = wrap(to - lead.h),
        v = (T.v +=
          (min(T.on || T.way.length > 5 ? TEAM.trot : TEAM.walk, 0.7 + d * 0.6 + (T.way.length > 1 ? 1.6 : 0)) *
            max(0.45, cos(a)) -
            T.v) *
          min(1, dt * 1.5)),
        most = (v / 2.6) * dt; // he turns in no less than 2.6 metres
      lead.h += max(-most, min(most, a));
      lead.x += sin(lead.h) * v * dt;
      lead.z += cos(lead.h) * v * dt;
      if (d < 1.3 || (d < 4 && d > T.near + 0.01)) {
        T.way.shift();
        T.near = 1e9;
      } else T.near = d;
      this.pull(T);
    } else if (s.on) {
      // back a few steps, on to the trail, and from then on gun and team are one
      T.bound = min(1, bound + dt / 4);
      const k = T.bound < 1 ? min(1, dt / max(dt, (1 - T.bound) * 4)) : 1,
        was = [T.line[0].x, T.line[0].z];
      T.line.forEach((q, i) => {
        const [x, z] = at(0, hook + (i ? LINK[0] + LINK[1] * (i - 1) : 0));
        q.x += (x - q.x) * k;
        q.z += (z - q.z) * k;
        q.h += wrap(s.h - q.h) * k;
      });
      T.roll += ((T.line[0].x - was[0]) * s_ + (T.line[0].z - was[1]) * c_) / TEAM.wheel;
      T.v = s.u.speed;
    } else T.v = 0;
    this.drivers(T, dt);
    const fast = hypot(lead.x - (T.wx ?? lead.x), lead.z - (T.wz ?? lead.z)) / max(dt, 1e-3);
    if (dt > 0) T.seen += (min(5, fast) - T.seen) * min(1, dt * 4);
    [T.wx, T.wz] = [lead.x, lead.z];
  }

  /** Each is drawn along by the one before him. */
  pull(T) {
    for (let i = T.line.length - 2; i >= 0; i--) {
      const q = T.line[i],
        by = T.line[i + 1],
        dx = by.x - q.x,
        dz = by.z - q.z,
        l = hypot(dx, dz) || 1,
        on = l - (i ? LINK[1] : LINK[0]);
      q.h = atan2(dx, dz);
      q.x += (dx / l) * on;
      q.z += (dz / l) * on;
      if (!i) T.roll += on / TEAM.wheel;
    }
  }

  /** A driver on the left of the shaft horse, and one with the leader of a long team. */
  drivers(T, dt) {
    for (const m of T.men) {
      const q = T.line[m.by],
        X = q.x + cos(q.h) * 1.05 + sin(q.h) * 0.9,
        Z = q.z - sin(q.h) * 1.05 + cos(q.h) * 0.9,
        d = hypot(X - m.x, Z - m.z),
        go = d > 12 ? d : min(d, 3.6 * dt);
      if (d > 1e-3) {
        m.x += ((X - m.x) / d) * go;
        m.z += ((Z - m.z) / d) * go;
      }
      if (dt > 0) m.v += (min(3.6, go / dt) - m.v) * min(1, dt * 4);
      m.h = q.h;
      m.t += dt * (m.v > 2.2 ? m.v / 2.6 : m.v > 0.25 ? m.v / 1.35 : 1);
    }
  }

  muster(s, g) {
    const n = TEAM.horses(g.piece),
      on = s.on,
      lead = on ? g.piece.trail - 0.15 + LINK[0] + LINK[1] * (n - 1) : TEAM.wait,
      T = {
        on,
        way: [],
        bound: on ? 1 : 0,
        near: 1e9,
        v: 0,
        seen: 0,
        roll: 0,
        seed: random(),
        t: random() * 4,
        clip: C.hStand,
        was: C.hStand,
        wasT: 0,
        bl: 0,
        line: [],
        men: [],
      };
    for (let i = 0; i <= n; i++) {
      const ahead = lead - LINK[1] * (n - max(1, i)) - (i ? 0 : LINK[0]);
      T.line.push({ x: g.x + sin(s.h) * ahead, z: g.z + cos(s.h) * ahead, h: s.h });
    }
    for (const by of n > 2 ? [1, n] : [1])
      T.men.push({ by, x: T.line[by].x, z: T.line[by].z, h: s.h, v: 0, t: random(), seed: random() * 0.998 + 0.001 });
    return T;
  }

  /** Nobody walks through them. */
  stand(g) {
    const { apart } = this.guns.troops,
      T = g.team;
    if (!T) return;
    T.line.forEach((q, i) => {
      if (i) return void apart.horse(q.x, q.z, sin(q.h), cos(q.h), 0, 1, 0);
      const b = apart.body(q.x, q.z, 0);
      for (const k of [-1, 0, 1]) apart.circle(b, cos(q.h) * k * 0.5, -sin(q.h) * k * 0.5, 0.4);
    });
  }

  show(s, g, dt, gait) {
    const T = g.team;
    if (!T) return;
    const { men, height } = this.guns.troops,
      { side } = s.u,
      row = LOOKROW[side ? 'gunD' : 'gunF'],
      [clip, rate] = gait(T.seen < 0.15 ? 0 : T.seen);
    if (clip !== T.clip) Object.assign(T, { was: T.clip, wasT: T.t, bl: 1, clip, t: T.seed * 2 });
    T.t = (T.t + dt * rate) % CLIPS.horse[clip].dur;
    T.bl = max(0, T.bl - dt * 4);
    T.line.forEach((q, i) => {
      if (!i) return;
      const off = (i * 0.37 + T.seed) % 1;
      men.put(
        'draft',
        q.x,
        q.z,
        q.h,
        T.clip,
        (T.t + off) % CLIPS.horse[T.clip].dur,
        T.was,
        T.wasT,
        T.bl,
        0,
        row,
        off,
        0.2,
        side,
      );
      const by = T.line[i + 1];
      if (by) {
        const y = height(q.x, q.z);
        this.guns.put(
          this.traces,
          q.x,
          y,
          q.z,
          atan2(by.x - q.x, by.z - q.z),
          -atan2(height(by.x, by.z) - y, LINK[1]),
          0,
          1,
        );
      }
    });
    const plain = LOOKROW.surgeon; // drivers were hired men in their own brown or grey, not soldiers
    for (const m of T.men) {
      const c = m.v > 2.2 ? C.gRun : m.v > 0.25 ? C.gWalk : C.gStand;
      men.put('person', m.x, m.z, m.h, c, m.t % CLIPS.foot[c].dur, c, 0, 0, 0, plain, m.seed, 0.5, side);
    }
    const q = T.line[0],
      S = sin(q.h),
      K = cos(q.h),
      y = height(q.x, q.z),
      pitch = -atan2(height(q.x + S, q.z + K) - height(q.x - S, q.z - K), 2);
    this.guns.put(this.limbers, q.x, y, q.z, q.h, pitch, 0, 1);
    for (const k of [-1, 1])
      this.guns.put(
        this.wheels,
        q.x + K * k * 0.68,
        y + TEAM.wheel,
        q.z - S * k * 0.68,
        q.h,
        pitch + (T.roll % (2 * PI)),
        0,
        1,
      );
  }

  done() {
    this.limbers.instanceMatrix.needsUpdate =
      this.traces.instanceMatrix.needsUpdate =
      this.wheels.instanceMatrix.needsUpdate =
        true;
  }
}
