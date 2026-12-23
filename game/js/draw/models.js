// Men and horses. Each vertex knows its bones and which part of the dress it is (looks.js).
import * as THREE from 'three';
// ---------- men ----------
// Modelled beforehand by sources/models (clothes as solid shapes, heads from the CC0 MakeHuman base mesh) and stored as parts at three levels of detail.
let MEN = null;
export async function loadMen(base = 'models/') {
  const r = await fetch(base + 'men.json');
  if (!r.ok) throw Error('The soldiers did not load.');
  const j = await r.json();
  MEN = { ...j, bin: Uint8Array.from(atob(j.data), c => c.charCodeAt(0)).buffer };
  MEN.data = null;
}
export const VARIANTS = () => MEN.variants.length,
  ORIGINS = foot => (foot ? MEN.origins : MEN.horseOrigins);
// Joins parts into one mesh. 'move' maps a foot soldier's bones to another skeleton: { bone: [new bone, dx, dy, dz] }.
export function assemble(names, lod) {
  // each name is a part, or [part, move]
  const L = names
    .map(n => (Array.isArray(n) ? n : [n]))
    .map(([n, move]) => [MEN.parts[n]?.[lod], move])
    .filter(q => q[0])
    .map(([[nv, ni, p, n, b, c, t], move]) => ({
      nv,
      ni,
      move,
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
  for (const { nv, ni, move, p, n, b, c, t } of L) {
    P.set(p, v * 3);
    Q.set(n, v * 4);
    B.set(b, v * 4);
    C.set(c, v * 4);
    for (let k = 0; k < ni; k++) T[i + k] = t[k] + v;
    if (move)
      for (let k = v; k < v + nv; k++) {
        const m = move[B[k * 4]];
        if (!m) continue;
        B[k * 4] = B[k * 4 + 1] = m[0];
        B[k * 4 + 2] = 0;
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
export const soldier = (type, lod, k) => assemble([...MEN.kit[type], ...MEN.variants[k]], lod);
/** A horse in harness, without a rider. */
export const draftHorse = lod =>
  assemble(
    ['hide', 'mane', 'tail', 'hoof', 'girt', 'brst', 'crup', 'brid', 'eye'].map(n => 'h_' + n),
    lod,
  );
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
