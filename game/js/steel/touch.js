// Where a blow arrives: which place on the weapon touches which part of the other man, and where the striker must stand for it. The places
// come from the movements as they are drawn (Men.bone), so a movement can be changed without changing anything here.
import * as THREE from 'three';
import { C } from '../content/clips.js';
import { atan2, hypot } from '../core/maths.js';
import { HAND } from '../draw/pose.js';
import { LANDS } from './clips.js';

// a place on a weapon: its bone, and how far along and across
const BAYONET = [11, 0, 0, 1.5],
  BUTT = [11, 0, -0.07, -0.38],
  POINT = [HAND.right, 0, 0, 0.88],
  EDGE = [HAND.right, 0, 0, 0.7],
  BLADE = 18, // the rider's sword
  RIDES_POINT = [BLADE, 0, 0, 0.94],
  RIDES_EDGE = [BLADE, 0, 0, 0.72];
/** Parts of a body: bone, its middle, and how far that is from the skin. */
const FOOT = { chest: [1, 0, 0.3, 0, 0.16], head: [2, 0, 0.12, 0.02, 0.12], belly: [0, 0, 0.1, 0, 0.17] },
  RIDER = { chest: [12, 0, 0.38, 0, 0.16], head: [13, 0, 0.12, 0.02, 0.12], belly: [12, 0, 0.12, 0, 0.17] },
  HORSE = { flank: [0, 0, 0, 0.25, 0.3] };
/** [the place that touches, the part, how deep it goes if it goes home] */
const FOOT_BLOWS = {
    [C.thrust]: [BAYONET, 'chest', 0.1],
    [C.thrustHigh]: [BAYONET, 'head', 0.06],
    [C.thrustLow]: [BAYONET, 'belly', 0.1],
    [C.thrustUp]: [BAYONET, 'chest', 0.08],
    [C.stabDown]: [BAYONET, 'chest', 0.1],
    [C.buttStroke]: [BUTT, 'head', 0.02],
    [C.swordThrust]: [POINT, 'chest', 0.12],
    [C.swordCut]: [EDGE, 'head', 0.03],
    [C.clubSide]: [BUTT, 'head', 0.06],
    [C.club]: [BUTT, 'head', 0.06],
  },
  HORSE_BLOWS = {
    [C.hCut]: [RIDES_EDGE, 'head', 0.03],
    [C.hBackCut]: [RIDES_EDGE, 'head', 0.03],
    [C.hThrust]: [RIDES_POINT, 'chest', 0.12],
    [C.hCutLeft]: [RIDES_EDGE, 'head', 0.03],
    [C.hCutDown]: [RIDES_EDGE, 'head', 0.03],
    [C.hRearCut]: [RIDES_EDGE, 'head', 0.03],
  };
// what a man on foot can reach of a rider: his thigh and hip, and the horse
const UPWARDS = {
  ...FOOT_BLOWS,
  [C.thrust]: [BAYONET, 'flank', 0.12],
  [C.swordThrust]: [POINT, 'flank', 0.12],
  [C.clubSide]: [BUTT, 'belly', 0.02],
};
/** The blow 'clip' of a man on foot (or of a rider) at a man on foot (or at a rider). */
export const blow = (foot, clip, atFoot) => (foot ? (atFoot ? FOOT_BLOWS : UPWARDS) : HORSE_BLOWS)[clip];
export const radius = part => (part === 'head' ? 0.12 : part === 'flank' ? 0.3 : 0.165);

const M = new THREE.Matrix4(),
  V = new THREE.Vector3(),
  NOBODY = [0, 0, 0, 0];

export class Touch {
  constructor(men) {
    this.men = men;
  }

  /** A place on a bone of man i, on the field, as he stands now. The vector is used again at the next call. */
  at(s, i, [bone, x, y, z]) {
    const { men } = this,
      { mind } = men;
    men.mind = NOBODY; // how he bears himself changes nothing worth counting
    men.bone(s.foot ? 'musket' : 'horse', bone, s.px[i], s.pz[i], s.ph[i], s.clip[i], s.ct[i], s.pc[i], s.pt[i], s.bl[i], s.seed[i], M); // prettier-ignore
    men.mind = mind;
    return V.set(x, y, z).applyMatrix4(M);
  }

  /** The middle of a part of man j: { x, y, z, r }. */
  part(o, j, name) {
    const p = (o.foot ? FOOT : (RIDER[name] && RIDER) || HORSE)[name],
      v = this.at(o, j, p);
    return { x: v.x, y: v.y, z: v.z, r: p[4] };
  }

  /** Where the weapon of man i is when this blow arrives, seen from the place where he stands: to his left, up, ahead. */
  reach(s, i, clip) {
    const { men } = this,
      { mind } = men,
      at = (s.foot ? LANDS_FOOT : LANDS_HORSE)[clip],
      [bone, x, y, z] = blow(s.foot, clip, true)[0];
    men.mind = NOBODY;
    men.bone(s.foot ? 'musket' : 'horse', bone, 0, 0, 0, clip, at, clip, at, 0, s.seed[i], M);
    men.mind = mind;
    V.set(x, y, z).applyMatrix4(M);
    return { x: V.x, y: V.y - men.height(0, 0), z: V.z };
  }
}
const LANDS_FOOT = {},
  LANDS_HORSE = {};
for (const [name, t] of Object.entries(LANDS)) (name[0] === 'h' ? LANDS_HORSE : LANDS_FOOT)[C[name]] = t;

/**
 * He strikes from this far off, turned this far aside from the straight line, so that the place p (from reach()) touches a body of radius r,
 * 'deep' metres inside the skin.
 */
export function stand(p, r, deep) {
  const l = hypot(p.x, p.z),
    z = p.z + ((r - deep) * p.z) / l,
    x = p.x + ((r - deep) * p.x) / l;
  return { gap: hypot(x, z), aside: atan2(x, z) };
}
