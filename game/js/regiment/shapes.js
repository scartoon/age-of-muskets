// What the people of a regiment carry, for Men.tool(). Bones: 0 hips, 1 chest, 11 the weapon, HAND.right on foot; on horseback 0 is the
// horse's body, 12 the rider's, 15 his left forearm, 18 the thing in his right hand. Things in a hand point along +z.
// Measures: Boxel, Vertoogh van de kryghs-oeffeninge (1673), book 3: drum 1 foot 11 duim high and 5 feet 9 duim round (0.60 and 1.8 m,
// with hoops), halberd and partisan about 2.2 m with the iron (a Rhineland foot is 0.314 m); esponton 8 feet (Chandler, p. 82).
// Shapes of halberd, sash and esponton after Giffart, figs I, IX to XIII. Trumpet, kettledrums and fife: the usual form of the time, our drawing.
import * as THREE from 'three';
import { S } from '../draw/looks.js';
import { HAND } from '../draw/pose.js';

const { PI, cos, sin } = Math;
const turned = (list, n = 9) =>
    new THREE.LatheGeometry(
      list.map(([r, z]) => new THREE.Vector2(r, z)),
      n,
    ).rotateX(PI / 2), // along +z
  staff = (a, b, r = 0.016) => new THREE.CylinderGeometry(r, r, b - a, 6).rotateX(PI / 2).translate(0, 0, (a + b) / 2),
  box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
/** A band round the body: at(a) gives its middle for a from 0 to 1, wide: along the body, thick: away from it. */
function band(at, wide, thick, n = 22) {
  const P = [],
    I = [];
  for (let k = 0; k <= n; k++) {
    const [x, y, z] = at(k / n),
      l = Math.hypot(x, z) || 1;
    for (const [o, u] of [[0, -1], [1, -1], [1, 1], [0, 1]]) P.push(x + (x / l) * thick * o, y + (u * wide) / 2, z + (z / l) * thick * o); // prettier-ignore
    if (k) for (let j = 0; j < 4; j++) {
      const a = (k - 1) * 4 + j, b = (k - 1) * 4 + ((j + 1) % 4);
      I.push(a, b, a + 4, b, b + 4, a + 4);
    } // prettier-ignore
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
  g.setIndex(I);
  g.computeVertexNormals();
  return g;
}

// ---------- on foot ----------
// the drum, from the hips: its middle, and how it leans
const place = g => g.rotateZ(0.42).rotateX(0.12).translate(0.33, -0.13, 0.25),
  SHELL = 0.26,
  HALF = 0.25;
const cords = () => {
  const list = [];
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * 2 * PI,
      b = ((k + 1) / 16) * 2 * PI,
      up = k % 2 ? 1 : -1,
      p = new THREE.Vector3(cos(a) * (SHELL + 0.012), up * HALF, sin(a) * (SHELL + 0.012)),
      q = new THREE.Vector3(cos(b) * (SHELL + 0.012), -up * HALF, sin(b) * (SHELL + 0.012)),
      d = q.clone().sub(p),
      g = new THREE.CylinderGeometry(0.005, 0.005, d.length(), 3);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
    list.push([place(g.translate(...p.add(q).multiplyScalar(0.5))), S.linen, 0]);
  }
  return list;
};
const hoop = y => place(new THREE.CylinderGeometry(SHELL + 0.022, SHELL + 0.022, 0.05, 18, 1).translate(0, y, 0)),
  skin = y => place(new THREE.CylinderGeometry(SHELL + 0.006, SHELL + 0.006, 0.012, 18).translate(0, y, 0));
const stick = (bone, from = 0) => [
  [staff(from - 0.05, from + 0.34, 0.008), S.wood, bone],
  [new THREE.IcosahedronGeometry(0.014, 0).translate(0, 0, from + 0.35), S.wood, bone],
];
const SASH = () => [
  [band(a => [0.176 * sin(a * 2 * PI), 0.115 + 0.012 * cos(a * 2 * PI), 0.14 * cos(a * 2 * PI) + 0.004], 0.085, 0.022), S.cloth, 0], // prettier-ignore
  [new THREE.IcosahedronGeometry(0.04, 1).scale(1.2, 0.9, 0.7).translate(-0.03, 0.11, 0.168), S.cloth, 0],
  [box(0.065, 0.24, 0.02, -0.06, -0.02, 0.176).rotateZ(-0.08), S.cloth, 0],
  [box(0.065, 0.2, 0.02, 0.005, 0.0, 0.178).rotateZ(0.1), S.cloth, 0],
  // gorget
  [new THREE.TorusGeometry(0.075, 0.02, 5, 9, PI).rotateZ(PI).scale(1, 1, 0.4).translate(0, 0.44, 0.125), S.brass, 1],
];
export const ON_FOOT = {
  sash: SASH,
  esponton: () => [
    [staff(-1.2, 1.0), S.wood, 11],
    [turned([[0.02, 0.98], [0.02, 1.03], [0.034, 1.07], [0.03, 1.12], [0, 1.25]], 6).scale(1, 0.3, 1), S.steel, 11],
    [box(0.13, 0.016, 0.018, 0, 0, 1.03), S.steel, 11],
  ], // prettier-ignore
  halberd: () => [
    [staff(-1.17, 0.78, 0.017), S.wood, 11],
    [
      turned(
        [
          [0.021, 0.74],
          [0.021, 0.88],
          [0.012, 0.92],
          [0.012, 0.95],
          [0, 1.24],
        ],
        6,
      ),
      S.steel,
      11,
    ],
    // the pierced blade and the hook
    [box(0.1, 0.008, 0.14, 0.09, 0, 0.84), S.steel, 11],
    [box(0.03, 0.008, 0.22, 0.14, 0, 0.84), S.steel, 11],
    [box(0.12, 0.008, 0.045, -0.08, 0, 0.85), S.steel, 11],
    [box(0.03, 0.008, 0.11, -0.12, 0, 0.82), S.steel, 11],
  ],
  sword: () => [
    [staff(-0.05, 0.07, 0.013), S.leather, HAND.right],
    [box(0.1, 0.018, 0.018, 0, 0, 0.075), S.brass, HAND.right],
    [new THREE.CylinderGeometry(0.004, 0.014, 0.8, 4).rotateX(PI / 2).scale(1, 0.35, 1).translate(0, 0, 0.48), S.steel, HAND.right], // prettier-ignore
  ],
  drum: () => [
    [place(new THREE.CylinderGeometry(SHELL, SHELL, HALF * 2, 18, 1, true)), S.facing, 0],
    [hoop(HALF - 0.01), S.lace, 0],
    [hoop(-HALF + 0.01), S.lace, 0],
    [skin(HALF + 0.018), S.linen, 0],
    [skin(-HALF - 0.018), S.linen, 0],
    ...cords(),
    // the belt, from the right shoulder to the drum at the left hip
    [
      band(
        a => {
          const s = sin(a * 2 * PI),
            c = cos(a * 2 * PI);
          return [0.035 + 0.185 * s, 0.17 - 0.29 * s, 0.158 * c + 0.01];
        },
        0.055,
        0.012,
        26,
      ),
      S.leather,
      1,
    ],
  ],
  sticks: () => [...stick(HAND.right), ...stick(11)],
  fife: () => [[new THREE.CylinderGeometry(0.009, 0.009, 0.4, 7).rotateX(PI / 2).translate(0, 0, 0.19), S.wood, 11]],
  // the surgeon's case of instruments, slung at his right side
  bag: () => [
    [box(0.1, 0.2, 0.26, -0.24, -0.04, 0), S.leather, 0],
    [box(0.012, 0.13, 0.27, -0.296, 0, 0), S.shoe, 0],
  ],
};

// ---------- on horseback ----------
const kettle = x => {
  const at = g => g.translate(x, 0.42, 0.47);
  return [
    [at(new THREE.SphereGeometry(0.25, 14, 6, 0, 2 * PI, PI / 2, PI / 2).scale(1, 1.05, 1)), S.brass, 0],
    [at(new THREE.CylinderGeometry(0.258, 0.258, 0.035, 16)), S.steel, 0],
    [at(new THREE.CylinderGeometry(0.245, 0.245, 0.012, 16).translate(0, 0.018, 0)), S.linen, 0],
    // the banner hung round it, with its fringe
    [at(new THREE.CylinderGeometry(0.262, 0.285, 0.34, 16, 1, true).translate(0, -0.18, 0)), S.cloth, 0],
    [at(new THREE.CylinderGeometry(0.287, 0.292, 0.045, 16, 1, true).translate(0, -0.365, 0)), S.lace, 0],
  ];
};
export const ON_HORSE = {
  // a long tube bent twice, the banner hanging from it. The hand is near the mouthpiece
  trumpet: () => [
    [
      turned(
        [
          [0.006, -0.24],
          [0.012, -0.24],
          [0.008, -0.2],
          [0.008, 0.28],
        ],
        7,
      ),
      S.brass,
      18,
    ],
    [turned([[0.009, -0.08], [0.009, 0.3], [0.016, 0.4], [0.03, 0.45], [0.062, 0.48]], 9).translate(0, -0.07, 0), S.brass, 18], // prettier-ignore
    [new THREE.TorusGeometry(0.035, 0.008, 5, 7, PI).rotateY(-PI / 2).translate(0, -0.035, 0.28), S.brass, 18],
    [new THREE.TorusGeometry(0.035, 0.008, 5, 7, PI).rotateY(PI / 2).translate(0, -0.035, -0.08), S.brass, 18],
    [box(0.006, 0.26, 0.28, 0, -0.21, 0.12), S.cloth, 18],
    [box(0.01, 0.03, 0.29, 0, -0.345, 0.12), S.lace, 18],
  ],
  kettles: () => [
    ...kettle(0.33),
    ...kettle(-0.33),
    ...stick(18),
    // the left one goes on from his forearm
    ...stick(15).map(([g, slot, bone]) => [g.rotateX(PI / 2 - 0.25).translate(0, -0.27, 0), slot, bone]),
  ],
  // dragoons kept the drum of the foot (Chandler, p. 45), in front of the left knee
  sideDrum: () => [
    [new THREE.CylinderGeometry(0.22, 0.22, 0.36, 16, 1).rotateZ(0.3).translate(0.36, 0.34, 0.42), S.facing, 0],
    [new THREE.CylinderGeometry(0.235, 0.235, 0.04, 16).translate(0, 0.18, 0).rotateZ(0.3).translate(0.36, 0.34, 0.42), S.lace, 0], // prettier-ignore
    [new THREE.CylinderGeometry(0.235, 0.235, 0.04, 16).translate(0, -0.18, 0).rotateZ(0.3).translate(0.36, 0.34, 0.42), S.lace, 0], // prettier-ignore
    [new THREE.CylinderGeometry(0.222, 0.222, 0.01, 16).translate(0, 0.205, 0).rotateZ(0.3).translate(0.36, 0.34, 0.42), S.linen, 0], // prettier-ignore
    ...stick(18),
    ...stick(15).map(([g, slot, bone]) => [g.rotateX(PI / 2 - 0.25).translate(0, -0.27, 0), slot, bone]),
  ],
};
