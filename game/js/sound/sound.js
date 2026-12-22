// Sound. Each one arrives late, loses its crack with distance, and is bent by wind, heat and hills (carry.js).
// This file holds the mixing desk and places single sounds on the field. What makes a noise has its own file:
// guns.js, voices.js, ambience.js (with drill.js, fight.js and cries.js) and music.js.
import { height } from '../content/ground.js';
import { cos, hypot, max, min, sin } from '../core/maths.js';
import { Ambience } from './ambience.js';
import { carry, SHELF, SPEED } from './carry.js';
import { Guns } from './guns.js';
import { madeUp, openField } from './made.js';
import { DrumMarch } from './music.js';
import { SOUND_PARTS } from './parts.js';
import { Voices } from './voices.js';

const { random } = Math;
const MOST = 110; // single sounds at once, muskets not counted

export class Sound {
  constructor() {
    this.on = false;
    this.vol = 0.8;
    this.live = 0;
    this.wind = { x: 0, z: 0 };
    this.parts = {};
  }

  /** Call from a click: browsers allow no sound before one. */
  start() {
    if (this.ac) {
      this.ac.resume();
      return;
    }
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return;
    const ac = (this.ac = new A()),
      out = (this.out = ac.createGain()),
      comp = ac.createDynamicsCompressor();
    out.gain.value = this.vol;
    comp.threshold.value = -14;
    comp.knee.value = 14;
    comp.ratio.value = 3;
    comp.attack.value = 0.006;
    comp.release.value = 0.22; // slow enough to let the front of a shot through
    const lim = ac.createWaveShaper(),
      cu = new Float32Array(2049);
    for (let i = 0; i < 2049; i++) {
      const x = ((i - 1024) / 1024) * 2,
        a = Math.abs(x);
      cu[i] = Math.sign(x) * (a < 0.6 ? a : 0.6 + 0.38 * Math.tanh((a - 0.6) / 0.38));
    }
    lim.curve = cu;
    const half = ac.createGain();
    half.gain.value = 0.5;
    out.connect(comp).connect(half).connect(lim).connect(ac.destination);
    this.on = true;

    this.made = madeUp(ac);
    this.steady = {
      air: this.loop(this.made.air, 0.22, 700),
      hoof: this.loop(this.made.hoof, 0, 900),
      roar: this.loop(this.made.roar, 0, 1100),
    };
    const rev = (this.rev = ac.createConvolver()),
      wet = ac.createGain();
    rev.buffer = openField(ac);
    wet.gain.value = 0.55;
    rev.connect(wet).connect(out);

    this.guns = new Guns(this);
    this.voices = new Voices(this);
    this.amb = new Ambience(this);
    this.drums = new DrumMarch(this);
    for (const [name, Part] of Object.entries(SOUND_PARTS)) this.parts[name] = new Part(this);
    this.ready = this.guns.ready;
  }

  loop(b, g, f) {
    const { ac } = this,
      s = ac.createBufferSource(),
      v = ac.createGain(),
      q = ac.createBiquadFilter();
    q.type = 'lowpass';
    q.frequency.value = f;
    s.buffer = b;
    s.loop = true;
    v.gain.value = g;
    s.connect(q).connect(v).connect(this.out);
    s.start();
    return v;
  }

  setVol(v) {
    this.vol = v;
    if (this.out) this.out.gain.value = v;
  }

  /** One sound at a place on the field. after: seconds to wait. wet: how much of the field's echo. */
  at(b, x, z, view, { gain = 1, rate = 1, after = 0, speed = 1, wet = 0.35 } = {}) {
    if (!this.on || this.live > MOST) return;
    const c = view.cam.position,
      dx = x - c.x,
      dz = z - c.z,
      d = hypot(dx, dz, c.y * 0.5),
      yaw = view.eye.yaw,
      ac = this.ac,
      s = ac.createBufferSource(),
      f = ac.createBiquadFilter(),
      h = ac.createBiquadFilter(),
      g = ac.createGain(),
      p = ac.createStereoPanner(),
      a = this.path(x, z, view);
    s.buffer = b;
    s.playbackRate.value = rate;
    f.type = 'lowpass';
    f.Q.value = -3;
    f.frequency.value = a.cutoff;
    h.type = 'highshelf';
    h.frequency.value = SHELF;
    h.gain.value = a.shelf;
    g.gain.value = (gain * a.gain * 9) / (9 + d);
    p.pan.value = max(-0.9, min(0.9, -(dx * cos(yaw) - dz * sin(yaw)) / (d + 12)));
    s.connect(f).connect(h).connect(g).connect(p);
    p.connect(this.out);
    const w = ac.createGain();
    w.gain.value = wet * min(1, d / 70 + 0.25);
    p.connect(w).connect(this.rev);
    this.live++;
    s.onended = () => {
      this.live--;
    };
    s.start(ac.currentTime + (after + d / SPEED) / speed);
  }

  /** What wind, heat, crops and hills do to a sound on its way here, from a height of up metres at x, z. */
  path(x, z, view, up = 1.4) {
    const c = view.cam.position;
    return carry({ x, y: height(x, z) + up, z }, c, { wind: this.wind, height });
  }

  /** Where a sound at x, z is for the listener: metres off, and left to right. */
  bearing(x, z, view) {
    const c = view.cam.position,
      dx = x - c.x,
      dz = z - c.z,
      d = hypot(dx, dz, c.y * 0.5),
      yaw = view.eye.yaw;
    return { d, pan: max(-0.9, min(0.9, -(dx * cos(yaw) - dz * sin(yaw)) / (d + 12))) };
  }

  /** A drum call, beaten by sums: P is the time of each stroke, in seconds. */
  drum(x, z, view, kind, speed) {
    if (!this.on) return;
    BEATS[kind].forEach((t, i) =>
      this.at(this.made.beat, x, z, view, {
        gain: i % 4 ? 0.5 : 0.85,
        rate: 0.95 + random() * 0.06,
        after: t,
        speed: max(1, speed * 0.6),
        wet: 0.3,
      }),
    );
  }

  frame(sim, view, speed, real = 0) {
    this.wind = sim.wind;
    if (!this.on) return;
    this.drums.frame(sim, view, speed, real);
    for (const p of Object.values(this.parts)) p.frame?.(sim, view, speed, real);
    if (this.amb.frame(sim, view, speed)) return;
    // the made-up hooves and roar, until the recordings are there
    const c = view.cam.position;
    let h = 0,
      r = 0;
    if (speed)
      for (const u of sim.units) {
        if (!u.count) continue;
        const d = hypot(u.x - c.x, u.z - c.z, c.y * 0.5);
        if (u.T.mounted && u.speed > 2.5) h += 14 / (14 + d);
        if (u.act === 'melee') r += 16 / (16 + d);
      }
    const t = this.ac.currentTime;
    this.steady.hoof.gain.setTargetAtTime(min(0.7, h * 0.6), t, 0.3);
    this.steady.roar.gain.setTargetAtTime(min(0.4, r * 0.32), t, 0.4);
  }
}

const BEATS = {
  charge: [0, 0.16, 0.32, 0.42, 0.52, 0.68, 0.84, 0.94, 1.04, 1.2, 1.36, 1.46, 1.56, 1.72, 1.88, 2.04],
  march: [0, 0.5, 0.75, 1, 1.12, 1.25, 1.5, 2, 2.5, 2.75, 3, 3.12, 3.25, 3.5],
};
