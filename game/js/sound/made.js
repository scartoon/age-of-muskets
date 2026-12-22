// Sounds made up by sums, with no recording behind them: they play until the recordings have loaded, or instead of any that fail.
// Also the echo of open farmland.
import { PI, exp, sin } from '../core/maths.js';

const { random } = Math;

export function madeUp(ac) {
  const buf = (len, f) => {
      const b = ac.createBuffer(1, len * ac.sampleRate, ac.sampleRate),
        d = b.getChannelData(0);
      let s = {};
      for (let i = 0; i < d.length; i++) d[i] = f(i / ac.sampleRate, s);
      return b;
    },
    no = () => random() * 2 - 1;
  const shots = [0, 1, 2, 3].map(k =>
    buf(0.9, (t, s) => {
      const n = no();
      s.l = (s.l || 0) + (n - (s.l || 0)) * (0.09 + 0.02 * k);
      s.m = (s.m || 0) + (n - (s.m || 0)) * 0.4;
      return (
        (s.m * exp(-t * (60 - k * 6)) * 1.5 +
          s.l * exp(-t * (9 + k)) * 2.1 +
          sin(2 * PI * (92 - 60 * t) * t) * exp(-t * 17) * 0.8) *
        (t < 0.0015 ? t / 0.0015 : 1)
      );
    }),
  );
  const snap = buf(0.12, t => no() * exp(-t * 90) * 0.5);
  const steel = [0, 1, 2].map(k =>
    buf(
      0.35,
      t =>
        (sin(t * 2 * PI * (2300 + k * 410)) + sin(t * 2 * PI * (3710 + k * 230)) * 0.7 + no() * 0.5 * exp(-t * 80)) *
        exp(-t * 17) *
        0.3,
    ),
  );
  const beat = buf(0.32, (t, s) => {
    s.l = (s.l || 0) + (no() - (s.l || 0)) * 0.35;
    return (sin(2 * PI * (150 - 90 * t) * t) * exp(-t * 15) + s.l * exp(-t * 20) * 0.9) * 0.8;
  });
  const hoof = buf(2, (t, s) => {
    s.l = (s.l || 0) + (no() - (s.l || 0)) * 0.05;
    const p = (t * 7.5) % 1;
    return s.l * exp(-p * 7) * 3;
  });
  const roar = buf(3, (t, s) => {
      const n = no();
      s.a = (s.a || 0) + (n - (s.a || 0)) * 0.12;
      s.b = (s.b || 0) + (s.a - (s.b || 0)) * 0.05;
      return (s.a - s.b) * 1.8 * (0.75 + 0.25 * sin((t * 2 * PI * 2) / 3) * sin((t * 2 * PI * 5) / 3));
    }),
    air = buf(4, (t, s) => {
      s.l = (s.l || 0) + (no() - (s.l || 0)) * 0.025;
      return s.l * (0.8 + 0.2 * sin((t * PI) / 2));
    });
  return { shots, snap, steel, beat, hoof, roar, air };
}

/** No hall, but hedges, woods and villages throw a sound back, ever duller. */
export function openField(ac) {
  const no = () => random() * 2 - 1,
    ir = ac.createBuffer(2, ac.sampleRate * 2.4, ac.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c),
      r = ac.sampleRate;
    let l = 0,
      m = 0;
    const back = Array.from({ length: 9 }, () => [0.12 + random() * 1.5, 0.012 + random() * 0.03]);
    for (let i = 0; i < d.length; i++) {
      const t = i / r,
        k = 0.22 * exp(-t * 1.6) + 0.02;
      l += (no() - l) * k;
      m += (l - m) * k;
      let g = exp(-t * 2.9) * (t < 0.06 ? t / 0.06 : 1) * 0.7;
      for (const [a, w] of back) if (t > a && t < a + w * 5) g += exp(-(t - a) / w) * 0.75 * exp(-a * 1.7);
      d[i] = (m * g) / Math.sqrt(k);
    }
  }
  return ir;
}
