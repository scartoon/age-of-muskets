// The baggage of each army, drawn up behind it: waggons in rows, their horses unharnessed, the drivers waiting. Where it stands is worked
// out with the battle (B.train, js/happenings.js on the map): { side, x, z, h, n, places: [[x, z, h]] }. Nobody here is counted in the battle.
import * as THREE from 'three';
import { C, CLIPS } from '../content/clips.js';
import { atan2, cos, floor, hypot, sin } from '../core/maths.js';
import { LOOKROW } from '../draw/looks.js';
import { SIZE, waggon } from './waggon.js';

export const TRAIN = {
  most: 120, // waggons drawn
  far: 3000, // metres from the eye
  run: 150, // metres: an enemy in order nearer than this, and the drivers are gone with their horses. OURS
};
const own = (i, k) => {
  const v = sin(i * 91.7 + k * 217.3) * 43758.5453;
  return v - floor(v);
};

export class Train {
  constructor(film) {
    this.film = film;
    const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    this.mesh = new THREE.InstancedMesh(waggon(), material, TRAIN.most);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    film.scene.add(this.mesh);
    this.shown = []; // people, for slip.js
    this.left = new Set();
    this.looked = -1e9;
  }

  /** The waggons are put down once, and are then as solid as a house. */
  place(all) {
    const { solid, height } = this.film,
      o = new THREE.Object3D();
    o.rotation.order = 'YXZ';
    if (this.solid) for (const e of this.solid) solid.take(e);
    this.solid = [];
    this.all = all;
    this.left.clear();
    let i = 0;
    for (const p of all ?? [])
      for (const [x, z, h] of p.places) {
        if (i >= TRAIN.most) break;
        const s = sin(h),
          c = cos(h);
        o.position.set(x, height(x, z), z);
        o.rotation.set(-atan2(height(x + s, z + c) - height(x - s, z - c), 2), h, 0);
        o.updateMatrix();
        this.mesh.setMatrixAt(i++, o.matrix);
        this.solid.push(solid.add(x, z, h, ...SIZE));
      }
    this.mesh.count = i;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  frame(all, units, t, eye) {
    if (all !== this.all) this.place(all);
    this.shown.length = 0;
    if (!all?.length) return;
    if (Math.abs(t - this.looked) > 2) {
      this.looked = t;
      for (const p of all)
        if (units.some(u => u.side !== p.side && u.state !== 'gone' && u.state !== 'broken' && hypot(u.x - p.x, u.z - p.z) < TRAIN.run + u.w / 2)) this.left.add(p); // prettier-ignore
    }
    const { men, troops } = this.film;
    for (const p of all) {
      if (this.left.has(p) || hypot(p.x - eye.x, p.z - eye.z) > troops.set.reach + 80) continue;
      const row = LOOKROW[p.side ? 'gunD' : 'gunF'];
      p.places.forEach(([x, z, h], i) => {
        const s = sin(h),
          c = cos(h),
          at = (right, on) => [x - c * right + s * on, z + s * right + c * on];
        // two horses to a waggon, tied to its tail
        for (const k of [-1, 1]) {
          const seed = own(i, k + 3),
            [X, Z] = at(k * 0.62, -3.5 - 0.3 * own(i, k + 5)),
            time = (t + seed * 40) % CLIPS.horse[C.hStand].dur;
          men.put('draft', X, Z, h + k * 0.08, C.hStand, time, C.hStand, time, 0, 0, row, seed, 0.2, p.side);
        }
        // one driver to each, sitting by the wheel or standing about
        const seed = own(i, 9) * 0.98 + 0.01,
          sits = own(i, 10) < 0.45,
          [X, Z] = sits ? at(1.25, 1.1 * own(i, 11)) : at(1.7 * (own(i, 12) - 0.5), 4.7 + own(i, 11)),
          H = sits ? h - Math.PI / 2 : h + (own(i, 13) - 0.5) * 4,
          clip = sits ? C.sits : C.gStand,
          time = (t * 0.8 + seed * 40) % CLIPS.foot[clip].dur;
        men.put('person', X, Z, H, clip, time, clip, time, 0, 0, row, seed, 0.4, p.side);
        this.shown.push(((this.people ??= new Map()).get(seed) ?? this.people.set(seed, { kind: 'waggoner', seed }).get(seed))); // prettier-ignore
        Object.assign(this.shown.at(-1), { x: X, z: Z, side: p.side, now: sits ? 'He sits by his waggon and waits' : 'He waits by his waggon and listens to the guns' }); // prettier-ignore
      });
    }
  }
}
