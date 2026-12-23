// The shapes of the pieces, their stores and the gunners' tools, built from simple solids.
import * as THREE from 'three';
import { STORES } from './duties.js';

const { PI, hypot, atan2 } = Math;
const OAK = '#54452f',
  IRON = '#2c2a28',
  BRONZE = '#8a7038',
  DARK = '#17130f';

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
const box = (w, h, d, x, y, z, rx = 0, ry = 0) =>
    new THREE.BoxGeometry(w, h, d).rotateX(rx).rotateY(ry).translate(x, y, z),
  rodX = (r, l, x, y, z, n = 8) => new THREE.CylinderGeometry(r, r, l, n).rotateZ(PI / 2).translate(x, y, z);
// Barrel: mouldings and the swell of the muzzle, turned about its axis. Origin at the trunnions.
export function barrel(p) {
  const L = p.barrel,
    r = p.calibre / 2,
    b = -L * 0.38,
    m = L * 0.62,
    T = r * 2.75,
    V = [
      [0, b - r * 4.4],
      [r * 0.8, b - r * 4.1],
      [r * 1.05, b - r * 3.4],
      [r * 0.7, b - r * 2.6],
      [r * 0.8, b - r * 1.9],
      [T * 1.12, b - r * 0.9],
      [T * 1.14, b],
      [T, b + 0.02],
      [T * 0.98, b + L * 0.3],
      [T * 1.06, b + L * 0.31],
      [T * 1.06, b + L * 0.325],
      [T * 0.86, b + L * 0.34],
      [T * 0.8, b + L * 0.55],
      [T * 0.87, b + L * 0.555],
      [T * 0.87, b + L * 0.57],
      [T * 0.74, b + L * 0.58],
      [T * 0.6, m - r * 3.4],
      [T * 0.7, m - r * 3.2],
      [T * 0.62, m - r * 2.8],
      [T * 0.86, m - r * 0.5],
      [T * 0.8, m],
      [r, m],
    ];
  const lathe = new THREE.LatheGeometry(
      V.map(([x, y]) => new THREE.Vector2(x, y)),
      18,
    ).rotateX(PI / 2),
    hole = new THREE.CircleGeometry(r * 1.02, 14).translate(0, 0, m + 0.002);
  const dolphin = z => new THREE.TorusGeometry(r * 1.1, r * 0.3, 5, 8, PI).rotateY(PI / 2).translate(0, T * 0.84, z);
  return merge([
    [lathe, BRONZE],
    [hole, DARK],
    [rodX(r * 1.1, T * 3.1, 0, 0, 0, 10), BRONZE],
    [dolphin(L * 0.04).translate(r * 1.1, 0, 0), BRONZE],
    [dolphin(L * 0.04).translate(-r * 1.1, 0, 0), BRONZE],
    [new THREE.CylinderGeometry(r * 0.16, r * 0.16, 0.012, 6).translate(0, T * 1.02, b + r * 1.4), DARK],
  ]);
}
// Carriage: two heavy planks on edge, joined by cross-pieces, stepping down from the axle to the ground.
export function carriage(p) {
  const w = p.calibre * 1.75,
    t = p.calibre * 0.95,
    y = p.bore,
    ax = p.wheel,
    parts = [],
    tail = -p.trail,
    long = hypot(tail + 0.15, ax - 0.12),
    a = -atan2(ax - 0.12 - 0.1, -tail - 0.15);
  for (const s of [-1, 1]) {
    parts.push(
      [box(t, p.calibre * 2.7, p.barrel * 0.62, s * w, y - p.calibre * 1.35, -p.barrel * 0.06), OAK],
      [box(t, p.calibre * 2.2, long, s * w * 1.02, (ax + 0.12) / 2 + 0.02, (tail - 0.15) / 2, a), OAK],
    );
    for (const z of [0.18, -0.32])
      parts.push([box(t * 1.12, p.calibre * 2.8, 0.05, s * w, y - p.calibre * 1.35, z * p.barrel), IRON]);
    parts.push([box(t * 1.15, 0.035, 0.24, s * w, y + 0.015, 0), IRON]);
    for (const f of [0.3, 0.62, 0.94])
      parts.push([box(t * 1.14, p.calibre * 2.26, 0.05, s * w * 1.02, ax + (0.12 - ax) * f, tail * f, a), IRON]);
    parts.push([rodX(0.045, 0.16, s * 0.82, ax, 0), IRON]);
  }
  for (const f of [0.12, 0.5, 0.95])
    parts.push([box(w * 2, 0.12, 0.16, 0, ax + (0.12 - ax) * f + 0.02, tail * f, a), OAK]);
  parts.push(
    [box(1.5, 0.15, 0.16, 0, ax, 0), OAK],
    [box(w * 1.7, 0.07, 0.3, 0, y - p.calibre * 2.3, -p.barrel * 0.32), OAK],
    [box(p.calibre * 0.9, 0.09, 0.24, 0, y - p.calibre * 1.75, -p.barrel * 0.33, -0.12), OAK],
  ); // axle, stool bed and quoin
  return merge(parts);
}
export function wheel(p) {
  const R = p.wheel,
    parts = [
      [rodX(0.1, 0.3, 0, 0, 0, 10), OAK],
      [rodX(0.108, 0.05, 0.1, 0, 0, 10), IRON],
      [rodX(0.108, 0.05, -0.1, 0, 0, 10), IRON],
    ],
    n = 12;
  for (let k = 0; k < n; k++)
    parts.push([
      new THREE.BoxGeometry(0.045, R - 0.14, 0.06).translate(0, R / 2 + 0.02, 0).rotateX((k / n) * 2 * PI),
      OAK,
    ]);
  const ring = (a, b, w, c) =>
    parts.push([
      new THREE.LatheGeometry(
        [
          [a, -w],
          [b, -w],
          [b, w],
          [a, w],
          [a, -w],
        ].map(([x, y]) => new THREE.Vector2(x, y)),
        36,
      )
        .toNonIndexed()
        .rotateZ(PI / 2),
      c,
    ]); // rim, then the iron tyre
  ring(R - 0.11, R - 0.012, 0.038, OAK);
  ring(R - 0.012, R, 0.041, IRON);
  for (const q of parts.slice(-2)) {
    q[0].computeVertexNormals();
    q[0].setIndex([...Array(q[0].attributes.position.count).keys()]);
  }
  return merge(parts);
}
// What lies about each gun: powder chest, straw for wads, balls and a bucket. Places: STORES in duties.js, right and ahead.
export function stores(p) {
  const q = [
      [box(0.95, 0.5, 0.55, 1.5, 0.27, -4.4, 0, 0.2), OAK],
      [box(1, 0.05, 0.6, 1.5, 0.54, -4.4, 0, 0.2), '#5a432c'],
      [box(0.05, 0.52, 0.58, 1.2, 0.27, -4.35, 0, 0.2), IRON],
      [box(0.05, 0.52, 0.58, 1.8, 0.27, -4.47, 0, 0.2), IRON],
      [new THREE.CylinderGeometry(0.17, 0.13, 0.28, 10).translate(-1.75, 0.15, 1.2), '#5a432c'],
      [new THREE.CylinderGeometry(0.155, 0.155, 0.01, 10).translate(-1.75, 0.27, 1.2), '#39444a'],
    ],
    r = p.r;
  const [right, ahead] = STORES.pile,
    [sr, sf] = STORES.straw;
  for (const [x, z, s] of [
    [0, 0, 1],
    [0.3, 0.12, 0.7],
    [-0.28, -0.1, 0.75],
  ])
    q.push([
      new THREE.IcosahedronGeometry(0.42 * s, 1).scale(1, 0.55, 1).translate(x - sr, 0.12 * s, sf + z),
      '#a08a4c',
    ]);
  for (let l = 0; l < 3; l++)
    for (let i = 0; i < 5 - l; i++)
      for (let j = 0; j < 4 - l; j++)
        q.push([
          new THREE.IcosahedronGeometry(r, 1),
          IRON,
          [-right - 0.2 + i * r * 2 + l * r, r + l * r * 1.5, ahead + 0.15 - j * r * 2 - l * r],
        ]);
  for (const e of q) {
    if (e[2]) e[0].translate(...e[2]);
    if (!e[0].index) e[0].setIndex([...Array(e[0].attributes.position.count).keys()]);
  }
  return merge(q);
}
// Powder and shot further back, out of the way of sparks: casks under a sheet of canvas and a heap of balls.
export function reserve(p) {
  const cask = (x, z) => [new THREE.CylinderGeometry(0.24, 0.24, 0.62, 12).translate(x, 0.31, z), '#5a432c'],
    q = [
      cask(-0.5, 0),
      cask(0.05, 0.1),
      cask(-0.2, -0.5),
      [box(1.3, 0.05, 0.9, -0.2, 0.65, -0.3, 0.08, 0.1), '#8d8468'],
    ];
  for (let i = 0; i < 6; i++)
    for (let j = 0; j < 4; j++)
      for (let l = 0; l < 2; l++)
        q.push([
          new THREE.IcosahedronGeometry(p.r, 0).translate(
            0.7 + (i + l / 2) * p.r * 2,
            p.r + l * p.r * 1.6,
            (j + l / 2) * p.r * 2,
          ),
          IRON,
        ]);
  for (const [g] of q) if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
  return merge(q);
}
// Tools hang on the weapon bone of the man who holds them, so his hands really move them.
export const TOOLS = {
  rammer: p => [
    [0.022, -1, p, 9],
    [0.044, p - 0.24, p, 9],
  ],
  sponge: p => [
    [0.022, -1, p, 9],
    [0.05, p - 0.34, p, 12],
  ],
  ladle: p => [
    [0.022, -1, p, 9],
    [0.042, p - 0.36, p, 11],
  ],
  linstock: () => [
    [0.016, -0.75, 0.72, 9],
    [0.028, 0.66, 0.74, 10],
    [0.02, 0.28, 0.5, 12],
  ],
  spike: () => [[0.034, -0.75, 0.85, 9]],
  ball: p => [[p, -p, p, 10, 1]],
  sack: () => [
    [0.1, -0.17, 0.12, 12],
    [0.05, 0.12, 0.2, 12],
  ],
  wad: () => [[0.07, -0.07, 0.07, 12, 1]],
  cask: () => [[0.17, -0.24, 0.24, 9]],
  horn: () => [
    [0.032, -0.1, 0.06, 9],
    [0.012, 0.06, 0.14, 17],
  ],
};
export function tool(list) {
  const parts = list.map(([r, a, b, slot, round]) => {
      let g = round
        ? new THREE.IcosahedronGeometry(r, 2)
        : new THREE.CylinderGeometry(r, r, b - a, 7).rotateX(PI / 2).translate(0, 0, (a + b) / 2);
      if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
      return [g, slot];
    }),
    n = parts.reduce((a, [g]) => a + g.attributes.position.count, 0),
    G = merge(parts.map(([g]) => [g, '#fff'])),
    B = new Uint8Array(n * 4),
    K = new Uint8Array(n * 4).fill(180);
  let v = 0;
  for (const [g, slot] of parts)
    for (let k = 0; k < g.attributes.position.count; k++, v++) {
      B.set([11, 11, 0, slot], v * 4);
      K[v * 4 + 3] = 255;
    }
  G.deleteAttribute('color');
  G.setAttribute('aBone', new THREE.BufferAttribute(B, 4));
  G.setAttribute('aCol', new THREE.BufferAttribute(K, 4, true));
  return G;
}
