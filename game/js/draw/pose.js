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
  cord: [0, 0], // the free end of his match: in the right hand, in the serpentine. What is left of 1: between the fingers of the left
  // Hands. A hand closed round a thing turns until the thing lies through the fist. gl, gr: 1 the thumb towards the thing's front end, -1
  // towards its back end, 0 the hand hangs from the arm as it is. Left out: see flat(). ol, or: how far the fingers are open, 0 to 1.
  gl: null,
  gr: null,
  ol: null,
  or: null,
  pin: 0, // 1: he holds it between thumb and finger, and 'hr' is that place
  lock: [1, 0, 0.5, 0], // serpentine (0 on the pan, 1 back), pan cover (1 open); of a flintlock the cock (0 down, 1 full), the steel (1 open)
};
/** The moving parts of the two locks, in the musket's own axes: left, up, along the barrel. Each turns about its pivot. Shapes: kit.js. */
export const LOCK = {
  // It stands ahead of the pan and falls back on it, towards the firer: Giffart, figs 36, 37 and 40. How far it moves is ours.
  serpentine: { at: [-0.031, 0.002, 0.082], turn: k => k },
  jaws: [-0.031, 0.046, 0.052], // where the coal is when it lies on the pan
  cover: { at: [-0.031, 0.021, 0.042], turn: k => -1.5 * k }, // slides aside about an upright pin
  cock: { at: [-0.031, 0, -0.028], turn: k => 0.62 - 1.05 * k },
  steel: { at: [-0.03, 0.022, 0.047], turn: k => 1.15 * k },
};
const MATCH = 1.15, // metres of match he carries in the hand: the loop reaches his knee (Giffart, figs 26 to 52)
  HIP = [-0.2, 1.0, 0.03], // where the cords of the powder flasks come from, on a man standing upright
  BREAST = [-0.03, 1.27, 0.17]; // and where a charge hangs from the bandolier
/** Bones that carry what he has in his hands. Their places before any movement, for the shader. */
export const HAND = {
  right: 13,
  left: 14,
  hip: 15,
  end: 16,
  loop: [27, 17, 18, 19, 28],
  breast: 20,
  fist: [21, 22], // left, right: the hand from the wrist, and its four fingers
  fingers: [23, 24],
  serpentine: 25,
  cover: 26,
  cock: 29,
  steel: 30,
  hat: 31, // js/draw/crowd-shader.js hangs the hat on it, and not on the head
  bones: 32,
  bind: {
    15: HIP,
    20: BREAST,
    21: [0.185, 0.95, 0],
    22: [-0.185, 0.95, 0],
    23: [0.189, 0.865, 0],
    24: [-0.189, 0.865, 0],
  },
};
// The hand as it is modelled, from the wrist, for the left one; the right one is its mirror image.
const WRIST = 0.2, // metres below the elbow
  HOLE = [-0.021, -0.092, 0], // the middle of what a closed fist holds, which lies along z, the thumb in front
  PINCH = [-0.043, -0.09, 0.038], // where thumb and first finger meet
  POINT = [-0.45, -0.82, 0.35], // and the way a thing held there points
  KNUCKLE = [0.004, -0.085, 0],
  OPEN = 1.05, // radians by which the fingers open
  BEND = 1; // radians a wrist gives, at most
export function flat(k) {
  const p = { ...REST, ...k },
    d = V(...p.d).normalize();
  const hand = h =>
    typeof h === 'number' ? [1, h, p.w[0] + d.x * h, p.w[1] + d.y * h, p.w[2] + d.z * h] : [0, 0.2, ...h];
  const L = hand(p.hl),
    R = hand(p.hr),
    // a hand on the musket has its thumb towards the muzzle; on a staff, and on the ramrod, as comes easiest. [how much it grips, thumb]
    grip = (g, on, thumb) => (g === null ? [on, on * thumb] : [Math.abs(g), g]),
    tipped = k.tip && !p.pin ? 1 : 0;
  if (p.hatOff && p.hatHand && !p.pin) Object.assign(p, { pin: 1, tip: p.hatAt }); // his hat, by the brim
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
    ...L,
    ...R,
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
    ...grip(p.gl, L[0], p.staff ? 0 : 1),
    ...grip(p.gr, max(R[0], tipped, p.free), (R[0] && !p.staff) || (tipped && !p.free) ? 1 : 0),
    p.ol ?? (L[0] ? (p.staff ? 0 : 0.3) : 0.4),
    p.or ?? (R[0] ? (p.staff ? 0 : 0.25) : tipped || p.free || p.pin ? 0 : 0.4),
    p.pin,
    ...p.lock,
  ];
}
export const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
export const track = keys => {
  // [[time 0..1, pose, 'hard' if it is reached with gathering speed, as a blow is], ...]
  const K = keys.map(([t, p, hard]) => [t, flat(p), hard]);
  return t => {
    let i = 0;
    while (i < K.length - 2 && t > K[i + 1][0]) i++;
    const [a, A] = K[i],
      [b, B, hard] = K[i + 1];
    let u = min(1, max(0, (t - a) / (b - a || 1)));
    u = hard ? u * u : u * u * (3 - 2 * u);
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
  return [k, e, p];
}
const { acos, atan2 } = Math,
  clamp = (v, a, b) => max(a, min(b, v)),
  spin = (axis, a) => new THREE.Quaternion().setFromAxisAngle(axis, a),
  turnTo = (a, b, most) => {
    const n = a.clone().cross(b),
      l = n.length();
    return l < 1e-5 ? new THREE.Quaternion() : spin(n.divideScalar(l), min(most, acos(clamp(a.dot(b), -1, 1))));
  };
/**
 * An arm that ends in a hand. s: 1 left, -1 right. S: shoulder, T: the place he holds, thing: the way it lies in his fist or, with pin,
 * points from between his fingers. on, thumb: see grip in flat(). Returns elbow, wrist, how the hand is turned, and places on it.
 */
function reach(s, S, T, pole, thing, on, thumb, pin) {
  const at = q => V(q[0] * s, q[1], q[2]),
    hold = at(HOLE).lerp(at(PINCH), pin);
  let [k, w, bow] = limb(S, T, 0.29, 0.27, pole),
    turn;
  for (let n = 0; n < 3; n++) {
    // as it hangs from the arm: the thumb towards the inside of the elbow
    const y = k.clone().sub(w).normalize(),
      z = bow.clone().negate();
    z.addScaledVector(y, -z.dot(y)).normalize();
    const x = y.clone().cross(z);
    turn = new THREE.Quaternion().setFromRotationMatrix(M().makeBasis(x, y, z));
    if (on > 0.001) {
      // first the forearm rolls, then the wrist bends
      const easy = z.clone().addScaledVector(x, -s), // half way to palm down
        dir = thumb + (1 - Math.abs(thumb)) * clamp(thing.dot(easy) * 4, -1, 1),
        a = thing.clone().multiplyScalar(dir < 0 ? -1 : 1),
        across = a.clone().addScaledVector(y, -a.dot(y)),
        roll = atan2(across.dot(x), across.dot(z)) * min(1, across.length() * 3),
        full = spin(y, roll).multiply(turn);
      full.premultiply(turnTo(V(0, 0, 1).applyQuaternion(full), a, BEND));
      turn.slerp(full, on * min(1, Math.abs(dir) * 1.5) * (1 - pin));
    }
    if (pin > 0.001) turn.premultiply(turnTo(at(POINT).normalize().applyQuaternion(turn), thing, BEND * pin));
    [k, w, bow] = limb(S, T.clone().sub(hold.clone().applyQuaternion(turn)), 0.29, WRIST, pole);
  }
  const place = q => at(q).applyQuaternion(turn).add(w);
  return {
    k,
    w,
    turn,
    place,
    way: q => at(q).normalize().applyQuaternion(turn),
    held: place(HOLE).lerp(place(PINCH), pin),
  };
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
    hatTurn = g(3),
    gripL = g(2),
    gripR = g(2),
    open = g(2),
    pin = g(1)[0],
    lock = g(4);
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
  const tipped = V(...tip).normalize(),
    // what the right hand holds: the musket or a staff, the ramrod, or a thing with a tip
    inRight = D.clone()
      .multiplyScalar(hr[0])
      .addScaledVector(V(...to).normalize(), (1 - hr[0]) * free)
      .addScaledVector(tipped, (1 - hr[0]) * (1 - free));
  if (inRight.lengthSq() < 1e-4) inRight.copy(D);
  inRight.normalize();
  const hands = [],
    back = V(0, 0, 1).transformDirection(chest),
    side = V(1, 0, 0).transformDirection(chest);
  for (const [s, h, a, b, thing, [on, thumb], pinch] of [
    [1, hl, 3, 4, D, gripL, 0],
    [-1, hr, 5, 6, inRight, gripR, pin],
  ]) {
    const S = V(0.185 * s, 0.37, 0).applyMatrix4(chest),
      pole = V(0, -1, 0)
        .addScaledVector(side, 0.45 * s)
        .addScaledVector(back, -0.35);
    pole.lerp(V(side.x * s, 0.55, side.z * s), elb);
    const i = hands.length,
      q = reach(s, S, hand(h), pole, thing, on, thumb, pinch);
    B[a] = segment(S, q.k, back);
    B[b] = segment(q.k, q.w, back);
    B[HAND.fist[i]] = M().makeRotationFromQuaternion(q.turn).setPosition(q.w);
    B[HAND.fingers[i]] = M()
      .makeRotationFromQuaternion(q.turn.clone().multiply(spin(V(0, 0, 1), s * OPEN * open[i])))
      .setPosition(q.place(KNUCKLE));
    hands.push(q);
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
  // the moving parts of the lock
  const part = ({ at, turn }, k, axis) =>
      B[11].clone().multiply(
        M()
          .makeRotationAxis(axis, turn(k))
          .setPosition(...at),
      ),
    crosswise = V(1, 0, 0);
  B[HAND.serpentine] = part(LOCK.serpentine, lock[0], crosswise);
  B[HAND.cover] = part(LOCK.cover, lock[1], V(0, 1, 0));
  B[HAND.cock] = part(LOCK.cock, lock[2], crosswise);
  B[HAND.steel] = part(LOCK.steel, lock[3], crosswise);
  // What he holds, and his match hanging in a loop from the left hand to wherever its other end is. In the left hand "un bout entre le
  // premier et le second doigt, et l'autre entre le troisième et le petit" (fig. 18), the coals on the back of the hand.
  const [left, right] = hands,
    OUT = [0.5, -0.45, 0.1],
    share = 1 - cord[0] - cord[1],
    L = left.place([0.004, -0.112, 0.021]),
    jaws = V(...LOCK.jaws.map((v, i) => v - LOCK.serpentine.at[i])).applyMatrix4(B[HAND.serpentine]),
    other = left
      .place([0.004, -0.108, -0.02])
      .multiplyScalar(share)
      .addScaledVector(right.place(PINCH), cord[0])
      .addScaledVector(jaws, cord[1]),
    points = left
      .way(OUT)
      .multiplyScalar(share)
      .addScaledVector(right.way(POINT), cord[0])
      .addScaledVector(V(0, -0.75, -0.66).transformDirection(B[HAND.serpentine]), cord[1]),
    deep = 0.5 * sqrt(max(0.01, MATCH * MATCH - other.distanceToSquared(L)));
  B[HAND.right] = B[HAND.hip] = B[HAND.breast] = frame(tipped, right.held);
  B[HAND.left] = frame(left.way(OUT), L);
  B[HAND.end] = frame(points, other);
  B[HAND.hat] = hatOff > 0.001 ? hat(B[2], right.held, hatOff, hatHand, hatAt, hatTurn) : B[2];
  // wide apart it hangs in a curve, close together in a narrow loop with a round bottom
  const wide = min(1, (other.distanceTo(L) / MATCH) * 1.6);
  HAND.loop.forEach((b, i) => {
    const even = (i + 1) / 6,
      t = lerp([0.06, 0.2, 0.5, 0.8, 0.94][i], even, wide),
      q = L.clone().lerp(other, t);
    q.y = max(0.03, q.y - deep * lerp([0.6, 0.94, 1, 0.94, 0.6][i], 1 - (2 * even - 1) ** 2, wide));
    q.x -= (i - 2) * 0.014 * (1 - wide);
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
function frame(dir, p) {
  const d = dir.clone().normalize(),
    up = Math.abs(d.y) > 0.9 ? V(0, 0, 1) : V(0, 1, 0),
    x = up.cross(d).normalize();
  return M().makeBasis(x, d.clone().cross(x), d).setPosition(p);
}
