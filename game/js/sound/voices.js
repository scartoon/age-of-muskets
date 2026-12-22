// Officers: their words of command on the field, and their answers to the player.
import { WORDS } from '../content/words.js';
import { cos, exp, hypot, max, min, sin } from '../core/maths.js';
import { playShout } from './shout.js';

const { random } = Math;
// Two units never share quite the same pitch. Only ever lowered: raised, the voices stop sounding like men.
const pitch = u => (((u.id ?? 5) * 37) % 100) / 100;

export class Voices {
  constructor(sound) {
    this.sound = sound;
    this.clips = {};
    this.asked = 0;
    this.now = null; // the answer being spoken
  }

  async clip(file) {
    return (this.clips[file] ??= await fetch(file)
      .then(r => {
        if (!r.ok) throw Error(`${file} ${r.status}`);
        return r.arrayBuffer();
      })
      .then(a => this.sound.ac.decodeAudioData(a)));
  }

  /** A word's 'audio' (js/content/words.js) is one path, a list of takes, or { calm: [...], tense: [...], desperate: [...] }. */
  take(w, stress) {
    let a = w.audio;
    if (a && typeof a === 'object' && !Array.isArray(a))
      a =
        (stress > 0.6 ? (a.desperate ?? a.tense) : stress > 0.3 ? a.tense : a.calm) ?? a.calm ?? a.tense ?? a.desperate;
    if (!Array.isArray(a)) return a;
    let k = (random() * a.length) | 0;
    if (a.length > 1 && a[k] === this.lastTake) k = (k + 1) % a.length;
    return (this.lastTake = a[k]);
  }

  /** An order shouted to the men, heard from where the unit stands. */
  async shout(u, cmd, view, stress = 0) {
    const w = WORDS[u.language][cmd];
    if (!this.sound.on || !w?.audio) return;
    try {
      const clip = await this.clip(this.take(w, stress));
      playShout(this.sound, clip, {
        x: u.x,
        z: u.z,
        view,
        gain: 2.8,
        rate: 0.8 + pitch(u) * 0.14 + (random() - 0.5) * 0.03,
      });
    } catch {
      /* the caption still shows */
    }
  }

  /** An answer to the player, not a sound of the field: it comes at once and stays clear, only a little softer far off. */
  async answer(u, file, view) {
    const { ac, on, out } = this.sound;
    if (!on) return;
    const mine = ++this.asked;
    try {
      const b = await this.clip(file);
      if (mine !== this.asked) return; // a later answer has taken over
      this.now?.gain.gain.setTargetAtTime(0, ac.currentTime, 0.03);
      this.now?.src.stop(ac.currentTime + 0.15);
      const c = view.cam.position,
        dx = u.x - c.x,
        dz = u.z - c.z,
        d = hypot(dx, dz),
        yaw = view.eye.yaw,
        src = ac.createBufferSource(),
        gain = ac.createGain(),
        p = ac.createStereoPanner();
      src.buffer = b;
      src.playbackRate.value = 0.8 + pitch(u) * 0.1 + random() * 0.02;
      gain.gain.value = 0.6 + 0.6 * exp(-d / 60);
      p.pan.value = max(-0.6, min(0.6, -(dx * cos(yaw) - dz * sin(yaw)) / (d + 20)));
      src.connect(gain).connect(p).connect(out);
      src.start();
      const now = (this.now = { src, gain });
      src.onended = () => {
        if (this.now === now) this.now = null;
      };
    } catch {
      /* the words still show */
    }
  }
}
