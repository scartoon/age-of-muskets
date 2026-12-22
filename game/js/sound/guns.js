// Musketry. Real recordings (sounds/, credits in sounds/CREDITS.md) in three sets: near, middle and far.
import { abs, ceil, exp, max, min, round, sqrt } from '../core/maths.js';
import { SHELF, SPEED } from './carry.js';

const { random } = Math;
// How many takes of each kind are in sounds/. Far enough apart in distance, the next set takes over.
export const GUNFIRE = {
  base: 'sounds/',
  near: 8,
  mid: 8,
  far: 8,
  lock: 5,
  pan: 3,
  midFrom: 95,
  farFrom: 380,
  voices: 340,
};

export class Guns {
  constructor(sound) {
    this.sound = sound;
    this.sounding = 0;
    this.ready = this.load();
  }

  // Recorded takes. Encoders put silence in front, so each is trimmed to its first sound.
  async load(base = GUNFIRE.base) {
    const ac = this.sound.ac,
      get = async n => {
        const b = await ac.decodeAudioData(
            await fetch(`${base}${n}.mp3`).then(r => {
              if (!r.ok) throw r.status;
              return r.arrayBuffer();
            }),
          ),
          d = b.getChannelData(0);
        let a = 0;
        while (a < d.length && abs(d[a]) < 0.012) a++;
        a = max(0, a - 24);
        const o = ac.createBuffer(1, d.length - a, b.sampleRate);
        o.copyToChannel(d.subarray(a), 0);
        return o;
      };
    try {
      const S = {};
      await Promise.all(
        ['near', 'mid', 'far', 'lock', 'pan'].map(async k => {
          S[k] = await Promise.all(Array.from({ length: GUNFIRE[k] }, (_, i) => get(`${k}_${i}`)));
        }),
      );
      // Short copies for the thick of a volley, where the field's echo carries the tail, and ripples of six shots for when even those are too many.
      const cut = (b, len) => {
        const r = b.sampleRate,
          n = min(b.length, (len * r) | 0),
          o = ac.createBuffer(1, n, r),
          s = b.getChannelData(0),
          d = o.getChannelData(0),
          f = (n * 0.45) | 0;
        for (let i = 0; i < n; i++) d[i] = s[i] * (i > n - f ? (n - i) / f : 1);
        return o;
      };
      const ripple = L => {
        const r = L[0].sampleRate,
          o = ac.createBuffer(1, (r * 0.95) | 0, r),
          d = o.getChannelData(0);
        for (let k = 0; k < 6; k++) {
          const s = L[(random() * L.length) | 0].getChannelData(0),
            at = k ? (random() * 0.16 * r) | 0 : 0,
            g = 0.7 + random() * 0.5,
            n = min(s.length, d.length - at);
          for (let i = 0; i < n; i++) d[at + i] += s[i] * g;
        }
        const n = d.length,
          f = (n * 0.4) | 0;
        for (let i = n - f; i < n; i++) d[i] *= (n - i) / f;
        return o;
      };
      for (const k of ['near', 'mid', 'far']) {
        const s = S[k].map(b => cut(b, k === 'near' ? 0.55 : 0.75));
        S[k + 'Short'] = s;
        S[k + 'Ripple'] = Array.from({ length: 5 }, () => ripple(s));
      }
      this.takes = S;
    } catch {
      this.takes = null; /* the made-up shots still play */
    }
  }

  // Every musket fired this frame. Each keeps its own moment, place and take, so a volley comes out as a ragged ripple. Neighbours share one filter and one pan to save work.
  // Loudness falls a little slower than the true 1/r, because ears adjust and laptop speakers cannot.
  volley(shots, view, speed = 1) {
    if (!this.sound.on || !shots.length) return;
    const ac = this.sound.ac,
      now = ac.currentTime,
      G = this.gun,
      L = shots.map(e => ({ e, ...this.sound.bearing(e.x, e.z, view) })).sort((a, b) => a.d - b.d);
    if (!G) {
      const g = ceil(L.length / 7);
      for (let i = 0; i < L.length; i += g)
        this.sound.at(this.sound.made.shots[(random() * 4) | 0], L[i].e.x, L[i].e.z, view, {
          gain: 0.95 * sqrt(min(g, L.length - i)),
          rate: 0.86 + random() * 0.3,
          after: L[i].e.lag || 0,
          speed,
          wet: 0.5,
        });
      return;
    }
    for (const { e } of L.slice(0, 10)) this.lock(e, view, speed);
    const bus = {},
      room = max(8, GUNFIRE.voices - this.sounding),
      crowd = this.sounding + L.length > 110,
      each = L.length <= room ? L.length : max(0, ((room * 6 - L.length) / 5) | 0); // past the limit, six shots share one source
    for (let i = 0; i < L.length; i += i < each ? 1 : 6) {
      if (this.sounding >= GUNFIRE.voices + 8) break;
      const { e, d, pan } = L[i],
        j = d * (0.88 + random() * 0.24),
        k = j > GUNFIRE.farFrom ? 'far' : j > GUNFIRE.midFrom ? 'mid' : 'near',
        id = k + round(pan * 4) + '|' + round(Math.log2(d + 20) * 2);
      const b = (bus[id] ??= (() => {
        const f = ac.createBiquadFilter(),
          h = ac.createBiquadFilter(),
          a = this.sound.path(e.x, e.z, view),
          g = ac.createGain(),
          p = ac.createStereoPanner(),
          w = ac.createGain();
        h.type = 'highshelf';
        h.frequency.value = SHELF;
        h.gain.value = a.shelf;
        f.type = 'lowpass';
        f.Q.value = 0.3;
        f.frequency.value = 500 + 17500 * exp(-d / 420);
        g.gain.value = a.gain * (16 / (16 + d)) ** 0.75;
        p.pan.value = pan;
        w.gain.value = 0.55 * min(1, d / 90 + 0.22);
        f.connect(h).connect(g).connect(p);
        p.connect(this.sound.out);
        p.connect(w).connect(this.sound.rev);
        return f;
      })());
      const s = ac.createBufferSource(),
        v = ac.createGain(),
        T = G[k + (i >= each ? 'Ripple' : crowd ? 'Short' : '')];
      s.buffer = T[(random() * T.length) | 0];
      s.playbackRate.value = 0.9 + random() * 0.2;
      v.gain.value = 2.2 * (0.62 + random() * 0.55); // no two charges are measured alike
      s.connect(v).connect(b);
      this.sounding++;
      s.onended = () => {
        this.sounding--;
      };
      s.start(now + ((e.lag || 0) + d / SPEED) / speed);
    }
  }

  // The lock itself, for men close by: flint on steel, then the priming hissing in the pan before the charge takes.
  lock(e, view, speed = 1, fizz = true) {
    const G = this.takes;
    if (!G || this.sound.bearing(e.x, e.z, view).d > 45) return;
    const o = { speed, rate: 0.9 + random() * 0.25, wet: 0.1 };
    if (e.gun?.flint) this.sound.at(G.lock[(random() * G.lock.length) | 0], e.x, e.z, view, { ...o, gain: 0.34 });
    if (fizz) this.sound.at(G.pan[(random() * G.pan.length) | 0], e.x, e.z, view, { ...o, gain: 0.3, after: 0.012 });
  }

  misfire(e, view, speed = 1) {
    if (this.takes) this.lock(e, view, speed, e.pan);
    else this.sound.at(this.sound.made.snap, e.x, e.z, view, { gain: e.pan ? 0.5 : 0.25 });
  }
}
