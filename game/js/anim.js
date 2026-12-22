// Poses are written by hand below, joints are solved so hands really hold the weapon, and every
// frame is stored in a texture. The graphics card then poses each man, which is what lets the crowd grow.
import * as THREE from 'three';
import { FOOT, HORSE, FPS } from './clips.js';
export const TEXW = 60;                                 // 3 texels a bone, up to 20 bones
const { sin, cos, PI, max, min, sqrt, floor } = Math;
const V = (x, y, z) => new THREE.Vector3(x, y, z), lerp = (a, b, t) => a + (b - a) * t;

// ---- a pose is a flat list of numbers so any two can be blended ----
const REST = {
  root: [0, .93, 0], rot: [0, 0, 0], ch: [0, 0, 0], hd: [0, 0], fl: [.1, .07, .03], fr: [-.1, .07, -.02],
  w: [.17, 1.34, .02], d: [0, .84, -.54], hl: -.36, hr: [-.24, .82, .06], rod: [0, .07], lie: 0, elb: 0,
};
function flat(k) {
  const p = { ...REST, ...k }, d = V(...p.d).normalize();
  const hand = h => typeof h === 'number' ? [1, h, p.w[0] + d.x * h, p.w[1] + d.y * h, p.w[2] + d.z * h] : [0, .2, ...h];
  return [...p.root, ...p.rot, ...p.ch, ...p.hd, ...p.fl, ...p.fr, ...p.w, d.x, d.y, d.z, ...hand(p.hl), ...hand(p.hr), ...p.rod, p.lie, p.elb];
}
const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const track = keys => {                                  // [[time 0..1, pose], ...]
  const K = keys.map(([t, p]) => [t, flat(p)]);
  return t => { let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const [a, A] = K[i], [b, B] = K[i + 1]; let u = min(1, max(0, (t - a) / (b - a || 1))); u = u * u * (3 - 2 * u); return mix(A, B, u); };
};

const M = () => new THREE.Matrix4();
function segment(from, to, fwd) {                       // bone whose local -Y runs from joint to joint
  const y = from.clone().sub(to).normalize(), z = fwd.clone().addScaledVector(y, -fwd.dot(y)); if (z.lengthSq() < 1e-5) z.set(0, 0, 1).addScaledVector(y, -y.z); z.normalize();
  const x = y.clone().cross(z); return M().makeBasis(x, y, z).setPosition(from);
}
function limb(a, t, l1, l2, pole) {                     // two-bone reach
  const d = t.clone().sub(a); let L = d.length(); const mx = (l1 + l2) * .995; if (L > mx) { d.multiplyScalar(mx / L); L = mx; } L = max(L, .08);
  const n = d.clone().divideScalar(L), q = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = sqrt(max(0, l1 * l1 - q * q));
  const p = pole.clone().addScaledVector(n, -pole.dot(n)).normalize(), k = a.clone().addScaledVector(n, q).addScaledVector(p, h), e = a.clone().add(d);
  return [k, e];
}
const E = new THREE.Euler();
function solveMan(p) {
  let i = 0; const g = n => p.slice(i, i += n), root = g(3), rot = g(3), ch = g(3), hd = g(2), fl = g(3), fr = g(3), w = g(3), d = g(3), hl = g(5), hr = g(5), rod = g(2), lie = g(1)[0], elb = g(1)[0];
  const B = [], pel = M().makeRotationFromEuler(E.set(rot[0], rot[1], rot[2], 'YXZ')).setPosition(...root); B[0] = pel;
  const chest = pel.clone().multiply(M().makeTranslation(0, .14, 0)).multiply(M().makeRotationFromEuler(E.set(ch[0], ch[1], ch[2], 'YXZ'))); B[1] = chest;
  B[2] = chest.clone().multiply(M().makeTranslation(0, .5, .01)).multiply(M().makeRotationFromEuler(E.set(hd[0], hd[1], 0, 'YXZ')));
  const D = V(...d).normalize(), W = V(...w), up = Math.abs(D.y) > .95 ? V(0, 0, 1) : V(0, 1, 0), X = up.clone().cross(D).normalize(), Y = D.clone().cross(X);
  if (Math.abs(D.y) > .95) { /* upright: lock faces forward */ }
  B[11] = M().makeBasis(X, Y, D).setPosition(W);
  B[12] = M().makeBasis(X, Y, D).setPosition(W.clone().addScaledVector(D, rod[1]).addScaledVector(Y, -.021 * (1 - rod[0]) + .012 * rod[0]));
  const hand = h => V(h[2], h[3], h[4]).lerp(W.clone().addScaledVector(D, h[1]).addScaledVector(Y, -.02), h[0]);
  const back = V(0, 0, 1).transformDirection(chest), side = V(1, 0, 0).transformDirection(chest);
  for (const [s, h, a, b] of [[1, hl, 3, 4], [-1, hr, 5, 6]]) {
    const S = V(.185 * s, .37, 0).applyMatrix4(chest), pole = V(0, -1, 0).addScaledVector(side, .45 * s).addScaledVector(back, -.35);
    pole.lerp(V(side.x * s, .55, side.z * s), elb); const [k, e] = limb(S, hand(h), .29, .27, pole); B[a] = segment(S, k, back); B[b] = segment(k, e, back);
  }
  const fw = V(0, 0, 1).transformDirection(pel);
  for (const [s, f, a, b] of [[1, fl, 7, 8], [-1, fr, 9, 10]]) {
    const H = V(.095 * s, -.02, 0).applyMatrix4(pel), T = V(...f); if (lie) { const q = V(f[0], f[1] - .93, f[2]).applyMatrix4(pel); T.lerp(q, lie); }
    const [k, e] = limb(H, T, .43, .42, fw.clone().addScaledVector(V(1, 0, 0).transformDirection(pel), .12 * s)); B[a] = segment(H, k, fw); B[b] = segment(k, e, fw);
  }
  return B;
}

// ---- the drill ----
const PRESENT = { root: [0, .92, 0], ch: [.03, -.7, 0], hd: [.06, .62], fl: [.13, .07, .2], fr: [-.14, .07, -.2], w: [-.1, 1.42, .4], d: [.02, 0, 1], hl: .2, hr: -.07, elb: .9 };
const RECOVER = { ch: [0, -.12, 0], w: [-.06, 1.2, .24], d: [.1, .97, .2], hl: .12, hr: -.1 };
// Postures from L'Art Militaire François (Giffart, 1697): muzzle up to the left with the lock at the right hip (figs 22-28),
// laid flat across the body to prime (fig 36), butt down past the sword with the muzzle by the right hand to load (figs 39-52).
const PORT = { ch: [0, -.12, 0], w: [-.13, 1.04, .2], d: [.66, .7, .2], hl: .3, hr: -.1, fl: [.16, .07, .1], fr: [-.16, .07, -.06] };
const LEVEL = { ch: [.05, 0, 0], hd: [.3, 0], w: [-.02, 1.0, .27], d: [.96, .06, .2], hl: .3, hr: -.04, fl: [.16, .07, .1], fr: [-.16, .07, -.06] };
const CAST = { ch: [.03, .12, 0], hd: [.02, -.28], w: [.25, .82, .24], d: [-.6, .78, .14], hl: .06, hr: 1.08, fl: [.17, .07, .1], fr: [-.17, .07, -.08] };
const KNEEL = p => ({ ...p, root: [0, .52, -.02], fl: [.13, .07, .32], fr: [-.12, .1, -.42], w: [p.w[0], p.w[1] - .4, p.w[2]] });
const withHand = (p, hr, o = {}) => ({ ...p, hr, ...o });
const hat = [-.15, 1.7, .1];
const ramming = (t0, t1, n) => { const o = []; for (let k = 0; k < n; k++) { const a = lerp(t0, t1, k / n), b = lerp(t0, t1, (k + .5) / n); o.push([a, withHand(CAST, 1.38, { rod: [1, .6], ch: [-.03, .1, .06] })], [b, withHand(CAST, 1.12, { rod: [1, .14], ch: [.08, .1, -.03] })]); } return o; };
const load = match => track([
  [0, { ...PRESENT, w: [-.1, 1.36, .4] }], [.04, PORT],
  ...(match ? [[.07, withHand(PORT, [-.04, 1.22, .3], { hd: [.25, 0] })], [.1, withHand(PORT, [.06, 1.2, .3])],                    // prenez la mesche, remettez-la en son lieu
    [.12, withHand({ ...PORT, w: [-.06, 1.4, .24] }, -.1, { hd: [.1, 0] })],                                                    // soufflez dans le bassinet
    [.15, withHand(PORT, [-.24, .86, .14])], [.19, withHand(LEVEL, [0, 1.13, .3])], [.225, withHand(LEVEL, [0, 1.12, .3])],     // prenez le poulverin, amorcez
    [.24, withHand(LEVEL, .02)], [.265, withHand({ ...PORT, w: [-.06, 1.4, .24] }, -.1, { hd: [.1, 0] })]]                      // fermez le bassinet, soufflez dessus
    : [[.08, withHand(LEVEL, .03)], [.12, withHand(LEVEL, [-.24, .9, .12])], [.17, withHand(LEVEL, [0, 1.14, .3])], [.22, withHand(LEVEL, [0, 1.12, .3])], [.25, withHand(LEVEL, .02)]]),
  [.3, CAST], [.33, withHand(CAST, [-.24, .92, .16], { hd: [.2, -.1] })], [.36, withHand(CAST, 1.14)],                          // passez le mousquet du costé de l'épée, prenez le fourniment
  [.39, withHand(CAST, 1.3, { ch: [-.03, .1, .05] })], [.42, withHand(CAST, 1.3, { ch: [-.03, .1, .05] })],                     // laissez tomber la poudre
  [.45, withHand(CAST, [-.22, .9, .12], { hd: [.2, -.1] })], [.48, withHand(CAST, 1.13)], [.5, withHand(CAST, hat)], [.525, withHand(CAST, 1.13)],  // ball, then wad
  [.55, withHand(CAST, .85, { rod: [0, .07] })], [.575, withHand(CAST, 1.38, { rod: [0, .66] })], [.6, withHand(CAST, 1.38, { rod: [1, .8] })],      // tirez la baguette
  ...ramming(.62, .76, 4), [.775, withHand(CAST, 1.38, { rod: [1, .8] })], [.79, withHand(CAST, 1.38, { rod: [0, .66] })], [.825, withHand(CAST, .85, { rod: [0, .07] })],  // bourez
  [.86, PORT], ...(match ? [[.885, withHand(PORT, [.06, 1.2, .3])], [.91, withHand(PORT, [-.1, 1.45, .26], { hd: [.1, .1] })], [.94, withHand(PORT, .03, { hd: [.3, -.1] })], [.96, withHand(PORT, .03, { hd: [.3, -.1] })]] : [[.9, withHand(PORT, .02, { hd: [.3, -.1] })]]),
  [1, RECOVER]]);

const stride = (t, A, lift, off) => { const f = (t + off) % 1; return f < .5 ? [lerp(A, -A, f * 2), 0] : [lerp(-A, A, (f - .5) * 2), sin((f - .5) * 2 * PI) * lift]; };
const gait = (base, A, lift, lean, bob, swing) => t => {
  const [zl, yl] = stride(t, A, lift, 0), [zr, yr] = stride(t, A, lift, .5), b = { ...REST, ...base };
  const q = { ...b, root: [0, b.root[1] - .03 + bob * Math.abs(sin(t * 2 * PI)), 0], rot: [lean, .07 * cos(t * 2 * PI), 0], ch: [b.ch[0] + lean * .5, b.ch[1] - .1 * cos(t * 2 * PI), 0], fl: [.09, .07 + yl, zl], fr: [-.09, .07 + yr, zr] };
  const wob = .015 * sin(t * 4 * PI); q.w = [b.w[0], b.w[1] + wob, b.w[2] + lean * .4];
  if (swing) q.hr = [-.25, .86, .05 + swing * cos(t * 2 * PI)];
  if (swing && base.empty) q.hl = [.25, .9, .08 - swing * cos(t * 2 * PI)];
  return flat(q);
};
const CHARGE = { ch: [.12, -.55, 0], hd: [0, .5], w: [-.17, 1.06, .1], d: [.12, .12, 1], hl: .38, hr: -.08, fl: [.13, .07, .26], fr: [-.14, .07, -.26], root: [0, .86, 0] };
const PIKE = { w: [-.2, 1.3, .16], d: [.0, 1, -.03], hr: 0, hl: [.22, .84, .05] };
const PLEVEL = { ch: [.05, -.8, 0], hd: [0, .72], w: [-.12, 1.38, -.1], d: [.03, -.02, 1], hl: .42, hr: -.22, fl: [.12, .07, .3], fr: [-.14, .07, -.28], root: [0, .87, 0] };
const PBRACE = { ch: [.35, -.4, 0], hd: [-.2, .35], root: [0, .72, 0], w: [-.14, .72, .5], d: [0, .42, .9], hl: .2, hr: -.15, fl: [.13, .07, .42], fr: [-.12, .07, -.35] };
const dead = (o) => ({ lie: 1, fl: [.16, .1, .05], fr: [-.14, .13, -.02], hl: [.55, .06, 0], hr: [-.5, .07, .2], w: [-.7, .05, .2], d: [.3, 0, .95], ...o });
const breathe = (p, a = .008) => t => flat({ ...REST, ...p, ch: [(p.ch || REST.ch)[0] + a * 2 * sin(t * 2 * PI), (p.ch || REST.ch)[1], 0], hd: [(p.hd || [0, 0])[0], (p.hd || [0, 0])[1] + .22 * sin(t * 2 * PI) * sin(t * PI)] });
const hitB = { ch: [-.25, .3, 0], hd: [-.4, 0], w: [-.2, 1.25, .35], d: [.4, .4, .8], hl: .2, hr: [-.4, 1.4, .1], root: [0, .9, -.1] };
const SET = {
  stand: breathe({}), ready: breathe(RECOVER), walk: gait({}, .36, .1, .03, .025, .16), run: gait(PORT, .5, .2, .16, .05), 
  present: track([[0, RECOVER], [1, PRESENT]]), stoopPresent: track([[0, RECOVER], [1, { ...PRESENT, root: [0, .8, 0], w: [-.1, 1.3, .4], fl: [.15, .07, .26], fr: [-.15, .07, -.26] }]]),
  kneel: track([[0, RECOVER], [1, { ...KNEEL(RECOVER), root: [0, .5, 0] }]]), kneelPresent: track([[0, RECOVER], [1, KNEEL(PRESENT)]]),
  fire: track([[0, PRESENT], [.06, { ...PRESENT, w: [-.1, 1.45, .33], d: [.02, .09, 1], ch: [-.05, -.75, 0] }], [.4, PRESENT], [1, { ...PRESENT, w: [-.1, 1.36, .4], d: [.02, .03, 1] }]]),
  kneelFire: track([[0, KNEEL(PRESENT)], [.06, { ...KNEEL(PRESENT), w: [-.1, 1.05, .33], d: [.02, .09, 1] }], [.4, KNEEL(PRESENT)], [1, KNEEL(PRESENT)]]),
  // Misfire. The charge is still in the barrel: wait, blow on the match, prick the touch-hole, blow the pan clear, prime, shut the pan,
  // match back in the cock. Hands follow Giffart's match and pan figures (22-36); the order after a misfire is our reconstruction.
  clearMatch: track([[0, PRESENT], [.12, PRESENT], [.2, PORT], [.25, withHand(PORT, [.04, 1.2, .3], { hd: [.25, 0] })], [.31, withHand(PORT, [-.03, 1.5, .24], { hd: [.12, 0] })], [.36, withHand(PORT, [-.03, 1.5, .24], { hd: [.12, 0] })],
    [.42, withHand(LEVEL, [0, 1.08, .3])], [.45, withHand(LEVEL, [0, 1.15, .3])], [.48, withHand(LEVEL, [0, 1.07, .3])], [.51, withHand(LEVEL, [0, 1.15, .3])], [.56, withHand({ ...PORT, w: [-.06, 1.4, .24] }, -.1, { hd: [.1, 0] })],
    [.63, withHand(PORT, [-.24, .86, .14])], [.7, withHand(LEVEL, [0, 1.13, .3])], [.77, withHand(LEVEL, [0, 1.12, .3])], [.81, withHand(LEVEL, .02)], [.88, withHand(PORT, [.06, 1.2, .3])], [.94, withHand(PORT, .03, { hd: [.3, -.1] })], [1, RECOVER]]),
  clearFlint: track([[0, PRESENT], [.14, PRESENT], [.24, PORT], [.31, withHand(LEVEL, .03)], [.38, withHand(LEVEL, [0, 1.08, .3])], [.43, withHand(LEVEL, [0, 1.15, .3])], [.48, withHand(LEVEL, [0, 1.07, .3])], [.57, withHand(LEVEL, [-.24, .9, .12])], [.67, withHand(LEVEL, [0, 1.14, .3])], [.76, withHand(LEVEL, [0, 1.12, .3])], [.82, withHand(LEVEL, .02)], [.91, withHand(PORT, .02, { hd: [.3, -.1] })], [1, RECOVER]]),
  // Hits. A ball in the head drops a man where he stands; in the body he folds; in the arm or leg he may still get himself to the rear.
  dieKnees: track([[0, RECOVER], [.12, { ...hitB, ch: [.35, 0, 0], hd: [.4, 0], root: [0, .84, 0] }], [.36, { ...KNEEL(RECOVER), root: [0, .46, .02], fr: [-.12, .1, -.36], fl: [.13, .1, -.34], ch: [.3, .1, .05], hd: [.45, 0], hl: [.1, .85, .2], hr: [-.06, .84, .2] }], [.6, { ...KNEEL(RECOVER), root: [0, .44, .04], fr: [-.12, .1, -.36], fl: [.13, .1, -.34], ch: [.5, .1, .12], hd: [.5, .1], hl: [.12, .7, .22], hr: [-.05, .72, .22] }], [.85, dead({ root: [0, .16, .3], rot: [1.4, .35, 0], hl: [.3, .06, .7], hr: [-.35, .06, 1], w: [-.5, .05, .7] })], [1, dead({ root: [0, .13, .3], rot: [1.52, .35, 0], hl: [.3, .05, .7], hr: [-.35, .05, 1], w: [-.5, .05, .7] })]]),
  dieDrop: track([[0, PRESENT], [.15, { ...hitB, hd: [-.6, .2], root: [0, .8, -.04] }], [.55, dead({ root: [-.12, .24, -.18], rot: [-1.1, -.4, .3], hl: [.4, .1, -.5], hr: [-.6, .1, -.5], w: [-.5, .06, .3] })], [1, dead({ root: [-.12, .14, -.22], rot: [-1.5, -.4, .25], hl: [.4, .05, -.6], hr: [-.65, .05, -.5], w: [-.5, .05, .3] })]]),
  lieHurt: t => { const s = sin(t * 2 * PI), c = cos(t * 2 * PI), k = .5 - .5 * c; return flat({ ...REST, ...dead({ root: [0, .13, -.5], rot: [-1.55 + .05 * k, .2 + .06 * s, .08 * s], ch: [.12 * k, 0, 0], hd: [.25 * k, .35 * s], hl: [.12 + .06 * s, .3 + .05 * k, -.55], hr: [-.12, .29 + .04 * k, -.5], fl: [.16, .1, -.02 - .22 * k], fr: [-.14, .13, -.02] }) }); },
  stagger: track([[0, RECOVER], [.14, { ...RECOVER, ch: [-.18, .5, .12], hd: [-.25, .3], root: [.03, .88, -.08], fr: [-.16, .07, -.3] }], [.4, { ...RECOVER, ch: [.32, .2, .08], hd: [.35, .1], root: [.04, .8, -.05], fr: [-.16, .07, -.3], w: [-.08, 1.02, .28] }], [.7, { ...RECOVER, ch: [.2, .05, 0], hd: [.25, 0], root: [0, .86, 0], w: [-.07, 1.1, .26] }], [1, RECOVER]]),
  limp: t => { const g = gait({ empty: 1, ch: [.28, .1, .14], hd: [.2, 0], hl: [.24, .95, .1], hr: [-.13, .72, .12] }, .24, .06, .05, .06, 0); return g(t); },
  armHurt: gait({ empty: 1, ch: [.16, .1, 0], hd: [.15, 0], hl: [-.06, 1.12, .2], hr: [-.14, 1.0, .19] }, .33, .1, .04, .025, 0),
  reloadMatch: load(true), reloadFlint: load(false),
  fixBayonet: track([[0, RECOVER], [.15, CAST], [.35, withHand(CAST, [.14, .95, .16], { ch: [.08, .2, 0] })], [.5, withHand(CAST, 1.38)], [.62, withHand(CAST, 1.16)], [.7, withHand(CAST, 1.2)], [.76, withHand(CAST, 1.14)], [1, CHARGE]]),
  chargeRun: gait(CHARGE, .5, .18, .14, .05), guard: breathe(CHARGE, .02),
  thrust: track([[0, CHARGE], [.22, { ...CHARGE, w: [-.2, 1.08, -.06], ch: [.02, -.8, 0] }], [.42, { ...CHARGE, w: [-.08, 1.12, .55], ch: [.28, -.15, 0], hd: [-.1, .1], fl: [.13, .07, .55], root: [0, .8, .16] }], [.6, { ...CHARGE, w: [-.08, 1.1, .5], ch: [.26, -.2, 0], fl: [.13, .07, .55], root: [0, .8, .14] }], [1, CHARGE]]),
  club: track([[0, PORT], [.3, { ch: [-.12, -.5, 0], w: [-.25, 1.75, -.05], d: [.2, -.75, -.6], hl: .75, hr: .4, root: [0, .9, 0] }], [.5, { ch: [.35, .2, 0], w: [0, 1.0, .75], d: [.05, .35, -.95], hl: .75, hr: .45, fl: [.13, .07, .4], root: [0, .85, .1] }], [1, PORT]]),
  flee: gait({ empty: 1, w: [.17, 1.2, .1] }, .52, .24, .2, .05, .3),
  // the knees go first, he sinks, then rolls onto his back: a ball stops a man, it does not throw him
  dieBack: track([[0, PRESENT], [.14, { ...hitB, ch: [.18, .2, 0], hd: [.3, 0], root: [0, .87, -.02] }], [.42, { ...hitB, root: [0, .46, -.16], ch: [.38, .15, .06], hd: [.4, .1], fl: [.15, .07, .16], fr: [-.14, .07, .04], w: [-.3, .7, .35], d: [.5, .1, .8], hl: [.12, .8, .24], hr: [-.12, .78, .22] }], [.78, dead({ root: [0, .15, -.26], rot: [-1.35, .15, .05], hl: [.5, .08, -.6], hr: [-.1, .3, -.3] })], [1, dead({ root: [0, .13, -.28], rot: [-1.55, .2, 0], hl: [.58, .05, -.7], hr: [-.12, .27, -.32] })]]),
  dieFront: track([[0, RECOVER], [.3, { ...KNEEL(RECOVER), ch: [.5, 0, 0], hd: [.4, 0], hr: [.02, .9, .2] }], [.75, dead({ root: [0, .16, .35], rot: [1.45, -.3, 0], hl: [.35, .06, 1.1], hr: [-.3, .06, .8], w: [.4, .05, .9] })], [1, dead({ root: [0, .13, .35], rot: [1.52, -.3, 0], hl: [.35, .05, 1.1], hr: [-.3, .05, .8], w: [.4, .05, .9] })]]),
  dieSide: track([[0, PRESENT], [.22, { ...hitB, ch: [.2, .8, .3], rot: [0, .5, 0] }], [.75, dead({ root: [.4, .2, 0], rot: [0, .5, -1.4], hl: [.9, .06, .4], hr: [1.1, .1, .1], w: [-.3, .05, .6], fl: [.12, .3, .18], fr: [-.1, .16, -.1] })], [1, dead({ root: [.4, .17, 0], rot: [0, .5, -1.5], hl: [.9, .05, .4], hr: [1.1, .06, .1], w: [-.3, .05, .6], fl: [.12, .3, .18], fr: [-.1, .16, -.1] })]]),
  cheer: t => flat({ ...REST, w: [-.25, 1.75 + .1 * sin(t * 2 * PI), .1], d: [.15, 1, 0], hr: 0, hl: [.3, .9, .1], hd: [-.3, 0] }),
  pikeStand: breathe(PIKE), pikeWalk: gait(PIKE, .36, .1, .02, .02), pikeLevel: track([[0, PIKE], [1, PLEVEL]]), pikeBrace: track([[0, PIKE], [1, PBRACE]]), pikeRun: gait(PLEVEL, .45, .15, .08, .04),
  pikeThrust: track([[0, PLEVEL], [.25, { ...PLEVEL, w: [-.14, 1.38, -.35], ch: [-.02, -1, 0] }], [.45, { ...PLEVEL, w: [-.08, 1.35, .4], ch: [.22, -.3, 0], hd: [0, .25] }], [1, PLEVEL]]),
};

// ---- horse and rider ----
function solveHorse(c) {                                // c: body, neck, head, tail angles, legs, rider
  const B = [], R = (x, y = 0, z = 0) => M().makeRotationFromEuler(E.set(x, y, z, 'YXZ')), T = (x, y, z) => M().makeTranslation(x, y, z);
  const body = T(c.x || 0, c.y, c.z || 0).multiply(R(c.pitch || 0, c.yaw || 0, c.roll || 0)); B[0] = body;
  // the modelled horse already bends his neck by .6 and carries his head at .75
  B[1] = body.clone().multiply(T(0, .2, .62)).multiply(R(c.neck - .6)); B[2] = B[1].clone().multiply(T(0, .5825, .4591)).multiply(R(c.head - .75));
  B[3] = body.clone().multiply(T(0, .2, -.78)).multiply(R(c.tail));
  [[.17, .55], [-.17, .55], [.17, -.58], [-.17, -.58]].forEach(([x, z], k) => { const [u, l] = c.legs[k], hind = k > 1, up = body.clone().multiply(T(x, -.08, z)).multiply(R(u)); B[4 + k * 2] = up; B[5 + k * 2] = up.clone().multiply(T(0, -.55, 0)).multiply(R(hind ? l : l)); });
  const t = body.clone().multiply(T(c.fall ? c.fall * .5 : 0, .42, -.02)).multiply(R(c.lean || 0, c.twist || 0, c.tilt || 0)); B[12] = t; B[13] = t.clone().multiply(T(0, .62, 0)).multiply(R(-(c.lean || 0) * .6, -(c.twist || 0) * .5));
  const P = v => V(...v).applyMatrix4(t), fw = V(0, 0, 1).transformDirection(t), sd = V(1, 0, 0).transformDirection(t);
  for (const [s, h, a] of [[1, c.hl || [.07, .13, .44], 14], [-1, c.hr, 16]]) { const S = P([.185 * s, .49, 0]), [k, e] = limb(S, P(h), .29, .27, V(0, -1, 0).addScaledVector(sd, .5 * s).addScaledVector(fw, -.5)); B[a] = segment(S, k, fw); B[a + 1] = segment(k, e, fw); if (s < 0) { const d = V(...c.sw).transformDirection(t), X = V(0, 1, .01).cross(d).normalize(); B[18] = M().makeBasis(X, d.clone().cross(X), d).setPosition(e); } }
  return B;
}
const REIN = [-.1, .24, .34], DOWN = [-.02, .95, .1], CARRY = [-.3, .28, .2], UPW = [.05, .96, .28], POINT = [-.24, .55, .52];
const leg4 = (t, off, A, Bk, bias = 0) => off.map((o, k) => { const a = (t + o) * 2 * PI, hind = k > 1; return [A * sin(a) + bias, max(0, cos(a)) * Bk * (hind ? 1 : 1) + .04]; });
const HS = {
  hStand: t => ({ y: 1.2, neck: .55 + .05 * sin(t * 2 * PI), head: .75, tail: .1 + .1 * sin(t * 4 * PI), legs: [[0, 0], [0, 0], [-.02, .05], [.02, .05]], hr: CARRY, sw: UPW }),
  hWalk: t => ({ y: 1.2 + .012 * sin(t * 4 * PI), neck: .6 + .06 * sin(t * 4 * PI), head: .75, tail: .15, legs: leg4(t, [0, .5, .75, .25], .32, .55), hr: CARRY, sw: UPW }),
  hTrot: t => ({ y: 1.2 + .035 * sin(t * 4 * PI), neck: .5, head: .8, tail: .35, legs: leg4(t, [0, .5, .5, 0], .42, .95), lean: .05, hr: CARRY, sw: UPW }),
  hGallop: t => ({ y: 1.2 + .06 * sin(t * 2 * PI), pitch: .06 * cos(t * 2 * PI), neck: .85 + .1 * sin(t * 2 * PI), head: .65, tail: .9, legs: leg4(t, [0, .13, .55, .68], .8, 1.2), lean: .28, hr: CARRY, sw: UPW }),
  hCharge: t => ({ ...HS.hGallop(t), hr: POINT, sw: [0, .18, 1], lean: .4 }),
  hMelee: t => ({ ...HS.hWalk((t * 1) % 1), hr: [-.32, .75, .12], sw: [-.1, .9, .3] }),
  hSlash: t => { const u = min(1, max(0, (t - .3) / .3)); return { ...HS.hStand(t), neck: .45, twist: lerp(.3, -.45, u), lean: .15 + .2 * u, hr: [lerp(-.3, -.42, u), lerp(.98, .3, u), lerp(-.05, .5, u)], sw: [-.2, lerp(.9, -.35, u), lerp(-.4, .9, u)] }; },
  hRear: t => { const u = sin(min(1, t) * PI); return { y: 1.2 + .3 * u, pitch: -.62 * u, neck: .3, head: .9, tail: .3, legs: [[-.9 * u, 1.5 * u], [-.6 * u, 1.3 * u], [.6 * u, .1], [.6 * u, .1]], lean: .5 * u, hr: CARRY, sw: UPW }; },
  hDie: t => { const u = min(1, t / .75), v = u * u * (3 - 2 * u); return { y: lerp(1.2, .38, v), roll: 1.45 * v, pitch: .25 * sin(u * PI), neck: lerp(.55, 1.25, v), head: .6, tail: .1, legs: [[-.4 * v, .5 * v], [-.1, .8 * v], [.3 * v, .3 * v], [.1 * v, .5 * v]], fall: v * .8, tilt: .5 * v, hr: [-.3, .3, .3], sw: DOWN }; },
};
export function bakeClips(set) {
  const list = set === 'foot' ? FOOT : HORSE, rows = list.reduce((s, c) => s + c.n, 0), data = new Float32Array(TEXW * rows * 4);
  for (const c of list) for (let f = 0; f < c.n; f++) {
    const t = c.loop ? (f / (c.n - 1)) % 1 : f / (c.n - 1), B = set === 'foot' ? solveMan(SET[c.name](t)) : solveHorse(HS[c.name](t));
    B.forEach((m, b) => { const e = m.elements, o = ((c.at + f) * TEXW + b * 3) * 4; for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) data[o + r * 4 + k] = e[k * 4 + r]; });
  }
  const tex = new THREE.DataTexture(data, TEXW, rows, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true; return tex;
}
