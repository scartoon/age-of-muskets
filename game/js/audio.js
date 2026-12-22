// Sound. Each shot is its own report: it arrives late, loses its crack with distance, and is bent by wind, heat and hills (carry.js).
// Muskets are real recordings (sounds/, credits in sounds/CREDITS.md) in three sets: near, middle and far. Everything else is made here.
import { WORDS, tongue } from './data.js';
import { Ambience } from './ambience.js';
import { height } from './field.js';
import { carry, SHELF, SPEED } from './carry.js';
import { playShout } from './shout.js';
// How many takes of each kind are in sounds/. Far enough apart in distance, the next set takes over.
export const GUNFIRE = { base: 'sounds/', near: 8, mid: 8, far: 8, lock: 5, pan: 3, midFrom: 95, farFrom: 380, voices: 340 };
const { max, min, exp, random, hypot, sin, cos, PI } = Math;
export class Sound {
  constructor() { this.on = false; this.vol = .8; this.live = 0; this.guns = 0; this.clips = {}; this.wind = { x: 0, z: 0 }; }
  start() {
    if (this.ac) { this.ac.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    const ac = this.ac = new A(), out = this.out = ac.createGain(), comp = ac.createDynamicsCompressor(); out.gain.value = this.vol; comp.threshold.value = -14; comp.knee.value = 14; comp.ratio.value = 3; comp.attack.value = .006; comp.release.value = .22;                     // slow enough to let the front of a shot through
    const lim = ac.createWaveShaper(), cu = new Float32Array(2049); for (let i = 0; i < 2049; i++) { const x = (i - 1024) / 1024 * 2, a = Math.abs(x); cu[i] = Math.sign(x) * (a < .6 ? a : .6 + .38 * Math.tanh((a - .6) / .38)); } lim.curve = cu;
    const half = ac.createGain(); half.gain.value = .5; out.connect(comp).connect(half).connect(lim).connect(ac.destination); this.on = true;
    const buf = (len, f) => { const b = ac.createBuffer(1, len * ac.sampleRate, ac.sampleRate), d = b.getChannelData(0); let s = {}; for (let i = 0; i < d.length; i++) d[i] = f(i / ac.sampleRate, s); return b; }, no = () => random() * 2 - 1;
    this.shots = [0, 1, 2, 3].map(k => buf(.9, (t, s) => { const n = no(); s.l = (s.l || 0) + (n - (s.l || 0)) * (.09 + .02 * k); s.m = (s.m || 0) + (n - (s.m || 0)) * .4; return (s.m * exp(-t * (60 - k * 6)) * 1.5 + s.l * exp(-t * (9 + k)) * 2.1 + sin(2 * PI * (92 - 60 * t) * t) * exp(-t * 17) * .8) * (t < .0015 ? t / .0015 : 1); }));
    this.snap = buf(.12, t => no() * exp(-t * 90) * .5); this.steel = [0, 1, 2].map(k => buf(.35, t => (sin(t * 2 * PI * (2300 + k * 410)) + sin(t * 2 * PI * (3710 + k * 230)) * .7 + no() * .5 * exp(-t * 80)) * exp(-t * 17) * .3));
    this.beat = buf(.32, (t, s) => { s.l = (s.l || 0) + (no() - (s.l || 0)) * .35; return (sin(2 * PI * (150 - 90 * t) * t) * exp(-t * 15) + s.l * exp(-t * 20) * .9) * .8; });
    this.hoof = buf(2, (t, s) => { s.l = (s.l || 0) + (no() - (s.l || 0)) * .05; const p = (t * 7.5) % 1; return s.l * exp(-p * 7) * 3; });
    const roar = buf(3, (t, s) => { const n = no(); s.a = (s.a || 0) + (n - (s.a || 0)) * .12; s.b = (s.b || 0) + (s.a - (s.b || 0)) * .05; return (s.a - s.b) * 1.8 * (.75 + .25 * sin(t * 2 * PI * 2 / 3) * sin(t * 2 * PI * 5 / 3)); }), air = buf(4, (t, s) => { s.l = (s.l || 0) + (no() - (s.l || 0)) * .025; return s.l * (.8 + .2 * sin(t * PI / 2)); });
    const loop = (b, g, f) => { const s = ac.createBufferSource(), v = ac.createGain(), q = ac.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = f; s.buffer = b; s.loop = true; v.gain.value = g; s.connect(q).connect(v).connect(out); s.start(); return v; }; this.vAir = loop(air, .22, 700); this.vHoof = loop(this.hoof, 0, 900); this.vRoar = loop(roar, 0, 1100);
    const rev = ac.createConvolver(), ir = ac.createBuffer(2, ac.sampleRate * 2.4, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c), r = ac.sampleRate; let l = 0, m = 0;       // open farmland: no hall, but hedges, woods and villages throw it back, ever duller
      const back = Array.from({ length: 9 }, () => [.12 + random() * 1.5, .012 + random() * .03]); for (let i = 0; i < d.length; i++) { const t = i / r, k = .22 * exp(-t * 1.6) + .02; l += (no() - l) * k; m += (l - m) * k; let g = exp(-t * 2.9) * (t < .06 ? t / .06 : 1) * .7; for (const [a, w] of back) if (t > a && t < a + w * 5) g += exp(-(t - a) / w) * .75 * exp(-a * 1.7); d[i] = m * g / Math.sqrt(k); } }
    rev.buffer = ir; const rg = ac.createGain(); rg.gain.value = .55; rev.connect(rg).connect(out); this.rev = rev; this.ready = this.load(); this.amb = new Ambience(this);
  }
  setVol(v) { this.vol = v; if (this.out) this.out.gain.value = v; }
  at(b, x, z, view, { gain = 1, rate = 1, after = 0, speed = 1, wet = .35 } = {}) {
    if (!this.on || this.live > 110) return; const c = view.cam.position, dx = x - c.x, dz = z - c.z, d = hypot(dx, dz, c.y * .5), yaw = view.eye.yaw, ac = this.ac, s = ac.createBufferSource(), f = ac.createBiquadFilter(), h = ac.createBiquadFilter(), g = ac.createGain(), p = ac.createStereoPanner(), a = this.path(x, z, view);
    s.buffer = b; s.playbackRate.value = rate; f.type = 'lowpass'; f.Q.value = -3; f.frequency.value = a.cutoff; h.type = 'highshelf'; h.frequency.value = SHELF; h.gain.value = a.shelf; g.gain.value = gain * a.gain * 9 / (9 + d); p.pan.value = max(-.9, min(.9, -(dx * cos(yaw) - dz * sin(yaw)) / (d + 12))); s.connect(f).connect(h).connect(g).connect(p); p.connect(this.out); const w = ac.createGain(); w.gain.value = wet * min(1, d / 70 + .25); p.connect(w).connect(this.rev);
    this.live++; s.onended = () => { this.live--; }; s.start(ac.currentTime + (after + d / SPEED) / speed);
  }
  // What wind, heat, crops and hills do to a sound on its way here, from a man's height at x, z.
  path(x, z, view, up = 1.4) { const c = view.cam.position; return carry({ x, y: height(x, z) + up, z }, c, { wind: this.wind, height }); }
  // Recorded takes. Encoders put silence in front, so each is trimmed to its first sound.
  async load(base = GUNFIRE.base) {
    const ac = this.ac, get = async n => { const b = await ac.decodeAudioData(await fetch(`${base}${n}.mp3`).then(r => { if (!r.ok) throw r.status; return r.arrayBuffer(); })), d = b.getChannelData(0); let a = 0; while (a < d.length && Math.abs(d[a]) < .012) a++; a = max(0, a - 24); const o = ac.createBuffer(1, d.length - a, b.sampleRate); o.copyToChannel(d.subarray(a), 0); return o; };
    try {
      const S = {}; await Promise.all(['near', 'mid', 'far', 'lock', 'pan'].map(async k => { S[k] = await Promise.all(Array.from({ length: GUNFIRE[k] }, (_, i) => get(`${k}_${i}`))); }));
      // Short copies for the thick of a volley, where the field's echo carries the tail, and ripples of six shots for when even those are too many.
      const cut = (b, len) => { const r = b.sampleRate, n = min(b.length, len * r | 0), o = ac.createBuffer(1, n, r), s = b.getChannelData(0), d = o.getChannelData(0), f = n * .45 | 0; for (let i = 0; i < n; i++) d[i] = s[i] * (i > n - f ? (n - i) / f : 1); return o; };
      const ripple = L => { const r = L[0].sampleRate, o = ac.createBuffer(1, r * .95 | 0, r), d = o.getChannelData(0); for (let k = 0; k < 6; k++) { const s = L[random() * L.length | 0].getChannelData(0), at = k ? random() * .16 * r | 0 : 0, g = .7 + random() * .5, n = min(s.length, d.length - at); for (let i = 0; i < n; i++) d[at + i] += s[i] * g; } const n = d.length, f = n * .4 | 0; for (let i = n - f; i < n; i++) d[i] *= (n - i) / f; return o; };
      for (const k of ['near', 'mid', 'far']) { const s = S[k].map(b => cut(b, k === 'near' ? .55 : .75)); S[k + 'Short'] = s; S[k + 'Ripple'] = Array.from({ length: 5 }, () => ripple(s)); }
      this.gun = S;
    } catch { this.gun = null; /* the made-up shots still play */ }
  }
  // Where a sound at x, z is for the listener: metres off, and left to right.
  bearing(x, z, view) { const c = view.cam.position, dx = x - c.x, dz = z - c.z, d = hypot(dx, dz, c.y * .5), yaw = view.eye.yaw; return { d, pan: max(-.9, min(.9, -(dx * cos(yaw) - dz * sin(yaw)) / (d + 12))) }; }
  // Every musket fired this frame. Each keeps its own moment, place and take, so a volley comes out as a ragged ripple. Neighbours share one filter and one pan to save work.
  // Loudness falls a little slower than the true 1/r, because ears adjust and laptop speakers cannot.
  volley(shots, view, speed = 1) {
    if (!this.on || !shots.length) return; const ac = this.ac, now = ac.currentTime, G = this.gun, L = shots.map(e => ({ e, ...this.bearing(e.x, e.z, view) })).sort((a, b) => a.d - b.d);
    if (!G) { const g = Math.ceil(L.length / 7); for (let i = 0; i < L.length; i += g) this.at(this.shots[random() * 4 | 0], L[i].e.x, L[i].e.z, view, { gain: .95 * Math.sqrt(min(g, L.length - i)), rate: .86 + random() * .3, after: L[i].e.lag || 0, speed, wet: .5 }); return; }
    for (const { e } of L.slice(0, 10)) this.lock(e, view, speed);
    const bus = {}, room = max(8, GUNFIRE.voices - this.guns), crowd = this.guns + L.length > 110, each = L.length <= room ? L.length : max(0, (room * 6 - L.length) / 5 | 0);      // past the limit, six shots share one source
    for (let i = 0; i < L.length; i += i < each ? 1 : 6) {
      if (this.guns >= GUNFIRE.voices + 8) break; const { e, d, pan } = L[i], j = d * (.88 + random() * .24), k = j > GUNFIRE.farFrom ? 'far' : j > GUNFIRE.midFrom ? 'mid' : 'near', id = k + Math.round(pan * 4) + '|' + Math.round(Math.log2(d + 20) * 2);
      const b = bus[id] ??= (() => { const f = ac.createBiquadFilter(), h = ac.createBiquadFilter(), a = this.path(e.x, e.z, view), g = ac.createGain(), p = ac.createStereoPanner(), w = ac.createGain(); h.type = 'highshelf'; h.frequency.value = SHELF; h.gain.value = a.shelf; f.type = 'lowpass'; f.Q.value = .3; f.frequency.value = 500 + 17500 * exp(-d / 420); g.gain.value = a.gain * (16 / (16 + d)) ** .75; p.pan.value = pan; w.gain.value = .55 * min(1, d / 90 + .22); f.connect(h).connect(g).connect(p); p.connect(this.out); p.connect(w).connect(this.rev); return f; })();
      const s = ac.createBufferSource(), v = ac.createGain(), T = G[k + (i >= each ? 'Ripple' : crowd ? 'Short' : '')]; s.buffer = T[random() * T.length | 0]; s.playbackRate.value = .9 + random() * .2; v.gain.value = 2.2 * (.62 + random() * .55);                       // no two charges are measured alike
      s.connect(v).connect(b); this.guns++; s.onended = () => { this.guns--; }; s.start(now + ((e.lag || 0) + d / SPEED) / speed);
    }
  }
  // The lock itself, for men close by: flint on steel, then the priming hissing in the pan before the charge takes.
  lock(e, view, speed = 1, fizz = true) {
    const G = this.gun; if (!G || this.bearing(e.x, e.z, view).d > 45) return; const o = { speed, rate: .9 + random() * .25, wet: .1 };
    if (e.gun?.flint) this.at(G.lock[random() * G.lock.length | 0], e.x, e.z, view, { ...o, gain: .34 }); if (fizz) this.at(G.pan[random() * G.pan.length | 0], e.x, e.z, view, { ...o, gain: .3, after: .012 });
  }
  misfire(e, view, speed = 1) { if (this.gun) this.lock(e, view, speed, e.pan); else this.at(this.snap, e.x, e.z, view, { gain: e.pan ? .5 : .25 }); }
  drum(x, z, view, kind, speed) { const P = kind === 'charge' ? [0, .16, .32, .42, .52, .68, .84, .94, 1.04, 1.2, 1.36, 1.46, 1.56, 1.72, 1.88, 2.04] : [0, .5, .75, 1, 1.12, 1.25, 1.5, 2, 2.5, 2.75, 3, 3.12, 3.25, 3.5]; if (!this.on) return; P.forEach((t, i) => this.at(this.beat, x, z, view, { gain: i % 4 ? .5 : .85, rate: .95 + random() * .06, after: t, speed: max(1, speed * .6), wet: .3 })); }
  // Voice lines: a word's 'audio' in data.js is one path, a list of takes, or { calm: [...], tense: [...], desperate: [...] }.
  take(w, stress) { let a = w.audio; if (a && typeof a === 'object' && !Array.isArray(a)) a = (stress > .6 ? a.desperate ?? a.tense : stress > .3 ? a.tense : a.calm) ?? a.calm ?? a.tense ?? a.desperate; if (!Array.isArray(a)) return a; let k = random() * a.length | 0; if (a.length > 1 && a[k] === this.lastTake) k = (k + 1) % a.length; return this.lastTake = a[k]; }
  // An answer to the player, not a sound of the field: it comes at once and stays clear at any distance, only a little softer far off.
  async reply(u, file, view) {
    if (!this.on) return; const my = this.replyN = (this.replyN || 0) + 1, ac = this.ac;
    try {
      const b = this.clips[file] ??= await fetch(file).then(r => { if (!r.ok) throw Error(r.status); return r.arrayBuffer(); }).then(a => ac.decodeAudioData(a)); if (my !== this.replyN) return;      // a later click has taken over
      this.replying?.gain.gain.setTargetAtTime(0, ac.currentTime, .03); this.replying?.src.stop(ac.currentTime + .15);
      const c = view.cam.position, dx = u.x - c.x, dz = u.z - c.z, d = hypot(dx, dz), yaw = view.eye.yaw, src = ac.createBufferSource(), gain = ac.createGain(), p = ac.createStereoPanner(); src.buffer = b; src.playbackRate.value = .8 + (u.id * 37 % 100) / 100 * .1; gain.gain.value = .6 + .6 * exp(-d / 60);
      p.pan.value = max(-.6, min(.6, -(dx * cos(yaw) - dz * sin(yaw)) / (d + 20))); src.connect(gain).connect(p).connect(this.out); src.start(); this.replying = { src, gain }; src.onended = () => { if (this.replying?.src === src) this.replying = null; };
    } catch { /* the words still show */ }
  }
  async voice(u, cmd, view, stress = 0) { const w = WORDS[tongue(u)][cmd]; if (!this.on || !w?.audio) return; try { const f = this.take(w, stress), b = this.clips[f] ??= await fetch(f).then(r => r.arrayBuffer()).then(a => this.ac.decodeAudioData(a)); playShout(this, b, { x: u.x, z: u.z, view, gain: 2.8, rate: .8 + (u.id * 37 % 100) / 100 * .14 + (random() - .5) * .03 }); } catch { /* the caption still shows */ } }
  frame(sim, view, speed) { this.wind = sim.wind; if (!this.on || this.amb.frame(sim, view, speed)) return; const c = view.cam.position; let h = 0, r = 0; if (speed) for (const u of sim.units) { if (!u.count) continue; const d = hypot(u.x - c.x, u.z - c.z, c.y * .5); if (u.type === 'horse' && u.speed > 2.5) h += 14 / (14 + d); if (u.act === 'melee') r += 16 / (16 + d); } const t = this.ac.currentTime; this.vHoof.gain.setTargetAtTime(min(.7, h * .6), t, .3); this.vRoar.gain.setTargetAtTime(min(.4, r * .32), t, .4); }
}
