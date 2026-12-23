// Writes every frame of every clip into a texture. The graphics card then poses each man, which is what lets the crowd grow.
import * as THREE from 'three';
import { FOOT, HORSE } from '../content/clips.js';
import { solveMan } from './pose.js';
import { FOOT_POSES } from './foot-poses.js';
import { HORSE_POSES, solveHorse } from './horse-poses.js';

export const TEXW = 66; // 3 texels a bone, up to 22 bones
/** The rows are laid in columns side by side, each this high, because many graphics cards take no texture higher than 8192. A power of two. */
export const TEXH = 4096;

/** set: 'foot' or 'horse'. */
export function bakeClips(set) {
  const list = set === 'foot' ? FOOT : HORSE,
    rows = list.reduce((s, c) => s + c.n, 0),
    wide = TEXW * Math.ceil(rows / TEXH),
    high = Math.min(rows, TEXH),
    data = new Float32Array(wide * high * 4);
  for (const c of list)
    for (let f = 0; f < c.n; f++) {
      const t = c.loop ? (f / (c.n - 1)) % 1 : f / (c.n - 1),
        B = set === 'foot' ? solveMan(FOOT_POSES[c.name](t)) : solveHorse(HORSE_POSES[c.name](t));
      B.forEach((m, b) => {
        const e = m.elements,
          row = c.at + f,
          o = ((row % TEXH) * wide + Math.floor(row / TEXH) * TEXW + b * 3) * 4;
        for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) data[o + r * 4 + k] = e[k * 4 + r];
      });
    }
  const tex = new THREE.DataTexture(data, wide, high, THREE.RGBAFormat, THREE.FloatType);
  tex.needsUpdate = true;
  return tex;
}
