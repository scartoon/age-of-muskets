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
  w: [0.2, 1.54, 0], // on the shoulder, the hand four fingers from the end of the butt (Giffart, fig. 18)
  d: [0.05, 0.56, -0.83],
  hl: -0.33,
  hr: [-0.24, 0.82, 0.06],
  rod: [0, 0.07],
  lie: 0,
  elb: 0,
  free: 0, // the ramrod: 0 along the musket (rod), 1 in his hand alone, its end at 'at', pointing along 'to'
  at: [0, 1, 0.3],
  to: [0, 1, 0],
  tip: [0, -1, 0.3], // which way the thing in his right hand points
  // his hat: 0 on his head, 1 off it; then its middle, from the palm of his right hand (hatHand 1) or from the ground he stands on (0),
  // and how it is tilted: forward, to the left, sideways
  hatOff: 0,
  hatHand: 0,
  hatAt: [0, 1.77, 0.02],
  hatTurn: [0, 0, 0],
  cord: [0, 0], // the free end of his match: in the right hand, in the cock. What is left of 1: between the fingers of the left
};
/** Where the match sits in the cock, from the lock: left, up, along the barrel. */
export const COCK = [-0.03, 0.082, 0.05];
const MATCH = 1.15, // metres of match he carries in the hand: the loop reaches his knee (Giffart, figs 26 to 52)
  HIP = [-0.2, 1.0, 0.03], // where the cords of the powder flasks come from, on a man standing upright
  BREAST = [-0.03, 1.27, 0.17]; // and where a charge hangs from the bandolier
/** Bones that carry what he has in his hands. Their places before any movement, for the shader. */
export const HAND = {
  right: 13,
  left: 14,
  hip: 15,
  end: 16,
  loop: [17, 18, 19],
  breast: 20,
  hat: 21, // js/draw/crowd-shader.js hangs the hat on it, and not on the head
  bind: { 15: HIP, 20: BREAST },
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
    p.free,
    ...p.at,
    ...V(...p.to).normalize(),
    ...V(...p.tip).normalize(),
    ...p.cord,
    p.hatOff,
    p.hatHand,
    ...p.hatAt,
    ...p.hatTurn,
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
    elb = g(1)[0],
    free = g(1)[0],
    at = g(3),
    to = g(3),
    tip = g(3),
    cord = g(2),
    [hatOff, hatHand] = g(2),
    hatAt = g(3),
    hatTurn = g(3);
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
  const along = V(...to)
      .lerp(D, 1 - free)
      .normalize(),
    end = V(...at).lerp(
      W.clone()
        .addScaledVector(D, rod[1])
        .addScaledVector(Y, -0.021 * (1 - rod[0]) + 0.012 * rod[0]),
      1 - free,
    );
  B[12] = free ? frame(along, end) : M().makeBasis(X, Y, D).setPosition(end);
  const hand = h => V(h[2], h[3], h[4]).lerp(W.clone().addScaledVector(D, h[1]).addScaledVector(Y, -0.02), h[0]);
  const palm = [],
    back = V(0, 0, 1).transformDirection(chest),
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
    palm.push(e);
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
  // what he holds, and his match hanging in a loop from the left hand to wherever its other end is
  const [L, R] = palm,
    T = V(...tip).normalize(),
    cock = W.clone().addScaledVector(X, COCK[0]).addScaledVector(Y, COCK[1]).addScaledVector(D, COCK[2]),
    other = L.clone()
      .add(V(-0.05, 0, 0.03))
      .multiplyScalar(1 - cord[0] - cord[1])
      .addScaledVector(R, cord[0])
      .addScaledVector(cock, cord[1]),
    deep = 0.5 * sqrt(max(0.01, MATCH * MATCH - other.distanceToSquared(L)));
  B[HAND.right] = B[HAND.hip] = B[HAND.breast] = frame(T, R);
  B[HAND.left] = frame(V(0, 0, 1), L);
  B[HAND.end] = frame(V(0, 0, 1), other);
  B[HAND.hat] = hatOff > 0.001 ? hat(B[2], R, hatOff, hatHand, hatAt, hatTurn) : B[2];
  // wide apart it hangs in a curve, close together in a narrow loop with a round bottom
  const wide = min(1, other.distanceTo(L) / MATCH),
    spread = 0.03 + 0.22 * wide;
  HAND.loop.forEach((b, i) => {
    const t = 0.5 + (i - 1) * spread,
      q = L.clone().lerp(other, t);
    q.y = max(0.03, q.y - deep * (1 - (2 * t - 1) ** 2 - (i === 1 ? 0 : 0.03)));
    q.x -= (i - 1) * 0.03 * (1 - wide);
    B[b] = frame(V(0, 0, 1), q);
  });
  return B;
}
const CROWN = V(0, 0.2, 0.01), // the middle of the hat, from the joint of the head
  Q = [0, 1].map(() => new THREE.Quaternion()),
  P = V(0, 0, 0),
  ONE = V(1, 1, 1);
/** Where the hat is: between his head and the place given for it. */
function hat(head, palm, off, hand, at, turn) {
  head.decompose(P, Q[0], V(0, 0, 0));
  Q[1].setFromEuler(E.set(...turn, 'YXZ'));
  const p = CROWN.clone()
    .applyMatrix4(head)
    .lerp(V(...at).addScaledVector(palm, hand), off);
  return M()
    .compose(p, off > 0.999 ? Q[1] : Q[0].slerp(Q[1], off), ONE)
    .multiply(M().makeTranslation(-CROWN.x, -CROWN.y, -CROWN.z));
}
/** A thing that points along d with its origin at p. */
function frame(d, p) {
  const up = Math.abs(d.y) > 0.9 ? V(0, 0, 1) : V(0, 1, 0),
    x = up.cross(d).normalize();
  return M().makeBasis(x, d.clone().cross(x), d).setPosition(p);
}
