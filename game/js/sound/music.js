// Period music. On the field, drummers play from where their unit stands. Before and after the battle, chamber music plays straight to the listener.
// Nothing here is fetched until it is first needed, so it does not slow the start of the game.
import { REGIMENTS } from '../content/armies.js';
import { cos, exp, hypot, max, min, sin } from '../core/maths.js';
import { SHELF, SPEED } from './carry.js';

const { random } = Math;
const MUSIC = 'music/';
// The music of each screen, in the order in which it plays.
const SCREENS = {
  menu: ['marais_prelude', 'marais_sarabande', 'couperin_chaconne'],
  deploy: ['marais_allemande'],
  won: ['marais_chaconne'],
  lost: ['marais_tombeau'],
};

export class FieldMusic {
  // sound: the game's Sound object. It needs ac, out, rev and path(x, z, view).
  constructor(sound, { voices = 6, level = 1.1 } = {}) {
    this.sound = sound;
    this.voices = voices;
    this.level = level;
    this.takes = {};
    this.on = new Map();
  }
  take(name) {
    return (this.takes[name] ??= fetch(MUSIC + name + '.mp3')
      .then(r => {
        if (!r.ok) throw Error(name + ' ' + r.status);
        return r.arrayBuffer();
      })
      .then(b => this.sound.ac.decodeAudioData(b))
      .catch(e => {
        console.warn('music', e.message);
        return null;
      }));
  }
  // Call about five times a second with every unit whose drummers are beating: [{ id, x, z, tune }]. A unit left out stops.
  // still: true while the game is paused.
  update(units, view, still = false) {
    const c = view.cam.position,
      far = u => hypot(u.x - c.x, u.z - c.z),
      near = still ? [] : [...units].sort((a, b) => far(a) - far(b)).slice(0, this.voices),
      keep = new Set(near.map(u => u.id));
    for (const [id, v] of this.on)
      if (!keep.has(id)) {
        this.stop(v);
        this.on.delete(id);
      }
    for (const u of near) {
      let v = this.on.get(u.id);
      if (v && v.tune !== u.tune) {
        this.stop(v);
        v = null;
      }
      if (!v) this.on.set(u.id, (v = this.begin(u)));
      this.place(v, u, view);
    }
  }
  begin(u) {
    const ac = this.sound.ac,
      v = {
        tune: u.tune,
        late: ac.createDelay(8),
        air: ac.createBiquadFilter(),
        bend: ac.createBiquadFilter(),
        gain: ac.createGain(),
        pan: ac.createStereoPanner(),
        wet: ac.createGain(),
        fresh: true,
      };
    v.air.type = 'lowpass';
    v.air.Q.value = 0.3;
    v.bend.type = 'highshelf';
    v.bend.frequency.value = SHELF;
    v.late.connect(v.air).connect(v.bend).connect(v.gain).connect(v.pan);
    v.pan.connect(this.sound.out);
    if (this.sound.rev) v.pan.connect(v.wet).connect(this.sound.rev);
    this.take(u.tune).then(b => {
      if (!b || v.done) return;
      const s = (v.src = ac.createBufferSource());
      s.buffer = b;
      s.loop = true;
      s.playbackRate.value = 0.985 + random() * 0.03;
      s.connect(v.late);
      s.start();
    }); // no two corps keep quite the same time
    return v;
  }
  place(v, u, view) {
    const ac = this.sound.ac,
      c = view.cam.position,
      dx = u.x - c.x,
      dz = u.z - c.z,
      d = hypot(dx, dz, c.y * 0.5),
      yaw = view.eye.yaw,
      a = this.sound.path(u.x, u.z, view),
      t = ac.currentTime;
    const set = (p, x, glide) => (v.fresh ? p.setValueAtTime(x, t) : p.setTargetAtTime(x, t, glide));
    set(v.gain.gain, this.level * a.gain * (16 / (16 + d)) ** 0.75, 0.15);
    set(v.air.frequency, min(500 + 17500 * exp(-d / 420), ac.sampleRate * 0.45), 0.15);
    set(v.bend.gain, a.shelf, 0.15);
    set(v.pan.pan, max(-0.9, min(0.9, -(dx * cos(yaw) - dz * sin(yaw)) / (d + 12))), 0.15);
    set(v.wet.gain, 0.55 * min(1, d / 90 + 0.22), 0.15);
    set(v.late.delayTime, min(7.9, d / SPEED), 1.5);
    v.fresh = false; // the delay glides slowly, or a moving camera would bend the pitch
  }
  stop(v) {
    v.done = true;
    const t = this.sound.ac.currentTime;
    v.gain.gain.setTargetAtTime(0, t, 0.12);
    v.src?.stop(t + 0.8);
    setTimeout(() => {
      v.pan.disconnect();
      v.wet.disconnect();
    }, 1200);
  }
}

/** Drummers beat the march from their unit's place in the line: one corps of drums for each battalion on the move. */
export class DrumMarch {
  constructor(sound) {
    this.field = new FieldMusic(sound);
    this.wait = 0;
    this.beating = []; // the corps of drums beating now: { x, z }
  }

  frame(sim, view, speed, real) {
    if ((this.wait -= real) > 0) return;
    this.wait = 0.2;
    const beating = new Map();
    for (const u of sim.units) {
      const tune = REGIMENTS[u.regiment].march,
        id = `${u.side} ${u.regiment} ${(u.id / 6) | 0}`;
      if (tune && u.count && u.act === 'move' && u.speed > 0.2 && !beating.has(id))
        beating.set(id, { id, x: u.cx, z: u.cz, tune });
    }
    this.beating = [...beating.values()];
    this.field.update(this.beating, view, !speed);
  }

  /** Whether a unit's march is beaten by real drums. */
  static has(u) {
    return !!REGIMENTS[u.regiment].march;
  }
}

export class ScreenMusic {
  constructor(vol = 0.5) {
    this.vol = vol;
    this.a = null;
    this.name = null;
  }
  // Streams, so it starts at once and needs little memory. Browsers allow it only after a first click or key press.
  play(screen) {
    if (this.name === screen) return;
    this.hush();
    this.name = screen;
    const list = SCREENS[screen];
    if (!list) return;
    let k = 0;
    const a = (this.a = new Audio());
    a.volume = this.vol;
    const next = () => {
      a.src = MUSIC + list[k++ % list.length] + '.mp3';
      a.play().catch(() => {
        if (this.a === a) this.name = null;
      });
    };
    a.onended = () => {
      if (this.a === a) next();
    };
    next();
  }
  setVol(v) {
    this.vol = v;
    if (this.a) this.a.volume = v;
  }
  hush(seconds = 2) {
    const a = this.a;
    this.a = this.name = null;
    if (!a) return;
    const from = a.volume,
      t0 = performance.now(),
      id = setInterval(() => {
        const k = (performance.now() - t0) / 1000 / seconds;
        a.volume = max(0, from * (1 - k));
        if (k >= 1) {
          clearInterval(id);
          a.pause();
          a.removeAttribute('src');
        }
      }, 50);
  }
}
