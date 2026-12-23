// A two-wheeled cart with powder casks and boxes of ball under a sheet, as armies hired from the country. Its shape is our guess.
import * as THREE from 'three';
import { wheel as spoked } from '../cannon/shapes.js';
import { merge } from '../draw/mesh.js';

const OAK = '#6a5638',
  DARK = '#54452f',
  CASK = '#5a432c',
  HOOP = '#2c2a28',
  SHEET = '#a39a7c';
const box = (w, h, d, x, y, z, rx = 0) => new THREE.BoxGeometry(w, h, d).rotateX(rx).translate(x, y, z);

/** The axle is at 0, 0.72, 0; the shafts point along +z to the horse. */
export function cart() {
  const q = [
    [box(1.15, 0.07, 2.3, 0, 0.92, -0.05), OAK],
    [box(1.45, 0.12, 0.12, 0, 0.72, 0), DARK],
  ];
  for (const s of [-1, 1]) {
    q.push([box(0.08, 0.09, 4.3, s * 0.46, 0.9, 1.05, 0.03), DARK], [box(0.05, 0.08, 2.3, s * 0.58, 1.42, -0.05), OAK]);
    for (let k = 0; k < 6; k++) q.push([box(0.045, 0.5, 0.06, s * 0.58, 1.17, -1.1 + k * 0.42), OAK]);
  }
  for (const [x, z] of [
    [-0.27, 0.62],
    [0.27, 0.62],
    [-0.27, 0.06],
    [0.27, 0.06],
  ]) {
    q.push([new THREE.CylinderGeometry(0.24, 0.24, 0.6, 12).translate(x, 1.26, z), CASK]);
    for (const y of [1.08, 1.44])
      q.push([new THREE.CylinderGeometry(0.248, 0.248, 0.035, 12).translate(x, y, z), HOOP]);
  }
  q.push(
    [box(0.95, 0.42, 0.75, 0, 1.17, -0.68), DARK],
    [box(1.02, 0.05, 1.05, 0, 1.42, -0.6, -0.08), SHEET],
    [box(1.02, 0.34, 0.04, 0, 1.27, -1.13, 0.1), SHEET],
  );
  return merge(q);
}
export const wheel = () => spoked({ wheel: 0.72 });
