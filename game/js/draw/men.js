// Any number of men and horses, each doing his own movement. Knows nothing of battles: tell it every frame who stands where and
// what he is doing. The game's crowd (crowd.js) and the closer view of the command map (js/field/) both draw with it.
import * as THREE from 'three';
import { CLIPS, FPS } from '../content/clips.js';
import { PI, abs, cos, floor, hypot, max, min, sin, sqrt } from '../core/maths.js';
import { bakeClips, place } from './bake.js';
import { crowdMaterial } from './crowd-shader.js';
import { palette } from './looks.js';
import { draftHorse, horseman, looseHorse, soldier, VARIANTS } from './models.js';

// The levels of detail, nearest first; 'lod' in quality.js says from what distance each is used. To add a flat far-off soldier,
// add an entry here, a number to CAPS, and a distance there. An entry makes the mesh for a figure ('figure' in js/arms/) and a variant.
const LEVELS = [0, 1, 2, 3].map(
  l => (figure, k) =>
    figure === 'draft'
      ? draftHorse(l)
      : figure === 'loose'
        ? looseHorse(l)
        : figure === 'horse'
          ? horseman(l, k)
          : soldier(figure, l, k),
);
const CAPS = [400, 1500, 6000, 1e9], // most men drawn at each level
  PEOPLE = 1500; // and most officers and musicians of each variant
const FIGURES = ['musket', 'pike', 'person', 'horse', 'draft', 'loose'], // person: no musket. A draft horse has no rider, a loose one has lost him
  ridden = f => f === 'horse' || f === 'draft' || f === 'loose';

const LEAN = new THREE.Matrix4(),
  TURN = new THREE.Matrix4(),
  BOW = new THREE.Matrix4();

/** The same as about() in crowd-shader.js: a turn and a bow round a point y above the ground and z ahead, and a step down. */
const about = (y, z, yaw, bend, drop) => {
  const [c, s, k, n] = [cos(yaw), sin(yaw), cos(bend), sin(bend)],
    B = [-s * n * y - s * k * z, y - k * y + n * z - drop, z - c * n * y - c * k * z];
  return BOW.set(c, s * n, s * k, B[0], 0, k, -n, B[1], -s, c * n, c * k, B[2], 0, 0, 0, 1);
};

/** One kind of man at one level of detail: a mesh drawn many times over. */
class Layer {
  constructor(geo, clips, dress, foot, cap, near) {
    const g = (this.g = new THREE.InstancedBufferGeometry());
    for (const k of ['position', 'normal', 'aBone', 'aCol']) g.setAttribute(k, geo.attributes[k]);
    g.setIndex(geo.index);
    this.a = ['iPos', 'iAnim', 'iTint', 'iMind'].map(k => {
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
  put(x, y, z, h, fa, fb, bl, fl, row, seed, dirt, size, mind) {
    if (this.n >= this.cap) return;
    const o = this.n++ * 4,
      p = this.a[0].array,
      a = this.a[1].array,
      t = this.a[2].array,
      m = this.a[3].array;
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
    t[o + 3] = size;
    m[o] = mind[0];
    m[o + 1] = mind[1];
    m[o + 2] = mind[2];
    m[o + 3] = mind[3];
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

export class Men {
  /** height(x, z): the ground. loadMen() must have finished. */
  constructor(scene, height) {
    this.scene = scene;
    this.height = height;
    this.dress = palette();
    this.clips = { foot: bakeClips('foot'), horse: bakeClips('horse') };
    this.layers = [];
    this.shown = 0;
    this.mind = [0, 0, 0, 0];
    this.lit = null; // { x, z, seed } of one man to be drawn with light round his edges
  }

  /**
   * How the men that follow bear themselves, on top of whatever movement they are in, until this is called again: where he looks (radians to
   * his left), how low he stoops (0 to 1), how far his body turns with it (a horse: its neck), and how far his head is bent down.
   */
  bear(look = 0, stoop = 0, turn = 0, down = 0) {
    const { mind } = this;
    mind[0] = look;
    mind[1] = stoop;
    mind[2] = turn;
    mind[3] = down;
  }

  /** Makes room. count(figure): the most men of a figure that can be in view at once. */
  begin(count) {
    for (const c of this.layers) {
      this.scene.remove(c.mesh);
      c.g.dispose();
    }
    this.layers = [];
    this.geo ??= Object.fromEntries(
      FIGURES.map(t => [
        t,
        LEVELS.map(make =>
          Array.from({ length: t === 'draft' || t === 'loose' ? 1 : VARIANTS() }, (_, k) => make(t, k)),
        ),
      ]),
    );
    this.kind = {}; // figure, level, variant
    for (const t of FIGURES) {
      const foot = !ridden(t),
        clips = this.clips[foot ? 'foot' : 'horse'];
      this.kind[t] = this.geo[t].map((variants, l) =>
        variants.map(g => {
          const c = new Layer(
            g,
            clips,
            this.dress,
            foot,
            min(t === 'person' ? PEOPLE : 1e9, CAPS[l], max(1, count(t))),
            l === 0,
          );
          this.scene.add(c.mesh);
          this.layers.push(c);
          return c;
        }),
      );
    }
  }

  /** A tool that a man on foot, or a rider, holds: geometry with aBone and aCol, as in js/cannon/shapes.js. most: how many can be seen at once. */
  tool(geometry, most, set = 'foot') {
    const c = new Layer(geometry, this.clips[set], this.dress, set === 'foot', most, false);
    this.scene.add(c.mesh);
    this.layers.push(c);
    return c;
  }

  /**
   * Before the men of each picture. lod: distances at which the next level of detail is used, metres.
   * swell(d): how many times larger than life a man is drawn d metres from the eye, 1 or more. The larger they are, the fewer.
   */
  start(cam, lod, swell = null) {
    this.swell = swell;
    this.c = (this.eye ??= new THREE.Vector3()).setFromMatrixPosition(cam.matrixWorld);
    this.d = cam.getWorldDirection((this.dir ??= new THREE.Vector3()));
    this.fov = cos(min(1.5, Math.atan(Math.tan((cam.fov * PI) / 360) * hypot(1, cam.aspect)) + 0.06));
    this.lod = lod.map(d => d * d);
    for (const k of this.layers) k.n = 0;
    this.shown = 0;
  }

  /**
   * One man or horse. clip: which movement (C in content/clips.js), t: seconds into it. pclip, pt: the one he is leaving, and blend,
   * how much of that is left (1 to 0). flags: 1 bayonet in the muzzle, 2 has lost his weapon, 4 no charges on his bandolier (a 'person': no sword at his side), 8 a rider without a sword in his hand, 16 a grenadier's cap instead of a hat. row: his dress (LOOKROW).
   * seed: 0 to 1, his own build and shades. dirt: powder and mud, 0 to 1. side: 0 or 1, for the plain blue or red that men
   * larger than life wear. Returns the square of his distance from the eye, or nothing if he isn't in the picture.
   */
  put(figure, x, z, h, clip, t, pclip, pt, blend, flags, row, seed, dirt, side = 0) {
    const { c, d, lod } = this,
      y = this.height(x, z),
      dx = x - c.x,
      dy = y + 1 - c.y,
      dz = z - c.z,
      q = dx * dx + dy * dy + dz * dz;
    if (q > 400 && dx * d.x + dy * d.y + dz * d.z < this.fov * sqrt(q) - 5) return;
    const size = this.swell ? min(7, this.swell(sqrt(q))) : 1;
    if (size > 1 && (seed * 613) % 1 > 1 / size) return;
    this.shown++;
    const K = this.kind[figure],
      w = floor(seed * 977) % K[0].length;
    let l = 0;
    while (l < K.length - 1 && (q > (lod[l] ?? 1e9) || K[l][w].n >= K[l][w].cap)) l++;
    const { lit } = this,
      mark = lit && lit.seed === seed && abs(lit.x - x) < 2 && abs(lit.z - z) < 2 ? 16 : 0;
    this.pose(K[l][w], figure, x, y, z, h, clip, t, pclip, pt, blend, flags, row, seed, dirt, size + side * 8 + mark);
    return q;
  }

  /** Adds one man, or his tool, to a layer. Give a tool the same numbers as the man who holds it. */
  pose(layer, figure, x, y, z, h, clip, t, pclip, pt, blend, flags, row, seed, dirt, size) {
    const list = CLIPS[ridden(figure) ? 'horse' : 'foot'],
      L = list[clip],
      P = list[pclip];
    layer.put(
      x,
      y,
      z,
      h,
      L.at + min(t * FPS, L.n - 1.01),
      P.at + min(pt * FPS, P.n - 1.01),
      blend,
      flags,
      row,
      seed,
      dirt,
      size,
      this.mind,
    );
  }

  /** Where a bone of his is on the field: the same sums as in crowd-shader.js, for a thing that is drawn by itself. */
  bone(figure, b, x, z, h, clip, t, pclip, pt, blend, seed, to) {
    const set = ridden(figure) ? 'horse' : 'foot',
      { data, width } = this.clips[set].image,
      e = to.elements,
      own = k => ((seed * k) % 1) - 0.5,
      row = (c, s) => {
        const L = CLIPS[set][c];
        return L.at + min(s * FPS, L.n - 1.01);
      };
    e.fill(0);
    for (const [f, share] of [
      [row(clip, t), 1 - blend],
      [row(pclip, pt), blend],
    ])
      for (const [i, w] of [
        [floor(f), share * (1 - (f % 1))],
        [floor(f) + 1, share * (f % 1)],
      ])
        if (w > 0)
          for (let r = 0; r < 3; r++)
            for (let k = 0; k < 4; k++) e[k * 4 + r] += w * data[place(width, i, b) + r * 4 + k];
    e[15] = 1;
    const [, stoop, turn] = this.mind;
    if (set === 'foot' && (stoop > 0.01 || abs(turn) > 0.01))
      to.premultiply(about(0.97, 0, turn, stoop * 0.62, stoop * 0.12));
    else if (set === 'horse' && b > 11 && stoop > 0.01) to.premultiply(about(1.62, -0.02, 0, stoop * 0.7, 0));
    const s = 1 + (seed - 0.5) * 0.12,
      a = h + own(97.1) * 0.16;
    LEAN.set(s, s * own(61.7) * 0.045, 0, 0, 0, s, 0, 0, 0, s * own(83.3) * 0.05, s, 0, 0, 0, 0, 1);
    return to.premultiply(LEAN).premultiply(TURN.makeRotationY(a).setPosition(x, this.height(x, z), z));
  }

  done() {
    for (const k of this.layers) k.done();
  }
}
