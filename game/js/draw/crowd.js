// Every man, horse and courier, drawn from what the simulation says: which clip a man plays and how far through it he is.
import * as THREE from 'three';
import { C, FOOT, HORSE, FPS } from '../content/clips.js';
import { drawnHeight as height } from '../content/ground.js';
import { PI, cos, floor, hypot, max, min, sin, sqrt } from '../core/maths.js';
import { ST } from '../sim/states.js';
import { bakeClips } from './bake.js';
import { crowdMaterial } from './crowd-shader.js';
import { LOOKROW, palette } from './looks.js';
import { horseman, soldier, VARIANTS } from './models.js';

// The levels of detail, nearest first; 'lod' in quality.js says from what distance each is used. To add a flat far-off soldier,
// add an entry here, a number to CAPS, and a distance there. An entry makes the mesh for a figure ('figure' in js/arms/) and a variant.
const LEVELS = [0, 1, 2, 3].map(l => (figure, k) => (figure === 'horse' ? horseman(l, k) : soldier(figure, l, k)));
const CAPS = [400, 1500, 6000, 1e9]; // most men drawn at each level
const FIGURES = ['musket', 'pike', 'horse'];
const RIDERS = 40; // generals, aides and couriers, beyond the units of horse
const SALUTE = C.hSalute;
const CLIPS = { foot: FOOT, horse: HORSE };

/** One kind of man at one level of detail: a mesh drawn many times over. */
class Layer {
  constructor(geo, clips, dress, foot, cap, near) {
    const g = (this.g = new THREE.InstancedBufferGeometry());
    for (const k of ['position', 'normal', 'aBone', 'aCol']) g.setAttribute(k, geo.attributes[k]);
    g.setIndex(geo.index);
    this.a = ['iPos', 'iAnim', 'iTint'].map(k => {
      const b = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(k, b);
      return b;
    });
    this.mesh = new THREE.Mesh(
      g,
      crowdMaterial(
        near ? new THREE.MeshStandardMaterial({ metalness: 0 }) : new THREE.MeshLambertMaterial(),
        clips,
        dress,
        foot,
        false,
        near,
      ),
    );
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.customDepthMaterial = crowdMaterial(
      new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }),
      clips,
      dress,
      foot,
      true,
    );
    this.n = 0;
    this.cap = cap;
  }
  put(x, y, z, h, fa, fb, bl, fl, row, seed, dirt) {
    if (this.n >= this.cap) return;
    const o = this.n++ * 4,
      [p, a, t] = [this.a[0].array, this.a[1].array, this.a[2].array];
    p[o] = x;
    p[o + 1] = y;
    p[o + 2] = z;
    p[o + 3] = h;
    a[o] = fa;
    a[o + 1] = fb;
    a[o + 2] = bl;
    a[o + 3] = fl;
    t[o] = row;
    t[o + 1] = seed;
    t[o + 2] = dirt;
  }
  done() {
    this.g.instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    for (const b of this.a) {
      b.clearUpdateRanges();
      b.addUpdateRange(0, this.n * 4);
      b.needsUpdate = true;
    }
  }
}

export class Crowd {
  constructor(view) {
    this.view = view;
    this.dress = palette();
    this.clips = { foot: bakeClips('foot'), horse: bakeClips('horse') };
    this.layers = [];
    this.shown = 0;
  }

  begin(sim) {
    for (const c of this.layers) {
      this.view.scene.remove(c.mesh);
      c.g.dispose();
    }
    this.layers = [];
    const count = figure =>
      sim.units.reduce((s, u) => s + (u.T.figure === figure ? u.n0 : 0), 0) + (figure === 'horse' ? RIDERS : 0);
    this.geo ??= Object.fromEntries(
      FIGURES.map(t => [t, LEVELS.map(make => Array.from({ length: VARIANTS() }, (_, k) => make(t, k)))]),
    );
    this.kind = {}; // figure, level, variant
    for (const t of FIGURES) {
      const foot = t !== 'horse',
        clips = this.clips[foot ? 'foot' : 'horse'];
      this.kind[t] = this.geo[t].map((variants, l) =>
        variants.map(g => {
          const c = new Layer(g, clips, this.dress, foot, min(CAPS[l], count(t)), l === 0);
          this.view.scene.add(c.mesh);
          this.layers.push(c);
          return c;
        }),
      );
    }
    // where each man was a tick ago, and the clip he is leaving, to glide and blend from
    const n = sim.N;
    this.ox = Float32Array.from(sim.x);
    this.oz = Float32Array.from(sim.z);
    this.pc = new Uint8Array(n);
    this.pt = new Float32Array(n);
    this.bl = new Float32Array(n);
    this.lc = Uint8Array.from(sim.clip);
    this.lt = new Float32Array(n);
  }

  /** Call before each tick of the simulation. */
  remember(sim) {
    this.ox.set(sim.x);
    this.oz.set(sim.z);
  }

  frame(sim, dt) {
    const { view } = this,
      { cam } = view;
    const c = cam.position,
      d = cam.getWorldDirection(new THREE.Vector3()),
      fov = cos(min(1.5, Math.atan(Math.tan((cam.fov * PI) / 360) * hypot(1, cam.aspect)) + 0.06)),
      lod = view.q.lod.map(d => d * d * view.scale ** 2);
    for (const k of this.layers) k.n = 0;
    let shown = 0;
    const put = (type, x, z, h, list, clip, t, pcl, pt, bl, fl, row, seed, dirt) => {
      const y = height(x, z),
        dx = x - c.x,
        dy = y + 1 - c.y,
        dz = z - c.z,
        q = dx * dx + dy * dy + dz * dz;
      if (q > 400 && dx * d.x + dy * d.y + dz * d.z < fov * sqrt(q) - 5) return;
      shown++;
      const K = this.kind[type],
        w = floor(seed * 977) % K[0].length;
      let l = 0;
      while (l < K.length - 1 && (q > (lod[l] ?? 1e9) || K[l][w].n >= K[l][w].cap)) l++;
      const k = K[l][w];
      const L = list[clip],
        P = list[pcl];
      k.put(x, y, z, h, L.at + min(t * FPS, L.n - 1.01), P.at + min(pt * FPS, P.n - 1.01), bl, fl, row, seed, dirt);
    };
    for (const u of sim.units) {
      const list = CLIPS[u.T.clips],
        row = LOOKROW[u.look],
        foot = u.T.clips === 'foot';
      for (let i = u.from, e = u.from + u.n0; i < e; i++) {
        if (sim.st[i] === ST.GONE) continue;
        if (this.lc[i] !== sim.clip[i]) {
          this.pc[i] = this.lc[i];
          this.pt[i] = this.lt[i];
          this.bl[i] = 1;
          this.lc[i] = sim.clip[i];
        }
        this.lt[i] = sim.ct[i];
        if (this.bl[i] > 0) this.bl[i] = max(0, this.bl[i] - dt * 4.5);
        const k = view.alpha;
        put(
          u.T.figure,
          this.ox[i] + (sim.x[i] - this.ox[i]) * k,
          this.oz[i] + (sim.z[i] - this.oz[i]) * k,
          sim.h[i],
          list,
          sim.clip[i],
          sim.ct[i],
          this.pc[i],
          this.pt[i],
          this.bl[i],
          foot ? sim.bayOn[i] | (sim.noArm[i] << 1) : 0,
          row,
          sim.seed[i],
          min(1, sim.fired[i] / 9),
        );
      }
    }
    const rider = (x, z, h, v, t, side, seed) => {
      const n = v > 4.6 ? 3 : v > 2 ? 2 : v > 0.3 ? 1 : 0,
        L = HORSE[n],
        tt = (t * (n ? v / [1, 1.8, 3.8, 6.8][n] : 1)) % L.dur;
      put('horse', x, z, h, HORSE, n, tt, n, 0, 0, 0, LOOKROW[side ? 'staffA' : 'staffF'], seed, 0);
    };
    for (const g of sim.generals) {
      const s = sin(g.h),
        k = cos(g.h),
        at = (l, b, sd) =>
          rider(g.x - k * l - s * b, g.z + s * l - k * b, g.h + (sd - 0.5) * 0.3, g.v, sim.t + sd * 9, g.side, sd);
      at(0, 0, 0.95);
      at(-3, 2.5, 0.3);
      at(3, 2.8, 0.62);
      for (let i = 0; i < g.spare; i++) at((i - 2.5) * 2.3, 7.5, 0.1 + i * 0.13);
    }
    for (const q of sim.couriers)
      if (q.dead)
        put(
          'horse',
          q.x,
          q.z,
          q.h,
          HORSE,
          7,
          min(1.6, q.dt),
          7,
          0,
          0,
          0,
          LOOKROW[q.side ? 'staffA' : 'staffF'],
          q.seed,
          0,
        );
      else if (q.out && q.wait > 0)
        put(
          'horse',
          q.x,
          q.z,
          q.h,
          HORSE,
          SALUTE,
          min(q.wait, 2.5),
          0,
          0,
          0,
          0,
          LOOKROW[q.side ? 'staffA' : 'staffF'],
          q.seed,
          0,
        );
      else rider(q.x, q.z, q.h, q.v, q.ct, q.side, q.seed);
    for (const k of this.layers) k.done();
    this.shown = shown;
  }
}
