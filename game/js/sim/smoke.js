// The smoke the troops look through: a coarse grid of light blocked per metre. The drawn puffs follow the same wind.
// These are methods of Sim (sim.js), kept in their own file.
import { max, hypot, floor, ceil, exp } from '../core/maths.js';
import { F } from '../content/facts.js';

const SIDE = 160, // cells
  CELL = 6; // metres

export const smoke = {
  startSmoke() {
    this.G = SIDE;
    this.cell = CELL;
    this.smoke = new Float32Array(SIDE * SIDE);
    this.smoke2 = new Float32Array(SIDE * SIDE);
    this.smokeT = 0;
  },

  // light blocked per metre, in a layer 3.5 m deep
  addSmoke(x, z, a) {
    const G = this.G,
      i = floor(x / this.cell + G / 2),
      j = floor(z / this.cell + G / 2);
    if (i > 0 && j > 0 && i < G && j < G) this.smoke[j * G + i] += a / (this.cell * this.cell * 3.5);
  },

  driftSmoke(dt) {
    const G = this.G,
      a = this.smoke,
      b = this.smoke2,
      sx = (this.wind.x * dt) / this.cell,
      sz = (this.wind.z * dt) / this.cell,
      k = exp(-dt / F.thinning),
      D = (0.6 * dt) / (this.cell * this.cell);
    const ix = floor(-sx),
      iz = floor(-sz),
      fx = -sx - ix,
      fz = -sz - iz,
      nearest = (fx > 0.5 ? 1 : 0) + (fz > 0.5 ? G : 0);
    for (let j = 3; j < G - 4; j++)
      for (let i = 3; i < G - 4; i++) {
        const p = (j + iz) * G + i + ix;
        const v = (a[p] * (1 - fx) + a[p + 1] * fx) * (1 - fz) + (a[p + G] * (1 - fx) + a[p + G + 1] * fx) * fz;
        // it spreads around the point it came from: the nearest cell to it, or thick smoke would turn negative in still air
        const c = p + nearest,
          m = a[c];
        b[j * G + i] =
          v > 0.002 || m > 0.002 ? max(0, v + D * (a[c + 1] + a[c - 1] + a[c + G] + a[c - G] - 4 * m)) * k : 0;
      }
    this.smoke = b;
    this.smoke2 = a;
  },

  smokeAt(x, z) {
    const G = this.G,
      i = floor(x / this.cell + G / 2),
      j = floor(z / this.cell + G / 2);
    return i < 0 || j < 0 || i >= G || j >= G ? 0 : this.smoke[j * G + i];
  },

  throughSmoke(ax, az, bx, bz) {
    const d = hypot(bx - ax, bz - az),
      n = max(1, ceil(d / 5));
    let s = 0;
    for (let k = 0; k <= n; k++) s += this.smokeAt(ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n);
    return 1 - exp((-s * d) / (n + 1));
  },
};
