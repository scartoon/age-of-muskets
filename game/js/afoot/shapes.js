// The bridle by which a horse is tied to the one on its left. It hangs from the bit, in the measures of the horse's head (bone 2 of its skeleton).
import * as THREE from 'three';
import { S } from '../draw/looks.js';

const BIT = [0.065, -0.33, 0.17],
  REACH = 0.9; // metres to the bit of the next horse, tied as close as CAMP.close in afoot.js
export const bridle = () => {
  const [x, y, z] = BIT,
    hangs = new THREE.CatmullRomCurve3(
      [
        [x, y, z],
        [x + REACH * 0.25, y - 0.13, z - 0.02],
        [x + REACH * 0.5, y - 0.18, z - 0.03],
        [x + REACH * 0.75, y - 0.13, z - 0.02],
        [x + REACH, y, z],
      ].map(p => new THREE.Vector3(...p)),
    );
  return [[new THREE.TubeGeometry(hangs, 10, 0.011, 4), S.leather, 2]];
};
