// How a shouted order reaches the listener. No echo: open farmland sends nothing back that the ear can pick out from a voice.
//
// Plug-in points:
//   playShout(sound, buffer, { x, z, view, gain, rate, speed })    sound is the game's Sound object; buffer a dry mono recording
//   SHOUT                                                          every setting, in one place
// Distance, wind, crops and hills come from carry.js, as for every other sound.
import { height } from '../content/ground.js';
import { SHELF } from './carry.js';

const { abs, cos, exp, hypot, log10, max, min, random, sin, sqrt } = Math;

export const SHOUT = {
  mouth: 1.65, // metres above the ground
  near: 9, // metres within which a shout grows no louder
  ease: 0.75, // how fast it fades: 1 is the true rate. The same easing as musketry, so the two keep their proportion

  // A man shouting puts his strength in the upper voice (1-4 kHz) over the lower (200-800 Hz). Recordings that lack it are helped.
  hard: 5, // dB by which the upper voice should lead. Estimate, after the 1971 US Army drill film
  help: 9, // most that is added, dB

  bounce: 0.45, // strength of the one reflection off the ground, dulled by crops
  bounceTone: 1600, // Hz

  // Moving air makes a distant voice waver. Embleton and Daigle: no more than about 6 dB, however far.
  waver: 1 / 45, // dB for each metre
  waverMost: 4, // dB

  earGap: 0.00063, // seconds between the two ears for a sound fully to one side
  farEar: 7, // dB the far ear loses
  farEarTone: 7, // dB more that it loses of the high notes
};

// How many dB of upper voice a recording lacks. Measured once for each recording.
const lacks = new WeakMap();
export function missing(buffer) {
  if (lacks.has(buffer)) return lacks.get(buffer);
  const data = buffer.getChannelData(0);
  const step = f => 1 - exp((-2 * Math.PI * f) / buffer.sampleRate);
  const [a, b, c, d] = [200, 800, 1000, 4000].map(step);
  let [p, q, r, s, low, high] = [0, 0, 0, 0, 0, 0];
  for (const v of data) {
    p += (v - p) * a;
    q += (v - q) * b;
    r += (v - r) * c;
    s += (v - s) * d;
    low += (q - p) ** 2;
    high += (s - r) ** 2;
  }
  const lead = 10 * log10((high + 1e-9) / (low + 1e-9));
  const need = max(0, min(SHOUT.help, SHOUT.hard - lead));
  lacks.set(buffer, need);
  return need;
}

export function playShout(sound, buffer, { x, z, view, gain = 1, rate = 1, speed = 1 }) {
  const ac = sound.ac;
  const ear = view.cam.position;
  const way = sound.path(x, z, view, SHOUT.mouth);
  const start = ac.currentTime + way.delay / speed;
  const length = buffer.duration / rate;

  const node = (kind, set) => {
    const made = ac[`create${kind}`]();
    for (const [name, value] of Object.entries(set)) {
      if (name === 'type') made.type = value;
      else made[name].value = value;
    }
    return made;
  };
  const filter = (type, frequency, dB = 0, Q = 0.7) => node('BiquadFilter', { type, frequency, gain: dB, Q });
  const level = value => node('Gain', { gain: value });

  // The voice itself: thin at the bottom, hard at the top.
  const source = ac.createBufferSource();
  source.buffer = buffer;
  source.playbackRate.value = rate;
  const need = missing(buffer);
  const chest = filter('highpass', 190 + min(90, way.d * 0.6));
  const body = filter('peaking', 420, -2 - need * 0.45, 0.6);
  const edge = filter('peaking', 2300, 1.5 + need * 0.55, 0.7);

  // The way across the field.
  const air = filter('lowpass', way.cutoff, 0, -3);
  const bent = filter('highshelf', SHELF, way.shelf);
  const out = level(gain * way.gain * (SHOUT.near / (SHOUT.near + way.d)) ** SHOUT.ease);
  const gust = level(1);
  source.connect(chest).connect(body).connect(edge).connect(air).connect(bent).connect(gust).connect(out);
  const depth = min(SHOUT.waverMost, way.d * SHOUT.waver);
  const points = max(3, Math.ceil(length * 9));
  let drift = (random() - 0.5) * 1.5;
  const waver = Float32Array.from({ length: points }, () => {
    drift = drift * 0.75 + (random() - 0.5) * 1.2;
    return 10 ** ((drift * depth) / 20);
  });
  gust.gain.setValueCurveAtTime(waver, start, length);

  // One bounce off the ground, which arrives a moment later and tells the ear how high and how far the man is.
  const up = max(0.3, ear.y - height(ear.x, ear.z));
  const flat = hypot(x - ear.x, z - ear.z);
  const late = (hypot(flat, up + SHOUT.mouth) - hypot(flat, up - SHOUT.mouth)) / 343;
  if (late > 0.0002) {
    const delay = ac.createDelay(0.1);
    delay.delayTime.value = min(0.09, late);
    gust.connect(delay).connect(filter('lowpass', SHOUT.bounceTone)).connect(level(SHOUT.bounce)).connect(out);
  }

  // Two ears: the far one hears it a little later, softer and duller. Louder on one side alone sounds flat.
  const yaw = view.eye.yaw;
  const side = max(-1, min(1, -((x - ear.x) * cos(yaw) - (z - ear.z) * sin(yaw)) / max(4, way.d)));
  const both = ac.createChannelMerger(2);
  const keep = 1 / sqrt((1 + 10 ** ((-SHOUT.farEar * abs(side)) / 10)) / 2); // as loud at the side as in front
  [-1, 1].forEach((which, channel) => {
    const away = max(0, -which * side);
    const gap = ac.createDelay(0.01);
    gap.delayTime.value = SHOUT.earGap * away;
    out
      .connect(gap)
      .connect(filter('highshelf', 2000, -SHOUT.farEarTone * away))
      .connect(level(0.707 * keep * 10 ** ((-SHOUT.farEar * away) / 20)))
      .connect(both, 0, channel);
  });
  both.connect(sound.out);
  source.onended = () => both.disconnect();
  source.start(start);
  return source;
}
