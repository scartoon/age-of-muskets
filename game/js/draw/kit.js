// The small things a musketeer handles: his match, his powder, ball and wad. They hang on bones of their own (HAND in pose.js), so a
// thing is where the hand really is, and it is drawn only while he has it: from the step of the drill at which he takes it to the
// step at which he puts it back (LOADING in load-poses.js). Only for men near the eye; further off nobody could make them out.
import * as THREE from 'three';
import { C, CLIPS } from '../content/clips.js';
import { F } from '../content/facts.js';
import { PI } from '../core/maths.js';
import { merge } from './mesh.js';
import { matchSmoke } from './match-smoke.js';
import { LOADING } from './load-poses.js';
import { ON_FOOT } from '../regiment/shapes.js';
import { S } from './looks.js';
import { HAND, LOCK } from './pose.js';

/** Has he a flintlock? The rest carry matchlocks. Shares, with their sources: content/facts.js. */
export const fusil = (seed, side) => (seed * 57) % 1 < (side ? F.fusilShareDutch : F.fusilShare);

export const KIT = {
  reach: 45, // metres from the eye
  smoke: 170, // metres to which the smoke of a match can still be made out
  most: 2500, // of each thing
};

/** Parts to one mesh for Men.tool(). part: [geometry, slot of the dress, bone, second bone, its share 0 to 1]. */
export function handmade(parts) {
  for (const [g] of parts) if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
  const G = merge(parts.map(([g]) => [g, '#fff'])),
    n = G.attributes.position.count,
    B = new Uint8Array(n * 4),
    K = new Uint8Array(n * 4).fill(180);
  let v = 0;
  for (const [g, slot, bone, other = bone, share] of parts)
    for (let k = 0; k < g.attributes.position.count; k++, v++) {
      B.set([bone, other, share ? Math.round(share(k) * 255) : 0, slot], v * 4);
      K[v * 4 + 3] = 255;
    }
  G.deleteAttribute('color');
  G.setAttribute('aBone', new THREE.BufferAttribute(B, 4));
  G.setAttribute('aCol', new THREE.BufferAttribute(K, 4, true));
  return G;
}

/** A string from one bone to another. */
function string(a, b, r, slot, n = 4) {
  const g = new THREE.CylinderGeometry(r, r, 1, 5, n, true),
    p = g.attributes.position,
    at = Float32Array.from({ length: p.count }, (_, k) => 0.5 - p.getY(k));
  for (let k = 0; k < p.count; k++) p.setXYZ(k, p.getX(k), p.getZ(k), 0);
  return [g, slot, a, b, k => at[k]];
}
const turned = (list, n = 10) =>
  new THREE.LatheGeometry(
    list.map(([r, z]) => new THREE.Vector2(r, z)),
    n,
  ).rotateX(PI / 2);
const ball = (r, x = 0, y = 0, z = 0) => new THREE.IcosahedronGeometry(r, 1).translate(x, y, z);

// Flasks point their spouts along +z, the way the thing in the right hand points (tip). The hand is round the belly.
// Shapes after Giffart's figures 35 to 43: pear-shaped, flattened, with a brass spout.
const flask = k => [
  [turned([[0, -0.1], [0.03, -0.098], [0.052, -0.07], [0.056, -0.035], [0.046, 0.01], [0.022, 0.05], [0.013, 0.062]].map(q => q.map(v => v * k))).scale(1, 0.6, 1), S.leather], // prettier-ignore
  [turned([[0.013, 0.06], [0.011, 0.075], [0.008, 0.115]].map(q => q.map(v => v * k))), S.brass], // prettier-ignore
];
const worn = (list, x, y, z) =>
  list.map(([g, slot]) => [
    g
      .rotateX(-PI / 2)
      .rotateY(PI / 2)
      .translate(x, y, z),
    slot,
    0,
  ]);
// He has it by the neck, thumb on the spring of the spout.
const inHand = (list, k) => list.map(([g, slot]) => [g.translate(0, 0, -0.045 * k), slot, HAND.right]);
const MAJOR = [-0.215, -0.13, 0.03],
  MINOR = [-0.2, -0.05, 0.13]; // on the pelvis: where his hand goes for them

// ---- the two locks ----
// Shapes after Giffart's figures and surviving locks. The parts that move hang on bones of their own; each is drawn as it stands about
// its pivot with the angle 0 (LOCK in pose.js).
const LOCKSIDE = -0.0225; // the right side of the stock
const box = (x, y, z, w, h, d, turn = 0) => new THREE.BoxGeometry(w, h, d).rotateX(turn).translate(x, y, z);
const rod = (points, r, n = 8) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(q => new THREE.Vector3(...q))), n, r, 5);
const pan = () => [
  [box(LOCKSIDE - 0.007, 0.012, 0.026, 0.017, 0.009, 0.026), S.steel, 11],
  [box(LOCKSIDE - 0.007, 0.0172, 0.026, 0.011, 0.002, 0.018), S.shoe, 11], // black with powder
];
const locks = {
  matchlock: () => [
    [box(LOCKSIDE, -0.002, 0.02, 0.006, 0.026, 0.17), S.steel, 11],
    ...pan(),
    [box(LOCKSIDE - 0.007, 0.028, 0.01, 0.017, 0.022, 0.0025), S.steel, 11], // a fence between the pan and his eyes
    [rod([[0.004, 0, 0], [-0.001, 0.02, 0.012], [0, 0.043, 0.012], [0, 0.058, -0.004], [0, 0.05, -0.022]], 0.0035), S.steel, HAND.serpentine], // prettier-ignore
    [box(-0.0066, 0.045, -0.029, 0.0025, 0.017, 0.013, 0.7), S.steel, HAND.serpentine],
    [box(0.0066, 0.045, -0.029, 0.0025, 0.017, 0.013, 0.7), S.steel, HAND.serpentine],
    [
      rod(
        [
          [-0.013, 0.05, -0.026],
          [0.008, 0.05, -0.026],
        ],
        0.002,
        1,
      ),
      S.steel,
      HAND.serpentine,
    ], // the screw that pinches the match
    [
      new THREE.CylinderGeometry(0.007, 0.007, 0.004, 8).rotateZ(PI / 2).translate(-0.001, 0, 0),
      S.steel,
      HAND.serpentine,
    ],
    [box(0.001, 0, -0.016, 0.018, 0.003, 0.03), S.steel, HAND.cover],
    [new THREE.CylinderGeometry(0.003, 0.003, 0.012, 6).translate(0, 0, 0), S.steel, HAND.cover],
  ],
  flintlock: () => [
    [box(LOCKSIDE, -0.001, 0.006, 0.006, 0.028, 0.14), S.steel, 11],
    ...pan(),
    [
      rod(
        [
          [0.004, 0, 0],
          [0, 0.014, -0.008],
          [0, 0.03, -0.009],
          [0, 0.042, -0.001],
        ],
        0.0048,
      ),
      S.steel,
      HAND.cock,
    ],
    [box(0, 0.043, 0.006, 0.014, 0.0045, 0.022), S.steel, HAND.cock], // the jaws, a flint in leather between them
    [box(0, 0.057, 0.005, 0.014, 0.0045, 0.02), S.steel, HAND.cock],
    [
      rod(
        [
          [0, 0.042, -0.001],
          [0, 0.072, -0.001],
        ],
        0.0028,
        1,
      ),
      S.steel,
      HAND.cock,
    ],
    [box(0, 0.05, 0.008, 0.013, 0.0075, 0.02), S.leather, HAND.cock],
    [new THREE.ConeGeometry(0.0085, 0.018, 4).rotateY(PI / 4).scale(1, 1, 0.45).rotateX(PI / 2).translate(0, 0.05, 0.024), S.linen, HAND.cock], // prettier-ignore
    [box(0.001, -0.001, -0.02, 0.018, 0.004, 0.034), S.steel, HAND.steel], // the steel and the lid of the pan in one piece
    [box(0, 0.021, -0.008, 0.016, 0.042, 0.004, -0.2), S.steel, HAND.steel],
    [rod([[LOCKSIDE - 0.004, -0.004, 0.03], [LOCKSIDE - 0.007, -0.006, 0.055], [LOCKSIDE - 0.007, 0.009, 0.062]], 0.0025), S.steel, 11], // prettier-ignore
  ],
};
const things = {
  ...locks,
  major: () => worn(flask(1.15), ...MAJOR),
  minor: () => worn(flask(0.62), ...MINOR),
  flask: () => [...inHand(flask(1.15), 1.15), string(HAND.hip, 0, 0.0035, S.leather)],
  horn: () => [...inHand(flask(0.62), 0.62), string(HAND.hip, 0, 0.0025, S.leather)],
  charge: () => [
    [turned([[0, -0.045], [0.014, -0.045], [0.015, 0.045], [0.012, 0.06], [0.012, 0.066]]), S.wood, HAND.right], // prettier-ignore
    string(HAND.breast, 1, 0.0025, S.match),
  ],
  ball: () => [[ball(0.0088, 0, 0, 0.01), S.steel, HAND.right]],
  wad: () => [[ball(0.013, 0, 0, 0.012).scale(1.2, 0.9, 1), S.linen, HAND.right]],
  // the plug bayonet: a tapering wooden handle that goes into the barrel, a foot of blade
  bayonet: () => [
    [new THREE.CylinderGeometry(0.015, 0.009, 0.1, 7).rotateX(PI / 2).translate(0, 0, -0.05), S.wood, HAND.right],
    [new THREE.BoxGeometry(0.06, 0.012, 0.012), S.brass, HAND.right],
    [
      new THREE.CylinderGeometry(0.004, 0.02, 0.32, 4)
        .scale(1, 1, 0.3)
        .rotateX(PI / 2)
        .translate(0, 0, 0.16),
      S.steel,
      HAND.right,
    ], // prettier-ignore. Not S.bayonet: that is hidden until it is fixed
  ],
  hilt: () => [
    [new THREE.CylinderGeometry(0.015, 0.009, 0.1, 7).rotateX(PI).translate(0.13, 0.09, 0.17), S.wood, 0],
    [
      new THREE.CylinderGeometry(0.018, 0.008, 0.3, 6).rotateX(0.2).rotateZ(0.2).translate(0.16, -0.11, 0.15),
      S.shoe,
      0,
    ],
  ],
  pricker: () => [[new THREE.CylinderGeometry(0.0016, 0.0016, 0.1, 4).rotateX(PI / 2).translate(0, 0, 0.035), S.steel, HAND.right]], // prettier-ignore
  // one length of match, both ends alight: "un bout entre le premier et le second doigt, et l'autre entre le troisième et le petit" (fig. 18)
  match: () => {
    const way = [HAND.left, ...HAND.loop, HAND.end],
      tip = bone => [
        [new THREE.CylinderGeometry(0.005, 0.0055, 0.034, 6).rotateX(PI / 2).translate(0, 0, 0.012), S.match, bone],
        // "un charbon dur et pointu": it burns to a hard, pointed coal (Saint-Remy)
        [new THREE.ConeGeometry(0.0052, 0.015, 6).rotateX(PI / 2).translate(0, 0, 0.036), S.ember, bone],
      ];
    return [...way.slice(1).map((b, k) => string(way[k], b, 0.005, S.match, 1)), ...tip(HAND.left), ...tip(HAND.end)];
  },
};

// Movements in which he no longer minds his match.
const DROPPED = new Set(['knockBack', 'knockFront', 'knockSide', 'riseBack', 'riseFront', 'flee', 'limp', 'armHurt', 'lieHurt', 'club'].map(n => C[n])); // prettier-ignore
const HAS = [];
for (const [name, { has }] of Object.entries(LOADING)) HAS[C[name]] = has;
const { min } = Math,
  dies = CLIPS.foot.map(c => c.name.startsWith('die'));

export class Kit {
  constructor(men, { most = KIT.most } = {}) {
    this.men = men;
    this.most = most;
    this.layers = {};
    for (const [k, make] of Object.entries(things)) this.layers[k] = men.tool(handmade(make()), most);
    // near by a thread from each coal; further off one paler wisp for both
    const thread = bone => ({ bone, high: 0.75, wide: 0.05, thick: 0.7, steps: 16 });
    this.smoke = matchSmoke(men, [thread(HAND.left), thread(HAND.end)], most, KIT.reach * 1.6);
    this.wisp = matchSmoke(men, [{ bone: HAND.left, high: 1.3, wide: 0.13, thick: 0.42, steps: 7 }], most, KIT.smoke);
  }

  /** After Men.put(), which returns q. flint: he has a fusil and no match. charges: he carries a bandolier, not flasks. steel: bayonet fixed. bare: he has thrown his arms away. match: he has one lit all the same, for his grenades. */
  put(q, { flint, charges, steel, bare, match = false }, x, z, h, clip, t, pclip, pt, blend, row, seed, dirt) {
    if (!(q < KIT.smoke * KIT.smoke)) return;
    const lit = (!flint || match) && !bare && !DROPPED.has(clip) && !dies[clip],
      near = q < KIT.reach * KIT.reach;
    if (!near && !lit) return;
    const { men, layers } = this,
      y = men.height(x, z),
      size = men.swell ? min(7, men.swell(Math.sqrt(q))) : 1,
      draw = (k, layer = layers[k]) =>
        men.pose(layer, 'musket', x, y, z, h, clip, t, pclip, pt, blend, 0, row, seed, dirt, size),
      f = t / CLIPS.foot[clip].dur;
    if (lit) draw('', near ? this.smoke : this.wisp);
    if (!near) return;
    let now = '';
    for (const [from, to, thing] of HAS[clip] ?? []) if (f >= from && f < to) now = thing;
    if (!bare) draw(flint ? 'flintlock' : 'matchlock');
    if (now) draw(now);
    if (now !== 'horn') draw('minor');
    if (!charges && now !== 'flask') draw('major');
    if (!steel && now !== 'bayonet') draw('hilt');
    if (lit) draw('match');
  }

  /** Only the lock of a musket, for one who has fallen or is falling. The numbers are those given to Men.put(), which returns q. */
  lock(q, flint, x, z, h, clip, t, pclip, pt, blend, row, seed) {
    if (!(q < KIT.reach * KIT.reach)) return;
    const { men } = this;
    men.pose(this.layers[flint ? 'flintlock' : 'matchlock'], 'musket', x, men.height(x, z), z, h, clip, t, pclip, pt, blend, 0, row, seed, 0.5, 1); // prettier-ignore
  }
}

/** What only pikemen have: the breastplate (Giffart, figs 71 to 85), and the sword when it is drawn against horse (figs 79 and 80). */
export class Harness {
  constructor(men) {
    this.men = men;
    this.plate = men.tool(handmade([[corselet(), S.steel, 1]]), 3000);
    this.sword = men.tool(handmade(ON_FOOT.sword()), 1200);
  }
  /** After Men.put(), which returns q. s: the unit, i: the man. */
  put(q, drawn, s, i, row) {
    if (q === undefined || q > HARNESS * HARNESS) return;
    const { men } = this,
      y = men.height(s.px[i], s.pz[i]),
      draw = k => men.pose(k, 'pike', s.px[i], y, s.pz[i], s.ph[i], s.clip[i], s.ct[i], s.pc[i], s.pt[i], s.bl[i], 0, row, s.seed[i], 0.3, 1); // prettier-ignore
    draw(this.plate);
    if (drawn) draw(this.sword);
  }
  /** The breastplate of one who has fallen. The numbers are those given to Men.put(), which returns q. */
  worn(q, x, z, h, clip, t, pclip, pt, blend, row, seed) {
    if (q === undefined || q > HARNESS * HARNESS) return;
    const { men } = this;
    men.pose(this.plate, 'pike', x, men.height(x, z), z, h, clip, t, pclip, pt, blend, 0, row, seed, 0.5, 1);
  }
}
const HARNESS = 160; // metres from the eye
/** Breast and back in one, from the waist to the collar. */
function corselet() {
  const N = 18,
    // height above the waist, half its breadth, half its depth in front and behind
    rows = [[-0.07, 0.205, 0.182, 0.17], [-0.02, 0.187, 0.166, 0.155], [0.12, 0.198, 0.186, 0.16], [0.24, 0.186, 0.182, 0.162], [0.35, 0.145, 0.155, 0.15], [0.43, 0.09, 0.115, 0.11]], // prettier-ignore
    P = [],
    I = [];
  for (const [y, w, front, back] of rows)
    for (let k = 0; k <= N; k++) {
      const a = (k / N) * 2 * PI;
      P.push(w * Math.sin(a), y, (Math.cos(a) > 0 ? front : back) * Math.cos(a) + 0.005);
    }
  for (let r = 0; r < rows.length - 1; r++)
    for (let k = 0; k < N; k++) {
      const a = r * (N + 1) + k,
        b = a + N + 1;
      I.push(a, a + 1, b, b, a + 1, b + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
  g.setIndex(I);
  g.computeVertexNormals();
  return g;
}
