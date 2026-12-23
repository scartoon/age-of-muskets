// The small things a musketeer handles: his match, his powder, ball and wad. They hang on bones of their own (HAND in pose.js), so a
// thing is where the hand really is, and it is drawn only while he has it: from the step of the drill at which he takes it to the
// step at which he puts it back (LOADING in load-poses.js). Only for men near the eye; further off nobody could make them out.
import * as THREE from 'three';
import { C, CLIPS } from '../content/clips.js';
import { PI } from '../core/maths.js';
import { merge } from './mesh.js';
import { LOADING } from './load-poses.js';
import { ON_FOOT } from '../regiment/shapes.js';
import { S } from './looks.js';
import { HAND } from './pose.js';

export const KIT = {
  reach: 45, // metres from the eye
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
const inHand = list => list.map(([g, slot]) => [g, slot, HAND.right]);
const MAJOR = [-0.215, -0.13, 0.03],
  MINOR = [-0.2, -0.05, 0.13]; // on the pelvis: where his hand goes for them
const things = {
  major: () => worn(flask(1.15), ...MAJOR),
  minor: () => worn(flask(0.62), ...MINOR),
  flask: () => [...inHand(flask(1.15)), string(HAND.hip, 0, 0.0035, S.leather)],
  horn: () => [...inHand(flask(0.62)), string(HAND.hip, 0, 0.0025, S.leather)],
  charge: () => [
    [turned([[0, -0.05], [0.014, -0.05], [0.015, 0.03], [0.012, 0.045], [0.012, 0.05]]), S.wood, HAND.right], // prettier-ignore
    string(HAND.breast, 1, 0.0025, S.match),
  ],
  ball: () => [[ball(0.009, 0, 0.012, 0.035), S.steel, HAND.right]],
  wad: () => [[ball(0.013, 0, 0.01, 0.035).scale(1.2, 0.9, 1), S.linen, HAND.right]],
  // the plug bayonet: a tapering wooden handle that goes into the barrel, a foot of blade
  bayonet: () => [
    [new THREE.CylinderGeometry(0.015, 0.009, 0.1, 7).rotateX(PI / 2).translate(0, 0, -0.05), S.wood, HAND.right],
    [new THREE.BoxGeometry(0.06, 0.012, 0.012), S.brass, HAND.right],
    [new THREE.CylinderGeometry(0.004, 0.02, 0.32, 4).scale(1, 1, 0.3).rotateX(PI / 2).translate(0, 0, 0.16), S.bayonet, HAND.right], // prettier-ignore
  ],
  hilt: () => [
    [new THREE.CylinderGeometry(0.015, 0.009, 0.1, 7).rotateX(PI).translate(0.13, 0.09, 0.17), S.wood, 0],
    [
      new THREE.CylinderGeometry(0.018, 0.008, 0.3, 6).rotateX(0.2).rotateZ(0.2).translate(0.16, -0.11, 0.15),
      S.shoe,
      0,
    ],
  ],
  pricker: () => [[new THREE.CylinderGeometry(0.0016, 0.0016, 0.1, 4).rotateX(PI / 2).translate(0, 0.01, 0.06), S.steel, HAND.right]], // prettier-ignore
  // one length of match, both ends alight: "un bout entre le premier et le second doigt, et l'autre entre le troisième et le petit" (fig. 18)
  match: () => {
    const way = [HAND.left, ...HAND.loop, HAND.end],
      tip = (bone, x) => [
        [new THREE.CylinderGeometry(0.006, 0.006, 0.05, 5).rotateX(PI / 2).translate(x, 0.01, 0.03), S.match, bone],
        [ball(0.0075, x, 0.01, 0.058), S.ember, bone],
      ];
    return [
      ...way.slice(1).map((b, k) => string(way[k], b, 0.0055, S.match, 2)),
      ...tip(HAND.left, 0),
      ...tip(HAND.end, 0),
    ];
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
  }

  /** After Men.put(), which returns q. flint: he has a fusil and no match. charges: he carries a bandolier, not flasks. steel: bayonet fixed. */
  put(q, { flint, charges, steel }, x, z, h, clip, t, pclip, pt, blend, row, seed, dirt) {
    if (!(q < KIT.reach * KIT.reach)) return;
    const { men, layers } = this,
      y = men.height(x, z),
      size = men.swell ? min(7, men.swell(Math.sqrt(q))) : 1,
      draw = k => men.pose(layers[k], 'musket', x, y, z, h, clip, t, pclip, pt, blend, 0, row, seed, dirt, size),
      f = t / CLIPS.foot[clip].dur;
    let now = '';
    for (const [from, to, thing] of HAS[clip] ?? []) if (f >= from && f < to) now = thing;
    if (now) draw(now);
    if (now !== 'horn') draw('minor');
    if (!charges && now !== 'flask') draw('major');
    if (!steel && now !== 'bayonet') draw('hilt');
    if (!flint && !DROPPED.has(clip) && !dies[clip]) draw('match');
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
