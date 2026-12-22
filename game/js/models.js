// Men and horses. Each vertex knows its bones and which part of the dress it is.
import * as THREE from 'three';
export const S = { coat: 0, facing: 1, breeches: 2, stocking: 3, skin: 4, hair: 5, hat: 6, lace: 7, leather: 8, wood: 9, steel: 10, shoe: 11, linen: 12, horse: 13, mane: 14, bayonet: 15, cloth: 16, brass: 17, mouth: 18, pack: 19, eye: 20 };
// ---------- men ----------
// Modelled beforehand by tools/build (clothes as solid shapes, heads from the CC0 MakeHuman base mesh) and stored as parts at three levels of detail.
let MEN = null;
export async function loadMen(base = 'models/') {
  const r = await fetch(base + 'men.json'); if (!r.ok) throw Error('The soldiers did not load.'); const j = await r.json();
  MEN = { ...j, bin: Uint8Array.from(atob(j.data), c => c.charCodeAt(0)).buffer }; MEN.data = null;
}
export const VARIANTS = () => MEN.variants.length, ORIGINS = foot => foot ? MEN.origins : MEN.horseOrigins;
// Joins parts into one mesh. 'move' maps a foot soldier's bones to another skeleton: { bone: [new bone, dx, dy, dz] }.
export function assemble(names, lod) {                   // each name is a part, or [part, move]
  const L = names.map(n => Array.isArray(n) ? n : [n]).map(([n, move]) => [MEN.parts[n]?.[lod], move]).filter(q => q[0]).map(([[nv, ni, p, n, b, c, t], move]) => ({ nv, ni, move, p: new Float32Array(MEN.bin, p, nv * 3), n: new Int8Array(MEN.bin, n, nv * 4), b: new Uint8Array(MEN.bin, b, nv * 4), c: new Uint8Array(MEN.bin, c, nv * 4), t: new Uint16Array(MEN.bin, t, ni) }));
  const N = L.reduce((a, q) => a + q.nv, 0), I = L.reduce((a, q) => a + q.ni, 0), P = new Float32Array(N * 3), Q = new Int8Array(N * 4), B = new Uint8Array(N * 4), C = new Uint8Array(N * 4), T = N > 65535 ? new Uint32Array(I) : new Uint16Array(I); let v = 0, i = 0;
  for (const { nv, ni, move, p, n, b, c, t } of L) {
    P.set(p, v * 3); Q.set(n, v * 4); B.set(b, v * 4); C.set(c, v * 4); for (let k = 0; k < ni; k++) T[i + k] = t[k] + v;
    if (move) for (let k = v; k < v + nv; k++) { const m = move[B[k * 4]]; if (!m) continue; B[k * 4] = B[k * 4 + 1] = m[0]; B[k * 4 + 2] = 0; P[k * 3] += m[1]; P[k * 3 + 1] += m[2]; P[k * 3 + 2] += m[3]; }
    v += nv; i += ni;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Q, 4, true)); g.setAttribute('aBone', new THREE.BufferAttribute(B, 4)); g.setAttribute('aCol', new THREE.BufferAttribute(C, 4, true)); g.setIndex(new THREE.BufferAttribute(T, 1)); return g;
}
export const soldier = (type, lod, k) => assemble([...MEN.kit[type], ...MEN.variants[k]], lod);
// A rider wears the same head, sleeves and hands, hung on the horse's skeleton.
const RIDE = { 1: [12, 0, .12, 0], 2: [13, 0, 0, 0], 3: [14, 0, 0, 0], 4: [15, 0, 0, 0], 5: [16, 0, 0, 0], 6: [17, 0, 0, 0] };
export const horseman = (lod, k) => assemble([...MEN.horse, ...[...MEN.rider, ...MEN.variants[k]].map(n => [n, RIDE])], lod);
// Dress. Coat cloth and facings are the least certain part of the whole prototype: see the notes in the game.
const base = { breeches: '#8d8574', stocking: '#a99f8c', skin: '#d6a585', hair: '#4a3626', hat: '#1d1a18', lace: '#d9d2bd', leather: '#977447', wood: '#5a3a22', steel: '#80858a', shoe: '#231c17', linen: '#e3ddcd', horse: '#4b3020', mane: '#17110d', bayonet: '#a4a9ad', cloth: '#2f4a86', brass: '#b8924a', mouth: '#5b3326', pack: '#977447', eye: '#ffffff' };
export const LOOKS = {
  navarre: { coat: '#b9b3a4', facing: '#8f2b22', breeches: '#a49d8d' }, navarreG: { coat: '#b9b3a4', facing: '#8f2b22', hat: '#5a3a28', lace: '#8f2b22' },
  etranger: { coat: '#3a4868', facing: '#8f2b22', cloth: '#3a4868', leather: '#c2a878' },
  dutch: { coat: '#43598a', facing: '#b98a4c', stocking: '#a98f68' }, german: { coat: '#8a2f26', facing: '#d3c9ae', breeches: '#8a2f26' }, dhorse: { coat: '#6b5a45', facing: '#a34a2a', cloth: '#a34a2a' },
  staffF: { coat: '#28427f', facing: '#a32b22', lace: '#d8b65a', cloth: '#a32b22', hat: '#1d1a18' }, staffA: { coat: '#8e2f25', facing: '#2d4a78', lace: '#d8b65a', cloth: '#2d4a78' },
};
export const LOOKROW = Object.fromEntries(Object.keys(LOOKS).map((k, i) => [k, i]));
export function palette() {
  const names = Object.keys(LOOKS), W = 24, d = new Uint8Array(W * names.length * 4), c = new THREE.Color();
  names.forEach((n, r) => { const o = { coat: '#999', facing: '#555', ...base, ...LOOKS[n] }; for (const [k, s] of Object.entries(S)) { c.set(o[k]); const [x, y, z] = [c.r, c.g, c.b].map(v => Math.round(Math.sqrt(v) * 255)); d.set([x, y, z, 255], (r * W + s) * 4); } });
  const t = new THREE.DataTexture(d, W, names.length, THREE.RGBAFormat); t.needsUpdate = true; return t;
}
