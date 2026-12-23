// Woods, orchards and hedges of a whole battlefield. Trees stand in squares; a square close by is drawn leaf by leaf, others simply.
import * as THREE from 'three';
import { floor, max, min, sqrt } from '../core/maths.js';
import { leaves, tree, treePaint, treeShade } from '../draw/plants.js';

const SQUARE = 700, // metres
  NEAR = 260; // metres from the eye within which a square is drawn in full
const FULL = [tree(false, 11), tree(false, 29), tree(false, 47)],
  FAR = [tree(false, 11, 18, 2.3), tree(false, 29, 18, 2.3), tree(false, 47, 8, 2.9)];
const BUSH = 2; // the third shape is a hedge's

export class Growth {
  /** solid: Obstacles, which are told of every trunk. A hedge is low and full of gaps: men push through it. */
  constructor({ G, height }, scene, solid) {
    const leaf = leaves(),
      paint = treePaint(leaf, 1.5),
      shade = treeShade(leaf),
      squares = new Map(),
      put = (shape, x, z, wide, tall, sink = 0.1) => {
        const key = `${floor(x / SQUARE)},${floor(z / SQUARE)},${shape}`;
        if (!squares.has(key)) squares.set(key, []);
        squares.get(key).push([x, height(x, z) - sink, z, wide, tall]);
        if (shape !== BUSH) solid.add(x, z, 0, 0.3 * wide, 0.3 * wide, true);
      };
    let s = 5;
    const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
    // cover: kind on the chart, metres between trees, size
    for (const [kind, gap, size] of [
      [6, 11.5, 1.55],
      [5, 17, 0.72],
    ])
      for (let z = -G.H / 2; z < G.H / 2; z += gap)
        for (let x = -G.W / 2; x < G.W / 2; x += gap) {
          const a = x + R() * gap,
            b = z + R() * gap,
            k = size * (0.72 + R() * 0.56);
          if (G.classAt(a, b) === kind) put(R() < 0.5 ? 0 : 1, a, b, k, k * (0.9 + R() * 0.35));
        }
    for (const [x, z] of G.hedges) {
      if (R() < 0.16) {
        const k = 0.75 + R() * 0.6;
        put(R() < 0.5 ? 0 : 1, x, z, k, k);
      } else put(BUSH, x, z, 0.85 + R() * 0.45, 0.36 + R() * 0.16, 0.6);
    }
    const M = new THREE.Matrix4(),
      Q = new THREE.Quaternion(),
      Y = new THREE.Vector3(0, 1, 0),
      at = new THREE.Vector3(),
      size = new THREE.Vector3();
    this.squares = [...squares].map(([key, list]) => {
      const shape = +key.split(',')[2],
        full = new THREE.InstancedMesh(FULL[shape], paint, list.length),
        far = new THREE.InstancedMesh(FAR[shape], paint, list.length);
      list.forEach(([x, y, z, w, t], i) =>
        full.setMatrixAt(i, M.compose(at.set(x, y, z), Q.setFromAxisAngle(Y, i * 2.4), size.set(w, t, w))),
      );
      far.instanceMatrix = full.instanceMatrix;
      full.castShadow = full.receiveShadow = far.castShadow = true;
      full.customDepthMaterial = far.customDepthMaterial = shade;
      full.computeBoundingSphere();
      far.boundingSphere = full.boundingSphere;
      scene.add(full, far);
      const xs = list.map(q => q[0]),
        zs = list.map(q => q[2]);
      return { full, far, box: [min(...xs), max(...xs), min(...zs), max(...zs)] };
    });
  }

  frame(eye) {
    for (const { full, far, box } of this.squares) {
      const dx = max(box[0] - eye.x, 0, eye.x - box[1]),
        dz = max(box[2] - eye.z, 0, eye.z - box[3]);
      full.visible = sqrt(dx * dx + dz * dz + eye.y * eye.y * 0.3) < NEAR;
      far.visible = !full.visible;
    }
  }
}
