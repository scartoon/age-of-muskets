// How a sound carries across open farmland to the listener. Pure functions, no Web Audio, so they can be tested alone.
// Each part follows a published method; the numbers marked "estimate" are ours.
const { max, min, exp, log, log2, log10, sqrt, hypot, sin, cos, PI } = Math;
export const BANDS = [63, 125, 250, 500, 1000, 2000, 4000, 8000];
export const AIR = { temp: 21, humidity: 60, pressure: 101.325 }; // a July forenoon, estimate
export const SPEED = 331.3 * sqrt(1 + AIR.temp / 273.15); // metres a second
export const HEAT = -0.3; // sun on the ground bends sound upward, m/s, estimate (about 0 under cloud, positive at night)
export const ROUGH = 0.1; // roughness length of standing crops, metres
export const SHADE = 20; // most that wind and heat can take away, dB, estimate: turbulence always scatters some back in
export const RISE = 20; // most that one hill can take away, dB (ISO 9613-2; behind a hill its loss replaces the ground's)

// Air absorption, dB per metre, ISO 9613-1. Takes the crack out of far shots and leaves the boom.
export function airLoss(f, { temp, humidity, pressure } = AIR) {
  const T = temp + 273.15,
    t = T / 293.15,
    p = pressure / 101.325;
  const h = (humidity * 10 ** (-6.8346 * (273.16 / T) ** 1.261 + 4.6151)) / p;
  const O = p * (24 + (4.04e4 * h * (0.02 + h)) / (0.391 + h)),
    N = p * t ** -0.5 * (9 + 280 * h * exp(-4.17 * (t ** (-1 / 3) - 1)));
  return (
    8.686 *
    f *
    f *
    ((1.84e-11 / p) * sqrt(t) +
      t ** -2.5 * ((0.01275 * exp(-2239.1 / T)) / (O + (f * f) / O) + (0.1068 * exp(-3352 / T)) / (N + (f * f) / N)))
  );
}
const AIR_LOSS = BANDS.map(f => airLoss(f));
// The one lowpass that comes nearest to the air's loss over d metres, looked up by distance.
const DULL = Array.from({ length: 60 }, (_, k) => {
  const d = 10 * 2 ** (k / 7);
  let best = 1e9,
    fit = 20000;
  for (let c = 200; c < 2e4; c *= 1.06) {
    let e = 0;
    BANDS.forEach((f, i) => {
      const a = min(30, AIR_LOSS[i] * d),
        g = min(30, 10 * log10(1 + (f / c) ** 4));
      if (f > 100) e += (a - g) ** 2;
    });
    if (e < best) {
      best = e;
      fit = c;
    }
  }
  return fit;
});
export const dull = d => DULL[min(DULL.length - 1, max(0, Math.round(7 * log2(max(10, d) / 10))))];

// Wind and heat bend sound. Upwind, or over hot ground, it curves up and leaves a zone of quiet; downwind it curves back down.
// strength: how fast sound speeds up with height along this path. shadow: metres to the edge of the quiet zone, Infinity if there is none.
export function bend(d, along, hs, hr) {
  const b = along / log(1 + 10 / ROUGH) + HEAT;
  if (b >= 0) return { strength: b, shadow: Infinity };
  const H = max(2, hs, hr),
    g = (-b * log(1 + H / ROUGH)) / H;
  return { strength: b, shadow: sqrt((2 * SPEED) / g) * (sqrt(hs) + sqrt(hr)) };
}
// Extra metres sound must travel to get over the highest rise in the way (0 if the way is clear).
export function detour(s, l, height, n = 10) {
  const d = hypot(l.x - s.x, l.z - s.z);
  let best = 0;
  if (d < 30) return 0;
  for (let k = 1; k < n; k++) {
    const q = k / n,
      y = height(s.x + (l.x - s.x) * q, s.z + (l.z - s.z) * q),
      over = y - (s.y + (l.y - s.y) * q);
    if (over > 0.3) best = max(best, hypot(d * q, y - s.y) + hypot(d * (1 - q), y - l.y) - hypot(d, l.y - s.y));
  }
  return best;
}
// s and l: { x, y, z }, y above sea level as height() gives it. wind: { x, z } in m/s, the way it blows. height: the ground.
// Returns d, delay (s), loss (dB per band), and what three audio nodes need: gain (without distance), cutoff (Hz, lowpass, for the air)
// and shelf (dB, a high shelf at SHELF Hz, for wind, heat and hills, which take the top off evenly).
export const SHELF = 250;
export function carry(s, l, { wind = { x: 0, z: 0 }, height = () => 0, air = true } = {}) {
  const dx = l.x - s.x,
    dz = l.z - s.z,
    flat = hypot(dx, dz),
    d = max(1, hypot(flat, l.y - s.y));
  const hs = max(0.3, s.y - height(s.x, s.z)),
    hr = max(0.3, l.y - height(l.x, l.z)),
    along = flat > 1 ? (wind.x * dx + wind.z * dz) / flat : 0;
  const { strength, shadow } = bend(d, along, hs, hr),
    deep = flat > shadow ? 1 - exp(-1.5 * (flat / shadow - 1)) : 0,
    z = detour(s, l, height);
  const soft = max(0, 4.8 - ((hs + hr) / d) * (17 + 300 / d)) * (strength > 0 ? max(0.4, 1 - strength) : 1); // crops soak up sound that skims them, ISO 9613-2
  const bent = BANDS.map(f => {
      const high = min(1, max(0.25, log2(f / 63) / 3)),
        hill = z ? min(RISE, 10 * log10(3 + (20 * z * f) / SPEED)) : 0; // low notes creep round both better
      return max(soft, min(25, SHADE * deep * high + hill));
    }),
    loss = bent.map((v, i) => v + (air ? AIR_LOSS[i] * d : 0));
  return {
    d,
    delay: d / SPEED,
    loss,
    gain: 10 ** (-bent[1] / 20),
    shelf: bent[1] - (bent[4] + bent[5]) / 2,
    cutoff: air ? dull(d) : 20000,
    shadow,
    along,
    detour: z,
  };
}

// What the ear can still pick out. Every loud sound calls hear(dB at the listener); quiet things ask for room().
export class Ear {
  constructor() {
    this.e = 0;
    this.t = 0;
  }
  hear(dB, now) {
    this.fade(now);
    this.e += 10 ** (dB / 10);
  }
  fade(now) {
    this.e *= exp(-max(0, now - this.t) / 1.2);
    this.t = now;
  } // seconds for the din to clear, estimate
  din(now) {
    this.fade(now);
    return max(35, 10 * log10(this.e + 1));
  } // 35 dB: open fields on a quiet day
  room(dB, now) {
    return 1 / (1 + 10 ** ((this.din(now) - dB - 6) / 10));
  } // 1: clearly heard, 0: drowned
}
// How far a loud shout (88 dB at a metre) can be understood, metres. Finlay, Journal of Search and Rescue 7(2), 2024.
export const shoutReach = din => 5619 * exp(-0.0978 * din);
