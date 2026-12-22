// What a pose is, and how joints are solved so that hands really hold the weapon.
import * as THREE from 'three';
import { min, max, sqrt } from '../core/maths.js';
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const lerp = (a, b, t) => a + (b - a) * t;

// ---- a pose is a flat list of numbers so any two can be blended ----
export const REST = {
  root: [0, 0.93, 0],
  rot: [0, 0, 0],
  ch: [0, 0, 0],
  hd: [0, 0],
  fl: [0.1, 0.07, 0.03],
  fr: [-0.1, 0.07, -0.02],
  w: [0.17, 1.34, 0.02],
  d: [0, 0.84, -0.54],
  hl: -0.36,
  hr: [-0.24, 0.82, 0.06],
  rod: [0, 0.07],
  lie: 0,
  elb: 0,
};
export function flat(k) {
  const p = { ...REST, ...k },
    d = V(...p.d).normalize();
  const hand = h =>
    typeof h === 'number' ? [1, h, p.w[0] + d.x * h, p.w[1] + d.y * h, p.w[2] + d.z * h] : [0, 0.2, ...h];
  return [
    ...p.root,
    ...p.rot,
    ...p.ch,
    ...p.hd,
    ...p.fl,
    ...p.fr,
    ...p.w,
    d.x,
    d.y,
    d.z,
    ...hand(p.hl),
    ...hand(p.hr),
    ...p.rod,
    p.lie,
    p.elb,
  ];
}
export const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
export const track = keys => {
  // [[time 0..1, pose], ...]
  const K = keys.map(([t, p]) => [t, flat(p)]);
  return t => {
    let i = 0;
    while (i < K.length - 2 && t > K[i + 1][0]) i++;
    const [a, A] = K[i],
      [b, B] = K[i + 1];
    let u = min(1, max(0, (t - a) / (b - a || 1)));
    u = u * u * (3 - 2 * u);
    return mix(A, B, u);
  };
};

export const M = () => new THREE.Matrix4();
export function segment(from, to, fwd) {
  // bone whose local -Y runs from joint to joint
  const y = from.clone().sub(to).normalize(),
    z = fwd.clone().addScaledVector(y, -fwd.dot(y));
  if (z.lengthSq() < 1e-5) z.set(0, 0, 1).addScaledVector(y, -y.z);
  z.normalize();
  const x = y.clone().cross(z);
  return M().makeBasis(x, y, z).setPosition(from);
}
export function limb(a, t, l1, l2, pole) {
  // two-bone reach
  const d = t.clone().sub(a);
  let L = d.length();
  const mx = (l1 + l2) * 0.995;
  if (L > mx) {
    d.multiplyScalar(mx / L);
    L = mx;
  }
  L = max(L, 0.08);
  const n = d.clone().divideScalar(L),
    q = (l1 * l1 - l2 * l2 + L * L) / (2 * L),
    h = sqrt(max(0, l1 * l1 - q * q));
  const p = pole.clone().addScaledVector(n, -pole.dot(n)).normalize(),
    k = a.clone().addScaledVector(n, q).addScaledVector(p, h),
    e = a.clone().add(d);
  return [k, e];
}
export const E = new THREE.Euler();
export function solveMan(p) {
  let i = 0;
  const g = n => p.slice(i, (i += n)),
    root = g(3),
    rot = g(3),
    ch = g(3),
    hd = g(2),
    fl = g(3),
    fr = g(3),
    w = g(3),
    d = g(3),
    hl = g(5),
    hr = g(5),
    rod = g(2),
    lie = g(1)[0],
    elb = g(1)[0];
  const B = [],
    pel = M()
      .makeRotationFromEuler(E.set(rot[0], rot[1], rot[2], 'YXZ'))
      .setPosition(...root);
  B[0] = pel;
  const chest = pel
    .clone()
    .multiply(M().makeTranslation(0, 0.14, 0))
    .multiply(M().makeRotationFromEuler(E.set(ch[0], ch[1], ch[2], 'YXZ')));
  B[1] = chest;
  B[2] = chest
    .clone()
    .multiply(M().makeTranslation(0, 0.5, 0.01))
    .multiply(M().makeRotationFromEuler(E.set(hd[0], hd[1], 0, 'YXZ')));
  const D = V(...d).normalize(),
    W = V(...w),
    up = Math.abs(D.y) > 0.95 ? V(0, 0, 1) : V(0, 1, 0),
    X = up.clone().cross(D).normalize(),
    Y = D.clone().cross(X);
  if (Math.abs(D.y) > 0.95) {
    /* upright: lock faces forward */
  }
  B[11] = M().makeBasis(X, Y, D).setPosition(W);
  B[12] = M()
    .makeBasis(X, Y, D)
    .setPosition(
      W.clone()
        .addScaledVector(D, rod[1])
        .addScaledVector(Y, -0.021 * (1 - rod[0]) + 0.012 * rod[0]),
    );
  const hand = h => V(h[2], h[3], h[4]).lerp(W.clone().addScaledVector(D, h[1]).addScaledVector(Y, -0.02), h[0]);
  const back = V(0, 0, 1).transformDirection(chest),
    side = V(1, 0, 0).transformDirection(chest);
  for (const [s, h, a, b] of [
    [1, hl, 3, 4],
    [-1, hr, 5, 6],
  ]) {
    const S = V(0.185 * s, 0.37, 0).applyMatrix4(chest),
      pole = V(0, -1, 0)
        .addScaledVector(side, 0.45 * s)
        .addScaledVector(back, -0.35);
    pole.lerp(V(side.x * s, 0.55, side.z * s), elb);
    const [k, e] = limb(S, hand(h), 0.29, 0.27, pole);
    B[a] = segment(S, k, back);
    B[b] = segment(k, e, back);
  }
  const fw = V(0, 0, 1).transformDirection(pel);
  for (const [s, f, a, b] of [
    [1, fl, 7, 8],
    [-1, fr, 9, 10],
  ]) {
    const H = V(0.095 * s, -0.02, 0).applyMatrix4(pel),
      T = V(...f);
    if (lie) {
      const q = V(f[0], f[1] - 0.93, f[2]).applyMatrix4(pel);
      T.lerp(q, lie);
    }
    const [k, e] = limb(H, T, 0.43, 0.42, fw.clone().addScaledVector(V(1, 0, 0).transformDirection(pel), 0.12 * s));
    B[a] = segment(H, k, fw);
    B[b] = segment(k, e, fw);
  }
  return B;
}
