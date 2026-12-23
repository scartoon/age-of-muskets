// Men and horses. Each vertex knows its bones and which part of the dress it is (looks.js).
import * as THREE from 'three';
import { F } from '../content/facts.js';
import { bareHeads } from './bare.js';
import { S } from './looks.js';
import { HAND } from './pose.js';
// ---------- men ----------
// Modelled beforehand by sources/models (clothes as solid shapes, heads from the CC0 MakeHuman base mesh) and stored as parts at three levels of detail.
let MEN = null;
export async function loadMen(base = 'models/') {
  const r = await fetch(base + 'men.json');
  if (!r.ok) throw Error('The soldiers did not load.');
  const j = await r.json();
  MEN = { ...j, bin: Uint8Array.from(atob(j.data), c => c.charCodeAt(0)).buffer };
  MEN.data = null;
  bareHeads(MEN, S);
}
export const VARIANTS = () => MEN.variants.length,
  // a rider's head and arms are the foot soldier's: see RIDE
  ORIGINS = foot => (foot ? MEN.origins : MEN.horseOrigins.map((o, b) => (b > 12 && b < 18 ? MEN.origins[b - 11] : o)));
const CHARGES = new Set(['bott', 'cord']),
  SWORD = new Set(['scab', 'hilt']); // the bandolier's charges, which men with powder flasks don't have: crowd-shader.js
const SKIRTS = new Set(['coat', 'waist', 'fl1', 'fl-1']);
/** The skirts of the coat hang on the thighs as well as the hips, or a man's leg would come through them at each step. */
function skirts(p, bone, n) {
  for (let k = 0; k < n; k++) {
    const [x, y, z] = [p[k * 3], p[k * 3 + 1], p[k * 3 + 2]],
      b = k * 4;
    if (bone[b] !== 0 || y > 0.02) continue; // measured from the hips
    const low = Math.min(1, (0.02 - y) / 0.14),
      side = Math.min(1, Math.abs(x) / 0.09), // in the middle, front and back, they hang free
      share = low * (0.25 + 0.6 * side) * (z < -0.05 ? 0.6 : 1);
    bone[b + 1] = x > 0 ? 7 : 9;
    bone[b + 2] = Math.round(255 * share);
  }
}
// The hand is modelled as a closed fist on the forearm (sources/models/soldier.py). Here it gets a wrist, and fingers that open.
// Each line: from, to, thickness, seen from the elbow of the left arm.
const PALM = [[[0, -0.17, 0], [0, -0.225, 0], 0.027], [[0.001, -0.225, 0], [0.003, -0.278, 0], 0.024]], // prettier-ignore
  THUMB = [[[0.006, -0.228, 0.03], [0.022, -0.262, 0.05], 0.0125], [[0.022, -0.262, 0.05], [0.04, -0.288, 0.04], 0.0105]], // prettier-ignore
  FINGERS = [0.031, 0.0105, -0.01, -0.0305].flatMap(z => [
    [[-0.004, -0.292, z], [0.006, -0.317, z], 0.0105],
    [[0.006, -0.317, z], [0.036, -0.318, z], 0.01],
    [[0.036, -0.318, z], [0.044, -0.29, z], 0.009],
  ]);
const off = (lines, q) =>
  Math.min(
    ...lines.map(([a, b, r]) => {
      const d = b.map((v, i) => v - a[i]),
        p = q.map((v, i) => v - a[i]),
        dot = (u, w) => u[0] * w[0] + u[1] * w[1] + u[2] * w[2],
        t = Math.min(1, Math.max(0, dot(p, d) / dot(d, d)));
      return Math.hypot(...p.map((v, i) => v - d[i] * t)) - r;
    }),
  );
/** side: 1 left, -1 right. */
function hands(p, bone, n, side) {
  const i = side > 0 ? 0 : 1,
    from = MEN.origins[side > 0 ? 4 : 6],
    fist = HAND.fist[i],
    to = HAND.bind[fist];
  for (let k = 0; k < n; k++) {
    const q = [-side * p[k * 3], p[k * 3 + 1], p[k * 3 + 2]],
      nearer = Math.min(off(PALM, q), off(THUMB, q)) - off(FINGERS, q);
    for (let j = 0; j < 3; j++) p[k * 3 + j] += from[j] - to[j];
    bone.set([fist, HAND.fingers[i], Math.round(255 * Math.min(1, Math.max(0, 0.5 + nearer / 0.006)))], k * 4);
  }
}
/** The top of the breeches, always under the coat, is drawn in, so that it stays there. */
function slim(p, n) {
  for (let k = 0; k < n; k++) {
    const u = Math.min(1, Math.max(0, (p[k * 3 + 1] - 0.2) / 0.2)); // measured from the knee
    p[k * 3] *= 1 - 0.15 * u;
    p[k * 3 + 2] *= 1 - 0.32 * u;
  }
}
// Joins parts into one mesh. 'move' maps a foot soldier's bones to another skeleton: { bone: [new bone, dx, dy, dz] }.
export function assemble(names, lod, some = CHARGES) {
  // each name is a part, or [part, move]
  const L = names
    .map(n => (Array.isArray(n) ? n : [n]))
    .map(([n, move]) => [MEN.parts[n]?.[lod], move, n])
    .filter(q => q[0])
    .map(([[nv, ni, p, n, b, c, t], move, name]) => ({
      nv,
      ni,
      move,
      name,
      off: some.has(name) ? 200 : 0,
      p: new Float32Array(MEN.bin, p, nv * 3),
      n: new Int8Array(MEN.bin, n, nv * 4),
      b: new Uint8Array(MEN.bin, b, nv * 4),
      c: new Uint8Array(MEN.bin, c, nv * 4),
      t: new Uint16Array(MEN.bin, t, ni),
    }));
  const N = L.reduce((a, q) => a + q.nv, 0),
    I = L.reduce((a, q) => a + q.ni, 0),
    P = new Float32Array(N * 3),
    Q = new Int8Array(N * 4),
    B = new Uint8Array(N * 4),
    C = new Uint8Array(N * 4),
    T = N > 65535 ? new Uint32Array(I) : new Uint16Array(I);
  let v = 0,
    i = 0;
  for (const { nv, ni, move, name, off, p, n, b, c, t } of L) {
    P.set(p, v * 3);
    Q.set(n, v * 4);
    B.set(b, v * 4);
    C.set(c, v * 4);
    if (name === 'brl' || name === 'brr') slim(P.subarray(v * 3), nv);
    if (!move && (name === 'hal' || name === 'har'))
      hands(P.subarray(v * 3), B.subarray(v * 4), nv, name === 'hal' ? 1 : -1);
    if (SKIRTS.has(name)) skirts(p, B.subarray(v * 4), nv);
    if (off) for (let k = v; k < v + nv; k++) B[k * 4 + 3] += off;
    for (let k = 0; k < ni; k++) T[i + k] = t[k] + v;
    if (move)
      for (let k = v; k < v + nv; k++) {
        const m = move[B[k * 4]];
        if (!m) continue;
        const other = move[B[k * 4 + 1]]; // his sleeve hangs on the upper arm as well as the lower
        B[k * 4] = m[0];
        B[k * 4 + 1] = other ? other[0] : m[0];
        if (!other) B[k * 4 + 2] = 0;
        P[k * 3] += m[1];
        P[k * 3 + 1] += m[2];
        P[k * 3 + 2] += m[3];
      }
    v += nv;
    i += ni;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(Q, 4, true));
  g.setAttribute('aBone', new THREE.BufferAttribute(B, 4));
  g.setAttribute('aCol', new THREE.BufferAttribute(C, 4, true));
  g.setIndex(new THREE.BufferAttribute(T, 1));
  return g;
}
const RANKER = new Set(['pack', 'pstrap', 'shaft', 'phead']); // what officers and musicians don't carry
/** The pike is modelled 4.2 m long; F.pikeLength says how long it was. Its heel stays where it is. */
function long(g) {
  const { position: p, aBone: b } = g.attributes,
    k = F.pikeLength / 4.18;
  for (let i = 0; i < p.count; i++) if (b.getX(i) === 11) p.setZ(i, (p.getZ(i) + 1.3) * k - 1.3);
  return g;
}
/** type: 'musket', 'pike', or 'person': a man with a sword and nothing else. */
export const soldier = (type, lod, k) =>
  type === 'pike'
    ? long(assemble([...MEN.kit.pike.filter(n => n !== 'pstrap' && n !== 'pack'), ...MEN.variants[k]], lod))
    : MEN.kit[type]
      ? assemble([...MEN.kit[type].filter(n => n !== 'lock'), ...MEN.variants[k]], lod) // its lock: kit.js
      : assemble([...MEN.kit.pike.filter(n => !RANKER.has(n)), ...MEN.variants[k]], lod, SWORD);
const HARNESS = ['hide', 'mane', 'tail', 'hoof', 'girt', 'brst', 'crup', 'brid', 'eye'].map(n => 'h_' + n);
/** A horse in harness, without a rider. */
export const draftHorse = lod => assemble(HARNESS, lod);
/** A cavalry horse with an empty saddle. */
export const looseHorse = lod => assemble([...HARNESS, 'h_hous', 'h_edge', 'h_sadl', 'h_hols'], lod);
// A rider wears the same head, sleeves and hands, hung on the horse's skeleton.
const RIDE = {
  1: [12, 0, 0.12, 0],
  2: [13, 0, 0, 0],
  3: [14, 0, 0, 0],
  4: [15, 0, 0, 0],
  5: [16, 0, 0, 0],
  6: [17, 0, 0, 0],
};
export const horseman = (lod, k) =>
  assemble([...MEN.horse, ...[...MEN.rider, ...MEN.variants[k]].map(n => [n, RIDE])], lod);
