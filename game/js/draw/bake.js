// Writes every frame of every clip into a texture. The graphics card then poses each man, which is what lets the crowd grow.
import * as THREE from 'three';
import { FOOT, HORSE } from '../content/clips.js';
import { HAND, solveMan } from './pose.js';
import { FOOT_POSES } from './foot-poses.js';
import { HORSE_POSES, solveHorse } from './horse-poses.js';

const TEXW = 3 * HAND.bones; // 3 texels a bone
/** Moments below each other in the texture; the next ones stand beside them, for no graphics card must take more than 8192 rows. */
export const FOLD = 4096;
/** The first number in the texture's data of a bone at a moment. */
export const place = (width, moment, bone) =>
  ((moment % FOLD) * width + Math.floor(moment / FOLD) * TEXW + bone * 3) * 4;

/** set: 'foot' or 'horse'. */
export function bakeClips(set) {
  const list = set === 'foot' ? FOOT : HORSE,
    rows = list.reduce((s, c) => s + c.n, 0),
    width = TEXW * Math.ceil(rows / FOLD),
    high = Math.min(rows, FOLD),
    data = new Float32Array(width * high * 4);
  for (const c of list)
    for (let f = 0; f < c.n; f++) {
      const t = c.loop ? (f / (c.n - 1)) % 1 : f / (c.n - 1),
        B = set === 'foot' ? solveMan(FOOT_POSES[c.name](t)) : solveHorse(HORSE_POSES[c.name](t));
      B.forEach((m, b) => {
        const e = m.elements,
          o = place(width, c.at + f, b);
        for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) data[o + r * 4 + k] = e[k * 4 + r];
      });
    }
  const tex = new THREE.DataTexture(data, width, high, THREE.RGBAFormat, THREE.FloatType);
  tex.needsUpdate = true;
  return tex;
}
