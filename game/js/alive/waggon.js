// A four-wheeled baggage waggon under a linen cover on hoops. Between 150 and 200 were taken from the Allies at Fleurus (Saint-Hilaire, p. 134;
// Relation, pp. 192-193); what they looked like nobody says, so the shape is our guess after the country waggons of the time.
import * as THREE from 'three';
import { wheel } from '../cannon/shapes.js';
import { merge } from '../draw/mesh.js';

const OAK = '#6a5638',
  DARK = '#4e412c',
  LINEN = '#b9b093',
  SHADE = '#5d553f';
const box = (w, h, d, x, y, z, rx = 0, rz = 0) =>
  new THREE.BoxGeometry(w, h, d).rotateX(rx).rotateZ(rz).translate(x, y, z);

/** Half its breadth and half its length, for whoever has to go round it. */
export const SIZE = [0.95, 2.05];

/** Stands on 0, 0, 0; the pole points along +z and rests on the ground. */
export function waggon() {
  const q = [
    [box(1.1, 0.08, 3.4, 0, 0.98, 0), OAK],
    [box(0.12, 0.12, 2.6, 0, 0.8, 0), DARK],
    [box(0.1, 0.1, 2.7, 0, 0.42, 3, 0.25), DARK],
  ];
  for (const s of [-1, 1]) {
    q.push([box(0.05, 0.12, 3.5, s * 0.66, 1.5, 0), OAK], [box(0.05, 0.1, 3.45, s * 0.6, 1.24, 0), OAK]);
    for (let k = 0; k < 8; k++) q.push([box(0.05, 0.6, 0.06, s * 0.61, 1.24, -1.6 + k * 0.457, 0, -s * 0.18), DARK]);
  }
  for (const [z, r] of [
    [1.15, 0.46],
    [-1.15, 0.62],
  ]) {
    q.push([box(1.5, 0.12, 0.12, 0, r, z), DARK], [box(0.8, 0.94 - r, 0.14, 0, (0.94 + r) / 2, z), DARK]);
    for (const s of [-1, 1]) q.push(...part(wheel({ wheel: r }), s * 0.8, r, z));
  }
  // the cover: hoops with linen drawn over them, sagging a little between two hoops
  const R = 0.72,
    rows = 13,
    around = 12,
    P = [],
    I = [];
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= around; i++) {
      const a = (i / around) * Math.PI,
        sag = 0.045 * (j % 3 ? 1 : 0),
        r = R - sag;
      P.push(Math.cos(a) * r, 1.42 + Math.sin(a) * r * 1.12, -1.85 + (j / rows) * 3.7);
      if (i < around && j < rows) {
        const o = j * (around + 1) + i;
        I.push(o, o + around + 1, o + 1, o + 1, o + around + 1, o + around + 2);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setIndex(I);
  g.computeVertexNormals();
  q.push([g, LINEN]);
  for (const s of [-1, 1])
    q.push([
      new THREE.CircleGeometry(R - 0.03, 14, 0, Math.PI)
        .scale(1, 1.1, 1)
        .rotateY(s < 0 ? Math.PI : 0)
        .translate(0, 1.42, s * 1.72),
      SHADE,
    ]); // it is drawn together at the ends
  return merge(q);
}

/** The pieces of a mesh with colours, one for each colour, moved to their place. */
function part(g, x, y, z) {
  const by = new Map(),
    k = g.attributes.color.array,
    idx = g.index.array;
  for (let i = 0; i < idx.length; i += 3) {
    const v = idx[i] * 3,
      key = `${k[v]},${k[v + 1]},${k[v + 2]}`;
    if (!by.has(key)) by.set(key, []);
    by.get(key).push(idx[i], idx[i + 1], idx[i + 2]);
  }
  return [...by].map(([key, list]) => {
    const h = g.clone().translate(x, y, z);
    h.setIndex(list);
    return [h, new THREE.Color(...key.split(',').map(Number))];
  });
}
