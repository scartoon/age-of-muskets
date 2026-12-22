// Feet, hooves, hand-to-hand fighting and the countryside. Recordings in sounds/ambient/, credits in CREDITS.md there.
// Every body of men is heard from where its men really are: late (343 m/s), duller, fainter and from its own side.
import { PLACES, cropAt, height } from '../content/ground.js';
import { carry, SHELF } from './carry.js';
import { FightSounds, FIGHT } from './fight.js';
import { Cries } from './cries.js';
import { Impacts } from './impacts.js';
import { Drill, DRILL } from './drill.js';
const { max, min, exp, random, hypot, sin, cos, sqrt, abs, PI } = Math;
export const AMBIENT = {
  base: 'sounds/ambient/',
  feet: 1.25,
  wheat: 0.8,
  hooves: 1.3,
  melee: 2.8,
  steps: 0.2,
  snort: 0.5, // loudness of each kind, for one man (or horse) at one metre
  wind: 0.3,
  hoppers: 0.16,
  lark: 1.8,
  bird: 1.5,
  country: 1.6, // country turns wind, insects and birds up or down together
  voices: 16, // bodies of men heard separately; the rest are folded into the nearest of these
  din: 0.08,
  clear: 2.5, // loudness that drowns half the countryside, and seconds for the ear to clear (estimates)
};
// All travel goes through carry.js (delay, air, wind, crops, hills). It leaves out plain distance, which is added here: gain is for one man at one metre.
// Past 12 m it fades a little slower than in life, by the same easing as the musketry (audio.js), so that the kinds of sound keep their proportion at any distance.
export function path(x, y, z, ear, wind) {
  const c = carry({ x, y, z }, ear, { wind: wind || undefined, height });
  c.gain *= max(1, c.d / 12) ** 0.25 / max(1.5, c.d);
  return c;
}

const LOOPS = { walk: 3, run: 2, wheat: 2, hwalk: 1, trot: 1, gallop: 1, melee: 1, wind: 1, hoppers: 1 },
  EDGE = 0.25; // each file repeats its first and last quarter second
const TAKES = { steps: 1, snort: 4, lark: 3, bunting: 3, hammer: 3, quail: 2 };
const GONE = 6,
  DEAD = 5,
  MELEE = 3,
  LOOK = 14,
  BEAT = 0.12,
  WIDE = 0.12; // men looked at in each unit; seconds between looks; spread (side to side) from which a unit is heard as a line and not a point

export class Ambience {
  constructor(sound, opts = {}) {
    this.s = sound;
    this.path = opts.path || path;
    this.base = opts.base || AMBIENT.base;
    this.ready = false;
    this.b = {};
    this.drill = new Drill(this);
    this.bodies = new Map();
    this.next = 0;
    this.din = 0;
    this.birds = [];
    this.loading = this.load();
    this.fight = new FightSounds(this);
    this.cries = new Cries(this);
    this.impacts = new Impacts(this);
  }
  async load() {
    const ac = this.s.ac,
      names = [...Object.entries(LOOPS), ...Object.entries(TAKES)].flatMap(([n, k]) =>
        k === 1 ? [n] : Array.from({ length: k }, (_, i) => `${n}_${i}`),
      );
    try {
      await Promise.all(
        names.map(async n => {
          const r = await fetch(`${this.base}${n}.mp3`);
          if (!r.ok) throw new Error(`${n} ${r.status}`);
          this.b[n] = await ac.decodeAudioData(await r.arrayBuffer());
        }),
      );
    } catch (e) {
      console.warn('Countryside sounds not loaded', e);
      return;
    } // the made-up hoof and melee loops carry on
    this.out = ac.createGain();
    this.out.connect(this.s.out);
    this.land = ac.createGain();
    this.land.gain.value = 0;
    this.land.connect(this.out);
    this.tap = ac.createAnalyser();
    this.tap.fftSize = 4096;
    this.s.out.connect(this.tap);
    this.wave = new Float32Array(4096);
    this.wind = this.loop('wind', this.land);
    this.hop = this.loop('hoppers', this.land);
    this.perch();
    this.ready = true;
    for (const v of Object.values(this.s.steady)) v.gain.setTargetAtTime(0, ac.currentTime, 0.5); // the made-up wind, hooves and melee give way
  }
  setCountry(v) {
    AMBIENT.country = v;
  }
  loop(name, to, rate = 1) {
    const ac = this.s.ac,
      s = ac.createBufferSource(),
      g = ac.createGain(),
      n = LOOPS[name],
      b = this.b[n > 1 ? `${name}_${(random() * n) | 0}` : name];
    s.buffer = b;
    s.loop = true;
    s.loopStart = EDGE;
    s.loopEnd = b.duration - EDGE;
    s.playbackRate.value = rate;
    g.gain.value = 0;
    s.connect(g).connect(to);
    s.start(0, EDGE + random() * (b.duration - 2 * EDGE));
    return { s, g: g.gain, was: 0, quiet: 0, node: g };
  }

  // ---------- bodies of men ----------
  // Look at a few men in each unit: where they are, how fast they go, what they walk through.
  hear(sim, u, ear, yaw, look) {
    const horse = u.T.mounted,
      n = u.n0,
      hop = max(1, n / look),
      P = { pow: 0, side: 0, wide: 0, cut: 0, shelf: 0, late: 0, near: 1e9, a: {} },
      add = (k, v) => {
        P.a[k] = (P.a[k] || 0) + v;
      };
    let seen = 0;
    for (let q = random() * hop; q < n; q += hop) {
      const i = u.from + (q | 0),
        st = sim.st[i];
      if (st === GONE || st === DEAD) continue;
      const v = sim.v[i];
      const arms = horse || st === MELEE ? '' : this.drill.bed(sim, i);
      if (v <= 0.3 && st !== MELEE && !arms) continue;
      seen++; // a man standing idle makes no sound worth sending
      const x = sim.x[i],
        z = sim.z[i],
        c = this.path(x, height(x, z) + 1, z, ear, sim.wind),
        p = c.gain * c.gain;
      P.pow += p;
      P.cut += p * c.cutoff;
      P.shelf += p * c.shelf;
      P.late += p * c.delay;
      P.near = min(P.near, c.d);
      {
        const s = this.side(x, z, ear, yaw);
        P.side += p * s;
        P.wide += p * s * s;
      }
      if (arms) add(arms, p);
      if (st === MELEE) {
        if (this.fight.ready) this.fight.layers(u, p, add);
        if (horse) add('hwalk', p * 0.5);
      } else if (horse) {
        if (v > 0.3) add(v > 6 ? 'gallop' : v > 2.6 ? 'trot' : 'hwalk', p);
      } else if (v > 0.3) add(v > 1.9 ? 'run' : 'walk', p);
      if (v > 0.3) {
        const k = cropAt(x, z)[0];
        if (k === 1) add('wheat', p * (horse ? 2 : 1));
        else if (k === 3) add('wheat', p * 0.2);
      }
    }
    if (!seen || !P.pow) return null;
    const each = hop;
    for (const k in P.a) P.a[k] *= each;
    return {
      u,
      a: P.a,
      near: P.near,
      pan: P.side / P.pow,
      wide: sqrt(max(0, P.wide / P.pow - (P.side / P.pow) ** 2)),
      cut: P.cut / P.pow,
      shelf: P.shelf / P.pow,
      late: P.late / P.pow,
      far: sqrt(P.pow / seen),
    };
  }
  /** A single rider: a courier, or the general. */
  hearRider(sim, r, ear, yaw) {
    if (!(r.v > 0.3) || r.dead) return null;
    const c = this.path(r.x, height(r.x, r.z) + 1, r.z, ear, sim.wind),
      p = c.gain * c.gain;
    return {
      u: r,
      a: { [r.v > 6 ? 'gallop' : r.v > 2.6 ? 'trot' : 'hwalk']: p },
      near: 1e9, // no snorts and single steps
      pan: this.side(r.x, r.z, ear, yaw),
      wide: 0,
      cut: c.cutoff,
      shelf: c.shelf,
      late: c.delay,
      far: c.gain,
    };
  }
  side(x, z, ear, yaw) {
    const dx = x - ear.x,
      dz = z - ear.z,
      d = hypot(dx, dz, ear.y * 0.5);
    return max(-0.9, min(0.9, -(dx * cos(yaw) - dz * sin(yaw)) / (d + 12)));
  }
  shelf(v = 0) {
    const h = this.s.ac.createBiquadFilter();
    h.type = 'highshelf';
    h.frequency.value = SHELF;
    h.gain.value = v;
    return h;
  }
  body(u) {
    let e = this.bodies.get(u);
    if (e) return e;
    const ac = this.s.ac,
      f = ac.createBiquadFilter(),
      g = ac.createGain(),
      p = ac.createStereoPanner(),
      q = ac.createStereoPanner(),
      w = ac.createGain(),
      h = this.shelf();
    f.type = 'lowpass';
    f.Q.value = -3;
    g.gain.value = 1;
    w.gain.value = 0;
    // A line of men is not a point: close to, its two halves (p and q) are separate recordings, one towards each end.
    p.connect(f);
    q.connect(f);
    f.connect(h).connect(g);
    g.connect(this.out);
    g.connect(w).connect(this.s.rev);
    e = { f, h, g, p, q, w, L: {}, fresh: true, rate: 0.95 + random() * 0.1 };
    this.bodies.set(u, e);
    return e;
  }
  march(sim, view, speed, ear, yaw, now) {
    const H = [],
      U = sim.units,
      turns = Math.ceil(U.length / 40),
      look = U.length > 30 ? 6 : LOOK;
    this.turn = (this.turn || 0) + 1;
    if (this.sim !== sim) {
      this.sim = sim;
      this.heard = [];
    }
    if (speed)
      for (let k = 0; k < U.length; k++) {
        if ((k + this.turn) % turns === 0 || this.heard.length < U.length)
          this.heard[k] = this.hear(sim, U[k], ear, yaw, look);
        const h = this.heard[k];
        if (h) H.push(turns > 1 ? { ...h, a: { ...h.a } } : h);
      } // a huge army is looked over in turns
    if (speed)
      for (const r of [...sim.couriers, ...sim.generals]) {
        const h = this.hearRider(sim, r, ear, yaw);
        if (h) H.push(h);
      }
    const loud = h => {
      let s = 0;
      for (const k in h.a) s += h.a[k] * (k === 'melee' || k in FIGHT.beds ? 14 : 1);
      return s;
    };
    H.sort((a, b) => loud(b) - loud(a));
    const own = H.slice(0, AMBIENT.voices);
    for (const h of H.slice(AMBIENT.voices)) {
      let b = own[0];
      for (const o of own)
        if (abs(o.pan - h.pan) + abs(o.late - h.late) < abs(b.pan - h.pan) + abs(b.late - h.late)) b = o;
      for (const k in h.a) b.a[k] = (b.a[k] || 0) + h.a[k];
    }
    const live = new Set(own.map(h => h.u));
    for (const h of own) {
      // The way the sound reaches the ear follows the camera at once; what the men do is heard only after the sound has crossed the field.
      const e = this.body(h.u),
        set = (q, v, t = 0.15) => (e.fresh ? q.setValueAtTime(v, now) : q.setTargetAtTime(v, now, t));
      set(e.f.frequency, h.cut);
      set(e.h.gain, h.shelf);
      const two = h.wide > WIDE;
      set(e.p.pan, max(-1, h.pan - (two ? h.wide : 0)));
      set(e.q.pan, min(1, h.pan + h.wide));
      set(e.g.gain, h.far);
      set(e.w.gain, 0.5 * min(1, (h.late * 343) / 90 + 0.1));
      e.fresh = false;
      const at = now + h.late / speed;
      for (const key of new Set([
        ...Object.keys(e.L),
        ...Object.keys(h.a),
        ...(two ? Object.keys(h.a).map(k => k + '~') : []),
      ])) {
        const half = key.endsWith('~'),
          k = half ? key.slice(0, -1) : key,
          kind = k === 'walk' || k === 'run' ? 'feet' : k === 'wheat' || k === 'melee' ? k : 'hooves',
          v =
            (half && !two ? 0 : two ? 0.707 : 1) *
            min(40, sqrt(h.a[k] || 0) / h.far) *
            (FIGHT.beds[k] ? FIGHT.beds[k] : k[1] === '_' ? DRILL.bed : AMBIENT[kind]);
        let l = e.L[key];
        if (!l) {
          if (!v) continue;
          l = e.L[key] = this.loop(k, half ? e.q : e.p, e.rate * (k === 'melee' ? 1 : 0.97 + random() * 0.06));
        }
        if (abs(v - l.was) > 0.04 * max(v, l.was)) {
          l.g.setTargetAtTime(v, at, 0.3 / speed);
          l.was = v;
        }
        l.quiet = v ? 0 : l.quiet + BEAT;
        if (l.quiet > 6) {
          l.s.stop();
          l.node.disconnect();
          delete e.L[key];
        }
      }
    }
    for (const [u, e] of this.bodies)
      if (!live.has(u)) {
        for (const k in e.L) {
          const l = e.L[k];
          if (l.was) {
            l.g.setTargetAtTime(0, now + (speed ? 0.3 : 0), speed ? 0.4 : 0.05);
            l.was = 0;
          }
          l.quiet += BEAT;
          if (l.quiet > 6) {
            l.s.stop();
            l.node.disconnect();
            delete e.L[k];
          }
        }
        if (!Object.keys(e.L).length) {
          e.f.disconnect();
          e.h.disconnect();
          e.g.disconnect();
          e.p.disconnect();
          e.q.disconnect();
          e.w.disconnect();
          this.bodies.delete(u);
        }
      }
    this.fight.update(sim, view, speed, BEAT);
    this.cries.update(sim, view, speed, BEAT);
    this.impacts.update(sim, view, speed);
    if (speed) for (const h of own) if (h.near < 28) this.close(sim, h.u, ear, view, speed);
  }
  // Right beside a file you hear single men set their feet down, each where he stands.
  close(sim, u, ear, view, speed) {
    const horse = u.T.mounted;
    for (let k = 0; k < 5; k++) {
      const i = u.from + ((random() * u.n0) | 0),
        st = sim.st[i];
      if (st >= DEAD) continue;
      const x = sim.x[i],
        z = sim.z[i],
        d = hypot(x - ear.x, z - ear.z, ear.y - height(x, z) - 1);
      if (d > 22) continue;
      if (horse) {
        if (random() < 0.004) this.one('snort_' + ((random() * 4) | 0), x, z, view, AMBIENT.snort, speed);
      } else if (sim.v[i] > 0.3 && random() < 0.55)
        this.one('steps', x, z, view, AMBIENT.steps * (0.5 + random() * 0.7), speed, ((random() * 12) | 0) * 0.5, 0.45);
    }
  }
  one(name, x, z, view, gain, speed = 1, from = 0, len = 9, y = height(x, z) + 1, wait = random() * BEAT) {
    const ac = this.s.ac,
      c = view.cam.position,
      t = this.path(x, y, z, c, this.air),
      s = ac.createBufferSource(),
      f = ac.createBiquadFilter(),
      g = ac.createGain(),
      p = ac.createStereoPanner(),
      w = ac.createGain(),
      h = this.shelf(t.shelf);
    s.buffer = this.b[name];
    s.playbackRate.value = 0.93 + random() * 0.14;
    f.type = 'lowpass';
    f.Q.value = -3;
    f.frequency.value = t.cutoff;
    g.gain.value = gain * t.gain * 3;
    p.pan.value = this.side(x, z, c, view.eye.yaw);
    w.gain.value = 0.3 * min(1, t.d / 90);
    s.connect(f).connect(h).connect(g).connect(p);
    p.connect(this.out);
    p.connect(w).connect(this.s.rev);
    s.start(ac.currentTime + t.delay / speed + wait, from, len);
    s.onended = () => {
      p.disconnect();
      w.disconnect();
    };
    return { s, f, h, g, p, w };
  }

  // ---------- the country ----------
  // Skylarks over the open fields, corn buntings and yellowhammers along hedges, quail in the standing wheat.
  perch() {
    const at = (kind, x, z, y, wait) => this.birds.push({ kind, x, z, y, wait, left: 0 }),
      hedges = PLACES?.hedges || [],
      spots = [];
    for (const [x0, z0, x1, z1] of hedges)
      for (const k of [0.25, 0.7]) spots.push([x0 + (x1 - x0) * k, z0 + (z1 - z0) * k]);
    while (spots.length < 8) spots.push([(random() - 0.5) * 600, (random() - 0.5) * 600]);
    spots
      .sort(() => random() - 0.5)
      .slice(0, 8)
      .forEach(([x, z], i) => at(i % 2 ? 'hammer' : 'bunting', x, z, 3, 2 + random() * 14));
    for (let k = 0; k < 4; k++)
      at('lark', (random() - 0.5) * 420, (random() - 0.5) * 420, 45 + random() * 40, k * 9 + random() * 6);
    for (let k = 0, n = 0; k < 400 && n < 2; k++) {
      const x = (random() - 0.5) * 560,
        z = (random() - 0.5) * 560;
      if (cropAt(x, z)[0] === 1) {
        at('quail', x, z, 0.3, 15 + random() * 40);
        n++;
      }
    }
  }
  country(sim, view, dt, now) {
    const c = view.cam.position,
      K = AMBIENT.country,
      up = max(0, c.y - height(c.x, c.z)),
      W = sim?.wind ? hypot(sim.wind.x, sim.wind.z) : 1.5;
    this.air = sim?.wind;
    // Gunfire does not frighten the birds: men on the Western Front wrote of larks singing through it. It drowns them, and they come back as the ear clears.
    this.tap.getFloatTimeDomainData(this.wave);
    let q = 0;
    for (const v of this.wave) q += v * v;
    q = sqrt(q / this.wave.length) / max(0.05, this.s.vol);
    this.din = max(q, this.din * exp(-dt / AMBIENT.clear));
    const room = 1 / (1 + (this.din / AMBIENT.din) ** 2);
    const crop = cropAt(c.x, c.z)[0],
      set = (l, v) => {
        if (abs(v - l.was) > 0.01) {
          l.g.setTargetAtTime(v, now, 0.8);
          l.was = v;
        }
      };
    this.land.gain.setTargetAtTime(K * room, now, 0.12);
    set(
      this.wind,
      AMBIENT.wind * (0.45 + 0.3 * W) * (crop === 1 || crop === 3 ? 1.15 : 0.85) * min(1.4, 0.9 + up / 160),
    );
    set(this.hop, AMBIENT.hoppers * (crop === 4 || crop === 2 ? 0.5 : 1) * exp(-up / 35));
    for (const b of this.birds) {
      if (b.now) {
        const n = b.now,
          t = this.path(b.x, b.y0, b.z, c, this.air);
        n.g.gain.setTargetAtTime(b.gain * t.gain * 3 * K * room, now, 0.12);
        n.f.frequency.setTargetAtTime(t.cutoff, now, 0.2);
        n.h.gain.setTargetAtTime(t.shelf, now, 0.2);
        n.p.pan.setTargetAtTime(this.side(b.x, b.z, c, view.eye.yaw), now, 0.15);
      }
      if ((b.wait -= dt) > 0) continue;
      const lark = b.kind === 'lark';
      if (lark && hypot(b.x - c.x, b.z - c.z) > 380) {
        b.x = c.x + (random() - 0.5) * 400;
        b.z = c.z + (random() - 0.5) * 400;
      }
      const name = `${b.kind}_${(random() * TAKES[b.kind]) | 0}`,
        len = this.b[name].duration;
      b.gain = (lark ? AMBIENT.lark : AMBIENT.bird) * (0.7 + random() * 0.5);
      b.y0 = height(b.x, b.z) + b.y;
      const n = (b.now = this.one(name, b.x, b.z, view, b.gain * K * room, 1, 0, 60, b.y0)),
        end = n.s.onended;
      n.s.onended = () => {
        end();
        if (b.now === n) b.now = null;
      };
      b.wait = len + (lark ? 12 + random() * 50 : b.kind === 'quail' ? 20 + random() * 50 : 5 + random() * 9);
    }
  }
  frame(sim, view, speed) {
    if (!this.ready) return false;
    const now = this.s.ac.currentTime;
    if (now < this.next) return true;
    const dt = this.last === undefined ? BEAT : min(1, now - this.last);
    this.last = now;
    this.next = now + BEAT;
    this.march(sim, view, speed, view.cam.position, view.eye.yaw, now);
    this.drill.frame(sim, view, speed, dt * speed);
    this.country(sim, view, dt, now);
    return true;
  }
}
