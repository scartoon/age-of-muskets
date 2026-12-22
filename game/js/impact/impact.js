// The moment a charge arrives. No graphics in here.
//
// Every man and horse near the point of contact becomes a body with a weight and a velocity. When two meet they share their
// momentum, as in any collision where the bodies do not bounce. Nothing says how deep a squadron cuts into a line: a horse of
// 560 kg loses about an eighth of its speed on each man of 78 kg, so it spends itself in the ranks, as weight and speed dictate.
//
//   close(u, e)   horse u, charging, is about to meet horse e: every rider now decides for himself
//   begin(u, e)   unit u has reached unit e
//   balk(u, e)    the horses of u refuse to go onto e
//   owns(i)       true while this module moves man i; the simulation then leaves him alone
//   step(dt)      once a tick, after the units
//
// Events: { k: 'impact', kind, force, x, z, i } with force in kg m/s; kind: horse-man, horse-horse, horse-fall, man-man, check.
//         { k: 'dropped', i, x, z, h, vx, vz, pike } a weapon knocked out of a man's hands.
import { C, FOOT, HORSE } from '../content/clips.js';
import { F } from '../content/facts.js';
import { abs, atan2, clamp, cos, exp, floor, hypot, max, min, sin, wrap } from '../core/maths.js';
import { ST } from '../sim/states.js';
import { I } from './data.js';

// What a man or horse is doing while this module has him.
export const M = { FREE: 0, RIDE: 1, RUSH: 2, BALK: 3, THROWN: 4, LYING: 5, STAGGER: 6, TUMBLE: 7, JOLT: 8 };

const CHEST = 0.95; // metres from the middle of a horse to its chest
const HORSE_R = 0.42;
const MAN_R = 0.25;
const RIDE_TIME = 5; // no horse goes on longer than this, seconds
const RUSH_TIME = 2.6;
const GRID = 400; // who is near whom: cells of 3 m
const CELL = 3;
const STILL = 0.25; // below this a sliding body is at rest, m/s

export class Impact {
  constructor(sim, random = Math.random) {
    this.sim = sim;
    this.random = random;
    const n = sim.N,
      floats = () => new Float32Array(n);
    this.mode = new Uint8Array(n);
    this.vx = floats();
    this.vz = floats();
    this.time = floats(); // since the present mode began
    this.until = floats();
    this.hitAt = floats().fill(-9); // when this man was last struck, so that one horse does not strike him every tick
    this.against = new Uint16Array(n); // the unit he was riding at
    this.armed = new Uint8Array(n); // he still had his weapon when he was thrown
    this.shy = new Uint8Array(n); // reins back before the shock
    this.list = [];
    this.head = new Int32Array(GRID * GRID);
    this.next = new Int32Array(n);
    this.stats = { thrown: 0, staggered: 0, horsesDown: 0, depth: 0 };
  }
  rnd(a, b) {
    return a + this.random() * (b - a);
  }
  // Everybody who may run into somebody, afresh every tick: at a gallop a horse covers its own length in a third of a second.
  hash() {
    const s = this.sim,
      G = GRID;
    this.head.fill(-1);
    for (const u of s.units) {
      if (u.act !== 'melee' && u.act !== 'rout' && !(u.closing > s.t)) continue;
      for (let i = u.from; i < u.from + u.n0; i++) {
        if (s.st[i] >= ST.DEAD) continue;
        const k = clamp(floor(s.z[i] / CELL + G / 2), 1, G - 2) * G + clamp(floor(s.x[i] / CELL + G / 2), 1, G - 2);
        this.next[i] = this.head[k];
        this.head[k] = i;
      }
    }
  }
  around(i, r, f) {
    const s = this.sim,
      G = GRID,
      a = clamp(floor(s.x[i] / CELL + G / 2), 1, G - 2),
      b = clamp(floor(s.z[i] / CELL + G / 2), 1, G - 2);
    for (let q = max(1, b - r); q <= min(G - 2, b + r); q++)
      for (let p = max(1, a - r); p <= min(G - 2, a + r); p++) {
        for (let j = this.head[q * G + p]; j >= 0; j = this.next[j]) if (j !== i && s.st[j] < ST.DEAD) f(j);
      }
  }
  owns(i) {
    return this.mode[i] !== M.FREE;
  }
  horse(i) {
    return this.unit(i).T.mounted;
  }
  unit(i) {
    return this.sim.units[this.sim.uid[i]];
  }
  mass(i) {
    return this.horse(i) ? I.horseMass : I.manMass;
  }

  take(i, mode, until = 9) {
    if (!this.mode[i]) this.list.push(i);
    this.mode[i] = mode;
    this.time[i] = 0;
    this.until[i] = until;
  }
  free(i) {
    this.mode[i] = M.FREE;
    this.sim.v[i] = hypot(this.vx[i], this.vz[i]);
  }
  moving(i) {
    // the simulation keeps speed and heading, this module a velocity
    const s = this.sim;
    if (this.mode[i]) return;
    const v = s.st[i] === ST.DEAD ? 0 : s.v[i];
    this.vx[i] = sin(s.h[i]) * v;
    this.vz[i] = cos(s.h[i]) * v;
  }

  // ---------- how it starts ----------
  close(u, e) {
    const s = this.sim;
    if (u.closing > s.t) return;
    for (const [a, b] of [
      [u, e],
      [e, u],
    ]) {
      a.closing = s.t + 4;
      if (a.act === 'charge') this.enter(a, true, b);
    }
  }
  begin(u, e) {
    const s = this.sim,
      horse = u.T.mounted;
    this.enter(u, horse, e);
    // Horse that is itself moving to meet the charge goes in as well; so do men on foot who were charging.
    if (s.up(e)) {
      let sum = 0;
      for (let i = e.from; i < e.from + e.n0; i++) if (s.st[i] === ST.MELEE) sum += s.v[i];
      if (sum / max(1, e.count) > 1.2) this.enter(e, e.T.mounted, u);
    }
  }
  enter(u, horse, e) {
    const s = this.sim;
    for (let i = u.from; i < u.from + u.n0; i++) {
      if ((s.st[i] !== ST.MELEE && s.st[i] !== ST.FORM) || s.down[i] > 0 || this.mode[i]) continue;
      this.moving(i);
      if (horse) this.shy[i] = e.T.mounted && s.up(e) && this.random() < I.checks ? 1 : 0;
      else this.shy[i] = this.random() < I.footChecks ? 1 : 0;
      this.against[i] = e.id;
      this.take(i, horse ? M.RIDE : M.RUSH, (horse ? RIDE_TIME : RUSH_TIME) * this.rnd(0.8, 1.1));
    }
  }
  balk(u, e) {
    const s = this.sim;
    for (let i = u.from; i < u.from + u.n0; i++) {
      if (s.st[i] !== ST.FORM || this.mode[i]) continue;
      this.moving(i);
      this.shy[i] = this.random() < 0.3 ? 2 : 1; // 2: rears
      this.take(i, M.BALK, this.rnd(1.5, 2.6) + s.rank[i] * 0.25);
      this.hitAt[i] = 0;
    }
  }

  // ---------- every tick ----------
  step(dt) {
    const s = this.sim;
    this.fallenHorses();
    if (!this.list.length) return;
    this.hash();
    for (let k = 0; k < this.list.length; k++) this.one(this.list[k], dt); // the list may grow while we go through it
    let n = 0;
    for (const i of this.list) if (this.mode[i]) this.list[n++] = i;
    this.list.length = n;
  }
  // How far the first rank of e still is, straight ahead of i. The men are asked, not the unit: they do not keep up with it.
  toFront(i, e) {
    const s = this.sim;
    if (e.frontAt !== s.t) {
      let n = 0,
        x = 0,
        z = 0;
      for (let j = e.from; j < e.from + e.n0; j++)
        if (s.rank[j] === 0 && s.st[j] < ST.DEAD) {
          n++;
          x += s.x[j];
          z += s.z[j];
        }
      e.frontAt = s.t;
      e.frontX = n ? x / n : e.cx;
      e.frontZ = n ? z / n : e.cz;
    }
    return max(0, (e.frontX - s.x[i]) * sin(s.h[i]) + (e.frontZ - s.z[i]) * cos(s.h[i]));
  }
  // A horse shot down at speed goes on over the ground, and whatever stands in the way is struck by half a tonne.
  fallenHorses() {
    const s = this.sim;
    for (const u of s.units) {
      if (!u.T.mounted || (u.act !== 'charge' && u.act !== 'melee' && u.act !== 'rout')) continue;
      if (u.lost === u.seenLost) continue;
      u.seenLost = u.lost;
      for (let i = u.from; i < u.from + u.n0; i++) {
        if (s.st[i] !== ST.DEAD || s.t0[i] > 0.2 || this.mode[i] === M.TUMBLE) continue;
        if (!this.mode[i]) {
          this.vx[i] = sin(s.h[i]) * s.v[i];
          this.vz[i] = cos(s.h[i]) * s.v[i];
        }
        if (hypot(this.vx[i], this.vz[i]) > 2.5) this.tumble(i);
      }
    }
  }
  one(i, dt) {
    const s = this.sim,
      mode = this.mode[i];
    if (!mode) return;
    if (s.st[i] === ST.GONE) {
      this.mode[i] = M.FREE;
      return;
    }
    if (s.st[i] === ST.DEAD && mode !== M.TUMBLE && mode !== M.THROWN && mode !== M.LYING) {
      this.free(i);
      return;
    } // shot meanwhile: he falls as any other
    this.time[i] += dt;
    if (mode === M.RIDE) this.ride(i, dt);
    else if (mode === M.RUSH) this.rush(i, dt);
    else if (mode === M.BALK) this.refuse(i, dt);
    else if (mode === M.THROWN) this.thrown(i, dt);
    else if (mode === M.LYING) this.lying(i, dt);
    else if (mode === M.STAGGER) this.stagger(i, dt);
    else if (mode === M.TUMBLE) this.tumbling(i, dt);
    else if (mode === M.JOLT) this.jolt(i, dt);
  }
  drift(i, dt) {
    this.sim.x[i] += this.vx[i] * dt;
    this.sim.z[i] += this.vz[i] * dt;
  }
  slow(i, by) {
    // takes `by` m/s off the speed
    const v = hypot(this.vx[i], this.vz[i]),
      k = v > by ? 1 - by / v : 0;
    this.vx[i] *= k;
    this.vz[i] *= k;
    return v * k;
  }

  // ---------- a horse going in ----------
  ride(i, dt) {
    const s = this.sim,
      u = this.unit(i),
      h = s.h[i],
      X = sin(h),
      Z = cos(h);
    let v = hypot(this.vx[i], this.vz[i]),
      room = 99,
      side = 0,
      foe = 99,
      foeSide = 0,
      crowd = 0,
      near = -1,
      nd = 1.7;
    this.around(i, 2, j => {
      const dx = s.x[j] - s.x[i],
        dz = s.z[j] - s.z[i],
        ahead = dx * X + dz * Z,
        lat = dx * Z - dz * X;
      const other = this.unit(j),
        mounted = other.T.mounted,
        ours = other.side === u.side;
      if (mounted && ours && ahead > 0.6 && ahead < room && abs(lat) < 0.75) {
        room = ahead;
        side = lat;
      }
      if (mounted && !ours && ahead > 0 && ahead < foe && abs(lat) < 1.1) {
        foe = ahead;
        foeSide = lat;
      }
      if (mounted && hypot(dx, dz) < 1.15 && abs(ahead) < 1) crowd -= Math.sign(lat || 1) * (1.15 - abs(lat));
      if (!ours && !(s.down[j] > 0)) {
        const d = hypot(dx, dz);
        if (d < nd) {
          nd = d;
          near = j;
        }
      }
    });
    if (s.st[i] === ST.FORM) {
      // still on the way in: he spurs on to the gallop
      v = min(F.gallop * (0.9 + 0.2 * s.quick[i]) * (1 - u.fatigue * 0.3), v + 3.5 * dt);
      if (u.act === 'charge' && this.time[i] < 10) this.until[i] = this.time[i] + RIDE_TIME;
      else if (u.act !== 'charge') {
        this.free(i);
        return;
      }
    }
    // Riders behind cannot go through the horse in front of them: they close up and shoulder past.
    if (room < 2.7) {
      v = min(v, max(1.2, v - 9 * dt));
      s.h[i] = wrap(h - Math.sign(side || s.seed[i] - 0.5) * 0.5 * dt);
    }
    // Against other horse most rein back in time to stop, and the rest turn for whatever gap there is.
    const e = s.units[this.against[i]],
      meets = e.T.mounted && s.up(e);
    let pull = false;
    if (meets) {
      // even a rider who goes on takes some of the pace off
      const stop = (v * v) / (2 * I.brake) + 1 + 2 * s.quick[i],
        way = min(foe, this.toFront(i, e)) * (e.act === 'charge' ? 0.5 : 1); // each has half the ground if both are riding
      if (way < stop) {
        pull = !!this.shy[i] && v > 1.5;
        v = max(this.shy[i] ? 1.2 : min(v, 5), v - I.brake * (0.85 + 0.4 * s.seed[i]) * dt);
      }
    }
    if (foe < 9) s.h[i] = wrap(s.h[i] - Math.sign(foeSide || s.seed[i] - 0.5) * (foe < 5 ? 0.9 : 0.4) * dt);
    if (near < 0 && this.time[i] > 0.8 && s.st[i] === ST.MELEE) v = max(0, v - 2.5 * dt); // through, and reining in
    const nx = sin(s.h[i]),
      nz = cos(s.h[i]);
    // What was knocked out of line by a blow comes back slowly.
    const k = exp(-dt * 5),
      across = (this.vx[i] * nz - this.vz[i] * nx) * k;
    this.vx[i] = nx * v + nz * across;
    this.vz[i] = nz * v - nx * across;
    this.drift(i, dt);
    s.x[i] += nz * clamp(crowd, -1, 1) * dt * 1.4;
    s.z[i] -= nx * clamp(crowd, -1, 1) * dt * 1.4;
    this.strikeWith(i, nx * CHEST, nz * CHEST);
    if (this.mode[i] !== M.RIDE) return;
    if (near >= 0 && s.st[near] < ST.DEAD && this.random() < dt * F.swordWound * 1.6) s.kill(near, u);

    v = hypot(this.vx[i], this.vz[i]);
    s.v[i] = v;
    if (pull) s.play(i, C.hCheck, dt);
    else s.play(i, v > 4.2 ? C.hCharge : v > 2 ? C.hTrot : C.hWalk, dt, v > 4.2 ? v / F.gallop : v / 3.6);
    if (this.time[i] > this.until[i] || (s.st[i] !== ST.FORM && v < (near >= 0 ? I.horseStops : 1))) this.free(i);
  }

  // Everything the front of body i meets this tick. (ox, oz): from its middle to the part that strikes.
  strikeWith(i, ox, oz) {
    const s = this.sim,
      u = this.unit(i),
      px = s.x[i] + ox,
      pz = s.z[i] + oz;
    this.around(i, 1, j => {
      const other = this.unit(j),
        mounted = other.T.mounted;
      if (other.side === u.side && (mounted || this.mode[i] !== M.TUMBLE)) return;
      if (s.t - this.hitAt[j] < 0.35 && !mounted) return;
      let qx = s.x[j],
        qz = s.z[j];
      if (mounted) {
        // the nearest point along the other horse
        const X = sin(s.h[j]),
          Z = cos(s.h[j]),
          t = clamp((px - qx) * X + (pz - qz) * Z, -CHEST, CHEST);
        qx += X * t;
        qz += Z * t;
      }
      const dx = qx - px,
        dz = qz - pz,
        d = hypot(dx, dz) + 1e-3;
      if (d > HORSE_R + (mounted ? HORSE_R : MAN_R)) return;
      if (mounted) this.horses(i, j, dx / d, dz / d);
      else this.overrun(i, j, dx / d, dz / d);
    });
  }
  overrun(i, j, nx, nz) {
    const s = this.sim,
      u = this.unit(i),
      e = this.unit(j);
    this.hitAt[j] = s.t;
    if (s.down[j] > 0) {
      // a horse picks its feet up over a man on the ground, but not always
      this.vx[i] *= 0.97;
      this.vz[i] *= 0.97;
      if (this.random() < F.trample * 0.5) this.crush(j, u);
      return;
    }
    this.moving(j);
    // Some see the horse coming and spring aside.
    if (s.st[j] < ST.ROUT && this.mode[i] !== M.TUMBLE && this.random() < I.dodge) {
      const X = sin(s.h[i]),
        Z = cos(s.h[i]),
        g = (s.x[j] - s.x[i]) * Z - (s.z[j] - s.z[i]) * X < 0 ? -1 : 1;
      this.vx[j] = Z * g * 2.4;
      this.vz[j] = -X * g * 2.4;
      s.ct[j] = 0;
      this.take(j, M.STAGGER, this.rnd(0.6, 1));
      return;
    }
    const steady =
      s.st[j] === ST.MELEE && this.mode[i] !== M.TUMBLE && cos(wrap(atan2(this.vx[i], this.vz[i]) - s.h[j])) < -0.3;
    const push = this.share(i, j, nx, nz);
    if (push <= 0) return;
    this.throwMan(j, u, push / I.manMass, push);
    s.events.push({ k: 'impact', kind: 'horse-man', force: push, x: s.x[j], z: s.z[j], i: j });
    // He may have had his point up when the horse came onto it.
    const point = e.T.pikes ? I.pikeStop : e.bay ? I.bayonetStop : 0;
    if (steady && this.random() < point) {
      s.kill(i, e);
      this.tumble(i);
    }
  }
  // Two bodies meet along the line n and go on together: returns the push each gives the other, in kg m/s.
  share(i, j, nx, nz) {
    const closing = (this.vx[i] - this.vx[j]) * nx + (this.vz[i] - this.vz[j]) * nz;
    if (closing <= 0.05) return 0;
    const a = this.mass(i),
      b = this.mass(j),
      push = (closing * a * b) / (a + b);
    this.vx[i] -= (push / a) * nx;
    this.vz[i] -= (push / a) * nz;
    this.vx[j] += (push / b) * nx;
    this.vz[j] += (push / b) * nz;
    return push;
  }
  horses(i, j, nx, nz) {
    const s = this.sim,
      fallen = s.st[j] === ST.DEAD;
    if (fallen) return;
    this.moving(j);
    const push = this.share(i, j, nx, nz),
      jolt = push / I.horseMass;
    if (jolt < 0.5) return;
    s.events.push({ k: 'impact', kind: 'horse-horse', force: push, x: s.x[j], z: s.z[j], i: j });
    for (const [a, b] of [
      [i, j],
      [j, i],
    ]) {
      if (this.mode[a] === M.TUMBLE) continue;
      if (jolt > I.horseFallAt * this.rnd(0.75, 1.35)) {
        s.kill(a, this.unit(b), 1, 'horse');
        this.tumble(a);
      } else if (this.mode[a] !== M.JOLT) {
        s.ct[a] = 0;
        this.take(a, M.JOLT, this.rnd(0.55, 0.8));
      }
    }
  }
  jolt(i, dt) {
    const s = this.sim;
    this.slow(i, 3.5 * dt);
    this.drift(i, dt);
    s.v[i] = hypot(this.vx[i], this.vz[i]);
    const head = this.vx[i] * sin(s.h[i]) + this.vz[i] * cos(s.h[i]);
    s.play(i, s.seed[i] < 0.25 ? C.hRear : abs(head) > s.v[i] * 0.7 ? C.hCheck : C.hBarge, dt, 1.2);
    if (this.time[i] > this.until[i] * (s.seed[i] < 0.25 ? 2 : 1)) this.free(i);
  }

  // ---------- a horse going down ----------
  tumble(i) {
    const s = this.sim;
    this.take(i, M.TUMBLE);
    s.clip[i] = C.hTumble;
    s.ct[i] = 0;
    s.v[i] = 0;
    s.hurt[i] = 0;
    this.stats.horsesDown++;
    s.events.push({
      k: 'impact',
      kind: 'horse-fall',
      force: I.horseMass * hypot(this.vx[i], this.vz[i]),
      x: s.x[i],
      z: s.z[i],
      i,
    });
  }
  tumbling(i, dt) {
    const s = this.sim,
      v = this.slow(i, I.slide * 0.8 * dt);
    s.t0[i] += dt;
    this.drift(i, dt);
    s.play(i, C.hTumble, dt, 0.9);
    if (v > 1) this.strikeWith(i, (this.vx[i] / v) * 0.6, (this.vz[i] / v) * 0.6);
    if (v < STILL && s.ct[i] >= HORSE[C.hTumble].dur) {
      this.vx[i] = this.vz[i] = 0;
      this.free(i);
    }
  }

  // ---------- a man struck ----------
  // `gain` is the speed he is given in an instant.
  throwMan(j, by, gain, force) {
    const s = this.sim,
      v = hypot(this.vx[j], this.vz[j]);
    if (gain > I.fallAt * this.rnd(0.8, 1.25)) {
      if (by) this.unit(j).morale -= (100 / this.unit(j).n0) * I.dread;
      const way = wrap(atan2(this.vx[j], this.vz[j]) - s.h[j]),
        from = abs(way);
      if (from > 2.1) {
        s.clip[j] = C.knockBack;
        s.h[j] = wrap(s.h[j] + way - Math.sign(way) * Math.PI);
      } else if (from < 0.9) {
        s.clip[j] = C.knockFront;
        s.h[j] = wrap(s.h[j] + way);
      } else {
        s.clip[j] = C.knockSide;
        s.h[j] = wrap(s.h[j] + way - Math.PI / 2);
      } // that fall goes to his own left
      s.ct[j] = 0;
      this.armed[j] = s.noArm[j] ? 0 : 1;
      this.take(j, M.THROWN);
      s.down[j] = this.rnd(2.8, 6);
      s.foe[j] = -1;
      this.stats.thrown++;
      const u = this.unit(j);
      if (this.armed[j] && !u.T.mounted) {
        s.noArm[j] = 1;
        s.events.push({
          k: 'dropped',
          i: j,
          x: s.x[j],
          z: s.z[j],
          h: s.h[j],
          vx: this.vx[j],
          vz: this.vz[j],
          pike: u.T.pikes,
        });
      }
      // The harder he is struck, the likelier he does not get up. At a gallop's full weight this is F.trample.
      if (by && force > 0 && this.random() < F.trample * min(1, (gain / 6) ** 2)) this.crush(j, by);
      else if (gain > 3)
        s.events.push({ k: 'cry', i: j, unit: u, x: s.x[j], z: s.z[j], part: 'body', hurt: 3, how: 'horse' });
    } else if (gain > I.staggerAt && this.mode[j] !== M.THROWN && this.mode[j] !== M.LYING) {
      s.ct[j] = 0;
      this.stats.staggered++;
      this.take(j, M.STAGGER, this.rnd(0.7, 1.1));
    } else if (!this.mode[j]) {
      s.x[j] += this.vx[j] / 30;
      s.z[j] += this.vz[j] / 30;
    }
    return v;
  }
  crush(j, by) {
    // badly hurt, but he falls the way he was thrown
    const s = this.sim,
      clip = s.clip[j],
      ct = s.ct[j],
      away = this.mode[j];
    s.kill(j, by, 1, 'horse');
    s.clip[j] = clip;
    s.ct[j] = ct;
    s.hurt[j] = clip === C.knockBack && this.random() < 0.6 ? 1 : 0;
    s.noArm[j] = 1;
    if (!away) this.take(j, M.LYING);
  }
  thrown(i, dt) {
    const s = this.sim,
      v = this.slow(i, I.slide * dt),
      clip = s.clip[i];
    if (s.st[i] === ST.DEAD) s.t0[i] += dt;
    else s.down[i] -= dt;
    this.drift(i, dt);
    s.play(i, clip, dt, 0.8 + v * 0.06);
    if (v > 0.9 && this.time[i] < 0.6) this.domino(i, 0.55, 1);
    if (v < STILL && s.ct[i] >= FOOT[clip].dur) {
      this.vx[i] = this.vz[i] = 0;
      this.mode[i] = M.LYING;
      this.time[i] = 0;
    }
  }
  // He goes into the men behind him, and they into the next.
  domino(i, reach, keep) {
    const s = this.sim;
    this.around(i, 1, j => {
      const u = this.unit(j);
      if (u.T.mounted || s.down[j] > 0 || s.t - this.hitAt[j] < 0.4) return;
      const dx = s.x[j] - s.x[i],
        dz = s.z[j] - s.z[i],
        d = hypot(dx, dz) + 1e-3;
      if (d > reach) return;
      this.moving(j);
      const push = this.share(i, j, dx / d, dz / d) * keep;
      if (push < I.manMass * 0.3) return;
      this.hitAt[j] = s.t;
      this.throwMan(j, null, push / I.manMass, 0);
      s.events.push({ k: 'impact', kind: 'man-man', force: push, x: s.x[j], z: s.z[j], i: j });
    });
  }
  lying(i, dt) {
    const s = this.sim;
    if (s.st[i] === ST.DEAD) {
      // the wounded stir from here on in the simulation's own way
      s.t0[i] = max(s.t0[i], 2);
      s.v[i] = 0;
      this.mode[i] = M.FREE;
      return;
    }
    const back = s.clip[i] === C.knockBack || s.clip[i] === C.riseBack,
      rise = back ? C.riseBack : C.riseFront,
      L = FOOT[rise].dur;
    s.down[i] -= dt;
    if (s.down[i] > L) return;
    if (s.clip[i] !== rise) {
      s.clip[i] = rise;
      s.ct[i] = 0;
    }
    s.ct[i] = clamp(L - s.down[i], 0, L);
    if (s.ct[i] > L * 0.72 && this.armed[i]) s.noArm[i] = 0; // his weapon is lying beside him
    if (s.down[i] <= 0) {
      s.down[i] = 0;
      s.t0[i] = 0;
      this.vx[i] = this.vz[i] = 0;
      this.free(i);
    }
  }
  stagger(i, dt) {
    const s = this.sim,
      v = this.slow(i, 2.6 * dt);
    this.drift(i, dt);
    s.play(i, cos(wrap(atan2(this.vx[i], this.vz[i]) - s.h[i])) < 0.2 || v < 0.1 ? C.shoved : C.stagger, dt, 1.1);
    if (v > 0.5) this.domino(i, 0.5, 1);
    if (this.mode[i] === M.STAGGER && this.time[i] > this.until[i]) this.free(i);
  }

  // ---------- men on foot going in ----------
  // Most slow at the last moment and stop with weapons crossed; a few run right onto the enemy; those behind push up.
  rush(i, dt) {
    const s = this.sim,
      u = this.unit(i),
      h = s.h[i],
      X = sin(h),
      Z = cos(h),
      reach = u.T.pikes ? 2.9 : 1.35;
    let foe = 99,
      target = -1,
      room = 99,
      mx = 0,
      mz = 0;
    this.around(i, 2, j => {
      if (s.down[j] > 0) return;
      const dx = s.x[j] - s.x[i],
        dz = s.z[j] - s.z[i],
        ahead = dx * X + dz * Z,
        lat = dx * Z - dz * X,
        d = hypot(dx, dz) + 1e-3;
      if (this.unit(j).side !== u.side) {
        if (ahead > -0.2 && d < foe && abs(lat) < 1.3) {
          foe = d;
          target = j;
        }
        return;
      }
      if (ahead > 0.2 && ahead < room && abs(lat) < 0.35) room = ahead;
      if (d < 0.55) {
        mx -= (dx / d) * (0.55 - d);
        mz -= (dz / d) * (0.55 - d);
      }
    });
    let want = u.T.run;
    if (this.shy[i] && foe < reach + 1.2) want = foe < reach ? 0 : 1;
    if (room < 0.8) want = min(want, 0.7);
    const v = max(0, hypot(this.vx[i], this.vz[i])),
      now = v + clamp(want - v, -5 * dt, 3 * dt);
    this.vx[i] = X * now;
    this.vz[i] = Z * now;
    this.drift(i, dt);
    s.x[i] += clamp(mx * 5, -1.5, 1.5) * dt;
    s.z[i] += clamp(mz * 5, -1.5, 1.5) * dt;
    s.v[i] = now;
    if (target >= 0) s.face(i, atan2(s.x[target] - s.x[i], s.z[target] - s.z[i]), 3, dt);
    if (target >= 0 && foe < 0.62 && now > 0.6 && s.t - this.hitAt[target] > 0.4) {
      const dx = s.x[target] - s.x[i],
        dz = s.z[target] - s.z[i],
        mounted = this.horse(target);
      this.hitAt[target] = s.t;
      if (!mounted) {
        this.moving(target);
        const push = this.share(i, target, dx / foe, dz / foe);
        if (push > I.manMass * 0.3) {
          this.throwMan(target, null, push / I.manMass, 0);
          s.events.push({ k: 'impact', kind: 'man-man', force: push, x: s.x[target], z: s.z[target], i: target });
        }
      }
    }
    const charge = u.T.pikes ? C.pikeRun : u.bay ? C.chargeRun : C.run;
    s.play(i, now > 0.5 ? charge : u.T.pikes ? C.pikeLevel : u.bay ? C.guard : C.ready, dt, max(0.5, now / 2.6));
    if ((foe < reach && now < 0.5) || this.time[i] > this.until[i]) this.free(i);
  }

  // ---------- horses that will not go in ----------
  refuse(i, dt) {
    const s = this.sim,
      t = this.time[i],
      side = s.seed[i] < 0.5 ? -1 : 1,
      u = this.unit(i);
    const v = this.slow(i, I.brake * (0.85 + 0.35 * s.quick[i]) * dt);
    if (this.hitAt[i] === 0 && t > 0.25 + s.seed[i] * 0.6) {
      // the hooves dig in, one horse after another
      this.hitAt[i] = s.t;
      s.events.push({ k: 'impact', kind: 'check', force: I.horseMass * v * 0.5, x: s.x[i], z: s.z[i], i });
    }
    let mx = 0,
      mz = 0; // the files keep room for each other
    for (const j of [i - 1, i + 1, i - u.files]) {
      if (j < u.from || j >= u.from + u.n0 || s.st[j] >= ST.ROUT) continue;
      const dx = s.x[i] - s.x[j],
        dz = s.z[i] - s.z[j],
        d = hypot(dx, dz) + 1e-3;
      if (d < 1.2) {
        mx += (dx / d) * (1.2 - d);
        mz += (dz / d) * (1.2 - d);
      }
    }
    if (v > 0.8) s.h[i] = wrap(s.h[i] + side * (0.25 + 0.5 * s.quick[i]) * dt); // heads turn away from the points
    const h = s.h[i];
    this.vx[i] = sin(h) * v;
    this.vz[i] = cos(h) * v;
    this.drift(i, dt);
    s.x[i] += clamp(mx * 3, -1, 1) * dt;
    s.z[i] += clamp(mz * 3, -1, 1) * dt;
    s.v[i] = v;
    if (v > 3.8) s.play(i, C.hGallop, dt, v / F.gallop);
    else if (this.shy[i] === 2 && t > 0.7) s.play(i, C.hRear, dt, 1.1);
    else if (v > 0.6 || (s.clip[i] === C.hCheck && s.ct[i] < 1.05)) s.play(i, C.hCheck, dt, 0.8);
    else {
      s.play(i, C.hStand, dt);
      s.h[i] = wrap(h + side * 1.6 * dt);
    }
    if (t > this.until[i] || s.st[i] !== ST.FORM) this.free(i);
  }
}
