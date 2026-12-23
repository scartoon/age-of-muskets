// Batteries for the closer view of the command map: the pieces, their crews at the steps of Saint-Remy's drill, and their smoke.
// Like troops.js it only shows what the map's battle says: a battery fires, moves, stands or has fled.
import * as THREE from 'three';
import { post, STEPS } from '../cannon/crew.js';
import { PIECES } from '../cannon/data.js';
import { barrel, carriage, stores, tool, TOOLS, wheel } from '../cannon/shapes.js';
import { C, CLIPS } from '../content/clips.js';
import { F } from '../content/facts.js';
import { PI, abs, atan2, ceil, cos, floor, hypot, max, min, sin, wrap } from '../core/maths.js';
import { LOOKROW } from '../draw/looks.js';

const { random } = Math; // looks only
const ORDER = Object.keys(STEPS);
const LIT = 1.1; // seconds from the match to the shot

export const GUN_SETTINGS = {
  reach: 460, // metres from the camera within which a battery is drawn whole
  guns: 10, // pieces in a battery
  gap: 13, // metres between them, as in army-command/js/army.js
  cycle: 75, // seconds from shot to shot, as in battle.js
  piece: u => PIECES[u.side ? 3 : 8], // French 8-pounders and Dutch 3-pounders: which guns stood at Fleurus is not known
};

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
        stores: mesh(stores(p), most),
      });
      const long = p.barrel > 1.7 ? 2 : 1.4;
      this.tools.set(
        p,
        Object.fromEntries(
          Object.entries(TOOLS).map(([k, shape]) => [
            k,
            troops.men.tool(tool(shape(k === 'ball' ? p.r : long)), most * 3),
          ]),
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

  /** Before the picture, between Men.start() and Men.done(). The same arguments as Troops.frame(). */
  frame(units, t, dt, eye, seen = () => true) {
    this.t = t;
    this.eye = eye;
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
        if (u.state === 'gone') continue;
        this.near.set(u, (s = this.muster(u)));
      }
      this.serve(s, dt);
    }
    for (const m of this.parts.values()) for (const q of Object.values(m)) q.instanceMatrix.needsUpdate = true;
  }

  muster(u) {
    const piece = this.set.piece(u),
      s = { u, piece, x: u.x, z: u.z, h: u.h, guns: [], men: [] };
    for (let k = 0; k < this.set.guns; k++) {
      const g = {
        piece,
        back: 0,
        wheel: 0,
        shots: floor(random() * 10),
        stage: 'ready',
        since: random() * this.set.cycle,
        h: u.h,
        seed: random(),
      };
      s.guns.push(g);
      this.place(s, g, k);
    }
    const at = {};
    for (let i = 0; i < u.men; i++) {
      const g = s.guns[i % s.guns.length],
        r = floor(i / s.guns.length);
      post(null, g, r, at);
      const seed = (((i + 1) * 0.618034 + u.seed * 7.13) % 1) * 0.998 + 0.001;
      s.men.push({
        g,
        r,
        x: at.x,
        z: at.z,
        h: u.h,
        v: 0,
        clip: C.stand,
        t: random() * 4,
        was: C.stand,
        wasT: 0,
        bl: 0,
        seed,
      });
    }
    return s;
  }

  place(s, g, k) {
    const off = (k - (this.set.guns - 1) / 2) * this.set.gap,
      b = -2.4 - g.back;
    g.x = s.x - cos(s.h) * off + sin(s.h) * b;
    g.z = s.z + sin(s.h) * off + cos(s.h) * b;
    g.h = s.h;
  }

  serve(s, dt) {
    const { u } = s,
      left = u.state === 'broken' || u.state === 'gone';
    this.lose(s);
    if (!left) {
      const x = s.x,
        z = s.z,
        pull = min(1, dt / 0.5);
      if (hypot(u.x - x, u.z - z) > 60) [s.x, s.z] = [u.x, u.z];
      s.x += (u.x - s.x) * pull;
      s.z += (u.z - s.z) * pull;
      s.h += wrap(u.h - s.h) * pull;
      s.moving = u.speed > 0.2;
      s.go = ((s.x - x) * sin(s.h) + (s.z - z) * cos(s.h)) / s.piece.wheel; // how far the wheels turn
    } else s.moving = false;
    s.guns.forEach((g, k) => {
      if (!left) this.load(s, g, dt, u.state === 'firing' && s.men.some(m => m.g === g));
      this.place(s, g, k);
      g.moving = s.moving;
      if (s.moving) g.wheel += s.go;
      this.draw(g);
    });
    if (u.state === 'gone') return;
    for (const m of s.men) this.gunner(s, m, dt, left);
  }

  /** Where a gun is in its round. It goes on loading if the enemy leaves, and then waits, loaded. */
  load(s, g, dt, firing) {
    const { cycle } = this.set,
      busy = cycle - 6,
      p = g.piece;
    if (s.moving) {
      g.back = 0;
      g.stage = 'ready';
      g.since = busy + random() * 4;
      return;
    }
    if (dt > cycle / 3)
      g.since = random() * (firing ? cycle : busy); // the battle ran on unseen
    else if (g.since < cycle - LIT) g.since = min(firing ? cycle : cycle - LIT, g.since + dt);
    else if (!firing)
      g.wait = random() * 25; // loaded and waiting: when the order comes, each gun is laid and fired in its own time
    else if (g.wait > 0) g.wait -= dt;
    else g.since += dt;
    if (g.since >= cycle) {
      g.since -= cycle;
      g.shots++;
      this.shoot(s, g);
    }
    const q = g.since,
      wet = g.shots % 10 === 0, // sponged every tenth shot: Chandler p. 206
      from = wet ? 0 : STEPS.sponge;
    if (q < 2.2) {
      g.stage = 'clear';
      g.prog = 0;
      g.back = p.recoil * (1 - (1 - min(1, q / 1.1)) ** 2);
    } else if (q < busy) {
      g.prog = from + ((1 - from) * (q - 2.2)) / (busy - 2.2);
      g.stage = ORDER.find(n => g.prog < STEPS[n]) || 'lay';
      const up = (g.prog - STEPS.prime) / (STEPS.up - STEPS.prime);
      const back = p.recoil * (1 - min(1, max(0, up)));
      if (g.stage === 'up') g.wheel += (g.back - back) / p.wheel;
      g.back = back;
    } else {
      g.back = 0;
      g.prog = 1;
      g.stage = q > cycle - LIT && !(g.wait > 0) ? 'clear' : 'ready';
    }
    g.light = q > cycle - LIT && !(g.wait > 0) ? cycle - q : 0;
  }

  shoot(s, g) {
    const { smoke, height } = this.troops,
      { t } = this,
      p = g.piece,
      X = sin(g.h),
      Z = cos(g.h),
      ground = height(g.x, g.z),
      out = p.barrel * 0.62,
      x = g.x + X * out,
      z = g.z + Z * out,
      y = ground + p.bore,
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
    smoke.puff(g.x - X * p.barrel * 0.33, y + 0.15, g.z - Z * p.barrel * 0.33, g.h, t, 3);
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
    for (let k = 0; k < 7; k++)
      smoke.puff(
        x + X * k * 0.3,
        y,
        z + Z * k * 0.3,
        g.h + (random() - 0.5) * 0.12,
        t + k * 0.004,
        1,
        0,
        0,
        reach * 0.55,
      );
    this.set.onShot?.(x, y, z, s.u);
  }

  lose(s) {
    const { u } = s;
    while (s.men.length > max(0, u.men)) {
      const [m] = s.men.splice(floor(random() * s.men.length), 1);
      this.troops.body({ type: 'foot', side: u.side, look: u.side ? 'gunD' : 'gunF' }, m.x, m.z, m.h, m.seed, 0);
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
      s = sin(g.h),
      c = cos(g.h),
      y = height(g.x, g.z),
      k = men.swell ? men.swell(hypot(g.x - this.eye.x, g.z - this.eye.z, y - this.eye.y)) : 1,
      pitch = -atan2(height(g.x + s, g.z + c) - height(g.x - s, g.z - c), 2),
      at = (ahead, left, up) => [
        g.x + (s * ahead * cos(pitch) + c * left) * k,
        y + (up - ahead * sin(pitch)) * k,
        g.z + (c * ahead * cos(pitch) - s * left) * k,
      ],
      turn = pitch + (g.wheel % (2 * PI));
    this.put(m.carriage, g.x, y, g.z, g.h, pitch, 0, k);
    this.put(m.barrel, ...at(0, 0, p.bore), g.h, pitch - 0.02, 0, k);
    this.put(m.wheel, ...at(0, 0.72, p.wheel), g.h, turn, 0, k);
    this.put(m.wheel, ...at(0, -0.72, p.wheel), g.h, turn, 0, k);
    const X = g.x + s * g.back,
      Z = g.z + c * g.back; // the chest and the balls stay where they are when the gun recoils
    if (!g.moving) this.put(m.stores, X, height(X, Z), Z, g.h, pitch, 0, k);
  }

  // ---------- the crews ----------
  gunner(s, m, dt, fled) {
    const { u } = s,
      { g, r } = m,
      P = {};
    if (fled) {
      P.x = u.x + (m.seed - 0.5) * u.w;
      P.z = u.z + (((m.seed * 917) % 1) - 0.5) * 34;
    } else post(null, g, r, P);
    const dx = P.x - m.x,
      dz = P.z - m.z,
      d = hypot(dx, dz);
    if (dt > 0) {
      if (d > 90) Object.assign(m, { x: P.x, z: P.z, v: 0 });
      else {
        const go = min(d * min(1, dt / 0.3), (fled ? 3.4 : d > 9 ? 2.4 : max(1.5, u.speed * 1.5)) * dt);
        if (d > 0.01) {
          m.x += (dx / d) * go;
          m.z += (dz / d) * go;
        }
        m.v += (go / dt - m.v) * min(1, dt * 6);
      }
    }
    const [clip, rate, at, face] = this.task(s, m, P, d, fled);
    m.h += wrap(face - m.h) * min(1, dt * 5);
    if (clip !== m.clip)
      Object.assign(m, { was: m.clip, wasT: m.t, bl: 1, clip, t: CLIPS.foot[clip].loop ? m.seed * 4 : 0 });
    const { dur, loop } = CLIPS.foot[clip];
    m.t = at === undefined ? m.t + dt * rate : min(1, max(0, at)) * dur;
    if (loop) m.t %= dur;
    m.bl = max(0, m.bl - dt * 4.5);
    const row = LOOKROW[u.side ? 'gunD' : 'gunF'];
    const { men, height } = this.troops;
    men.put('musket', m.x, m.z, m.h, clip, m.t, m.was, m.wasT, m.bl, 2, row, m.seed, 0.6, u.side);
    const name = !fled && this.toolOf(g, m);
    if (!name) return;
    const y = height(m.x, m.z),
      far = hypot(m.x - this.eye.x, m.z - this.eye.z, y - this.eye.y);
    if (far > 200) return; // beyond this nobody can make out a rammer
    men.pose(
      this.tools.get(g.piece)[name],
      'musket',
      m.x,
      y,
      m.z,
      m.h,
      clip,
      m.t,
      m.was,
      m.wasT,
      m.bl,
      0,
      row,
      m.seed,
      0,
      men.swell?.(far) ?? 1,
    );
  }

  /** What a gunner does: movement, its speed, how far through it he is if the drill sets that, and which way he faces. */
  task(s, m, P, d, fled) {
    const { g, r } = m,
      st = g.stage,
      go = atan2(P.x - m.x, P.z - m.z),
      part = (a, b) => (g.prog - STEPS[a]) / (STEPS[b] - STEPS[a]);
    if (fled) return m.v > 0.4 ? [C.flee, max(0.5, m.v / 2.6), undefined, go] : [C.stand, 1, undefined, m.h];
    if (g.moving) return [r < 8 ? C.gPush : C.gCarry, max(0.35, s.u.speed / 1.1), undefined, g.h];
    if (m.v > 0.25 && d > 0.35) return [m.v > 2 ? C.run : r > 7 ? C.gCarry : C.walk, m.v / 1.35, undefined, go];
    // the four at the barrel face the vent or the muzzle, the others the enemy
    const L = g.piece.barrel,
      lead = r === 2 ? L * 0.62 + 0.25 : r === 3 ? L * 0.62 + 0.1 : -L * 0.38,
      h = r < 4 ? atan2(g.x + sin(g.h) * lead - m.x, g.z + cos(g.h) * lead - m.z) : g.h;
    if (r === 0 && st !== 'clear')
      return st === 'lay' || st === 'ready'
        ? [C.gPoint, 1, undefined, h]
        : [C.gVent, st === 'prime' ? 1.4 : 1, undefined, h];
    if (r === 1) return st === 'clear' && g.light > 0 ? [C.gFire, 1, 1 - g.light / LIT, h] : [C.gHold, 1, undefined, h];
    if (r === 2) {
      if (st === 'sponge') return [C.gSponge, 1, part('stop', 'sponge'), h];
      if (st === 'powder') return [C.gLadle, 1, part('sponge', 'powder'), h];
      if (st === 'ram') return [C.gRam, 1, part('powder', 'ram'), h];
      if (st === 'wad') return [C.gRam4, 1, part('ball', 'wad'), h];
      return [C.gHold, 1, undefined, h];
    }
    if (r === 3 && st === 'ball') return [C.gServe, 1, part('ram', 'ball'), h];
    if (st === 'up' && r < 8) return [C.gPush, 0.7, undefined, h];
    if ((r === 4 || r === 5) && st === 'lay') return [C.gHeave, 1, undefined, h];
    return [C.stand, 1, undefined, h];
  }

  toolOf(g, m) {
    if (m.r === 1) return m.clip === C.gPush ? '' : 'linstock';
    if (m.r === 2) return m.clip === C.gPush ? '' : { sponge: 'sponge', powder: 'ladle' }[g.stage] || 'rammer';
    if (m.r === 3) return m.clip === C.gServe && m.t > 1.7 && m.t < 5.3 ? 'ball' : '';
    return m.r < 6 && m.clip === C.gHeave ? 'spike' : '';
  }
}
