// What a battle does to the ground. Corn is trodden flat by the first who pass; under many feet, hooves and wheels the earth itself is
// broken up and sinks, by an amount that depends on the soil. Nothing here is read by the battle.
//
// OURS: every number below. It is dry summer ground (G.wet, 0 to 1, makes it softer), so even the worst places sink by less than a hand's
// breadth. Solid shot makes furrows (balls.js), never craters: hollow shells were not fired by field guns in 1690.
import * as THREE from 'three';
import { ceil, cos, exp, floor, max, min, sin } from '../core/maths.js';

export const WEAR = {
  cell: 5.6, // metres
  // metres the earth can sink, by the chart's kinds of ground: wheat, rye, fallow, spring corn, meadow, orchard, wood, road, water, marsh
  deep: [0.055, 0.055, 0.08, 0.06, 0.035, 0.035, 0.04, 0.025, 0, 0.09],
  wet: 1.5, // so much more after days of rain
  half: 150, // men who must pass over each metre of front before the ground is worn by two thirds of what it can be
  horse: 6, // one horse and rider wear it like so many men
  gun: 9, // a battery, for each metre of its front, with its teams
  fast: 2, // at the charge
  // men's worth of passing, for each man and second, by those who stay where they are
  stand: { steady: 0.003, firing: 0.006, melee: 0.15, broken: 0.02, reforming: 0.03 },
  every: 8, // seconds of battle between two reckonings of that
  ball: 18, // what one cannonball breaks loose round its furrow
  rows: 160, // rows of the picture sent to the graphics card in one frame
};

export class Wear {
  constructor(G) {
    this.G = G;
    const w = (this.w = floor(G.W / WEAR.cell)),
      h = (this.h = floor(G.H / WEAR.cell));
    this.much = new Float32Array(w * h); // 0 untouched, towards 1: all it can be
    // red: corn trodden flat; green: earth broken up; blue: how far it has sunk, in millimetres
    this.data = new Uint8Array(w * h * 4);
    const t = (this.tex = new THREE.DataTexture(this.data, w, h, THREE.RGBAFormat));
    t.magFilter = t.minFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    this.from = new Int32Array(h); // of each row, what the graphics card has not seen yet
    this.to = new Int32Array(h);
    this.clear();
  }

  clear() {
    this.paths = new Map(); // unit: where it was last
    this.stood = 0;
    this.any = false; // has anything been worn yet?
    this.much.fill(0);
    this.data.fill(0);
    this.from.fill(this.w);
    this.to.fill(-1);
    this.tex.clearUpdateRanges(); // the whole picture is sent
    this.tex.needsUpdate = true;
    this.age = (this.age ?? 0) + 1; // for the map, which keeps its own marks
  }

  /** Metres by which the ground has sunk at x, z. */
  depth(x, z) {
    if (!this.any) return 0;
    const { w, h, data, G } = this,
      u = (x / G.W + 0.5) * w - 0.5,
      v = (z / G.H + 0.5) * h - 0.5,
      i = floor(u),
      j = floor(v);
    if (i < 0 || j < 0 || i >= w - 1 || j >= h - 1) return 0;
    const a = u - i,
      b = v - j,
      o = (j * w + i) * 4 + 2,
      p = o + w * 4;
    return ((data[o] * (1 - a) + data[o + 4] * a) * (1 - b) + (data[p] * (1 - a) + data[p + 4] * a) * b) * 0.001;
  }

  /** dose: men's worth of passing over each metre. */
  mark(x, z, dose, flat = true) {
    const { w, h, G, data, much } = this,
      i = floor((x / G.W + 0.5) * w),
      j = floor((z / G.H + 0.5) * h);
    if (i < 0 || j < 0 || i >= w || j >= h) return;
    const k = j * w + i,
      o = k * 4;
    if (flat) data[o] = 255;
    if (dose > 0) {
      const g = (much[k] += (1 - much[k]) * (1 - exp(-dose / WEAR.half)));
      data[o + 1] = g * 255;
      data[o + 2] = g * 1000 * (WEAR.deep[G.classAt(x, z)] ?? 0) * (1 + WEAR.wet * min(1, max(0, G.wet ?? 0)));
      data[o + 3] = 255;
      this.any = true;
    }
    if (i < this.from[j]) this.from[j] = i;
    if (i > this.to[j]) this.to[j] = i;
  }

  /** A cannonball has struck here. */
  dig(x, z) {
    this.mark(x, z, WEAR.ball, false);
  }

  /** Wherever units have gone since the last time, and what those do who stay where they are. t: the battle's clock. */
  trample(units, t = 0) {
    if (units !== this.units) {
      if (this.units) this.clear();
      this.units = units;
      this.stood = t;
    }
    const still = t - this.stood >= WEAR.every ? min(120, t - this.stood) : 0;
    if (still) this.stood = t;
    for (const u of units) {
      if (u.state === 'gone') continue;
      const was = this.paths.get(u) ?? { x: u.x, z: u.z, new: true },
        dx = u.x - was.x,
        dz = u.z - was.z,
        d = Math.hypot(dx, dz),
        moved = d >= 3 || was.new,
        load = (u.type === 'gun' ? WEAR.gun : (u.men / u.w) * (u.type === 'horse' ? WEAR.horse : 1)) || 0;
      if (moved) {
        this.paths.set(u, { x: u.x, z: u.z });
        const jumped = d > 3000, // moved to a new place before the battle
          steps = jumped ? 1 : max(1, ceil(d / 4)),
          dose = jumped || was.new ? 0 : load * (d / steps) * (u.state === 'charging' ? WEAR.fast : 1);
        for (let i = 1; i <= steps; i++) {
          const f = jumped ? 0 : 1 - i / steps;
          this.under(u, u.x - dx * f, u.z - dz * f, dose);
        }
      }
      if (still) this.under(u, u.x, u.z, load * still * (WEAR.stand[u.state] ?? 0), true);
    }
  }

  /** All the ground under a unit with its middle at x, z. dose: men's worth, spread over its depth; or, whole, on all of it. */
  under(u, x, z, dose, whole = false) {
    const deep = (3 * (u.full ?? u.w)) / u.w, // it stands deeper when it has drawn in its front
      [back, front] = u.type === 'gun' ? [-18, 6] : [-deep, deep], // gunners go to and fro as far as their powder
      files = max(1, ceil(u.w / 4)),
      rows = floor((front - back) / 3) + 1,
      s = sin(u.h),
      c = cos(u.h),
      each = ((dose / (whole ? 1 : rows * 3)) * 3 * (u.w / (files + 1))) / WEAR.cell ** 2; // several of these points fall into one square
    for (let b = back; b <= front; b += 3)
      for (let k = 0; k <= files; k++) {
        const l = (k / files - 0.5) * u.w;
        this.mark(x - c * l + s * b, z + s * l + c * b, each);
      }
  }

  /** Sends what has changed to the graphics card, a part of it in every frame. */
  send() {
    const { w, h, from, to, tex } = this;
    let sent = 0;
    if (tex.updateRanges.length) return; // not taken yet
    for (let n = 0, j = this.row ?? 0; n < h && sent < WEAR.rows; n++, j = (j + 1) % h) {
      this.row = j;
      if (to[j] < from[j]) continue;
      tex.addUpdateRange((j * w + from[j]) * 4, (to[j] - from[j] + 1) * 4);
      from[j] = w;
      to[j] = -1;
      sent++;
    }
    if (sent) tex.needsUpdate = true;
  }
}
