// Simple solids joined into one mesh, each with its colour.
import * as THREE from 'three';

/** parts: [geometry with an index, colour]. */
export function merge(parts) {
  const n = parts.reduce((a, [g]) => a + g.attributes.position.count, 0),
    ni = parts.reduce((a, [g]) => a + g.index.count, 0),
    G = new THREE.BufferGeometry(),
    P = new Float32Array(n * 3),
    N = new Float32Array(n * 3),
    K = new Float32Array(n * 3),
    I = new Uint32Array(ni),
    c = new THREE.Color();
  let v = 0,
    i = 0;
  for (const [g, col] of parts) {
    c.set(col);
    P.set(g.attributes.position.array, v * 3);
    N.set(g.attributes.normal.array, v * 3);
    for (let k = v; k < v + g.attributes.position.count; k++) K.set([c.r, c.g, c.b], k * 3);
    for (let k = 0; k < g.index.count; k++) I[i + k] = g.index.array[k] + v;
    v += g.attributes.position.count;
    i += g.index.count;
  }
  G.setAttribute('position', new THREE.BufferAttribute(P, 3));
  G.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  G.setAttribute('color', new THREE.BufferAttribute(K, 3));
  G.setIndex(new THREE.BufferAttribute(I, 1));
  return G;
}
