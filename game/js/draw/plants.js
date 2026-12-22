// Trees, poplars along the road, and hedges. Where they stand is in js/content/ground.js.
import * as THREE from 'three';
import { height, PLACES } from '../content/ground.js';
import { PI, abs, cos, floor, hypot, max, min, sin, sqrt } from '../core/maths.js';
import { time } from './light.js';

const { random } = Math; // looks only: the battle never depends on it

/** A spray of leaves. */
export function leaves() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  x.clearRect(0, 0, 128, 128);
  for (let i = 0; i < 90; i++) {
    const a = random() * 6.3,
      r = sqrt(random()) * 50,
      v = 130 + random() * 110;
    x.fillStyle = `rgb(${v},${v},${v})`;
    x.save();
    x.translate(64 + cos(a) * r, 64 + sin(a) * r);
    x.rotate(random() * 6);
    x.beginPath();
    x.ellipse(0, 0, 9, 4.5, 0, 0, 7);
    x.fill();
    x.restore();
  }
  return new THREE.CanvasTexture(c);
}

/** One tree. leaves: sprays of leaves, size: how large each is drawn; far-off trees do with a few large ones. */
export function tree(poplar, seed, leaves = poplar ? 90 : 130, size = 1) {
  const P = [],
    N = [],
    U = [],
    K = [],
    I = [],
    v = new THREE.Vector3();
  let sd = seed;
  const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const quad = (o, a, b, col, nrm) => {
    const k = P.length / 3;
    for (const [s, t] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      P.push(o.x + a.x * s + b.x * t, o.y + a.y * s + b.y * t, o.z + a.z * s + b.z * t);
      N.push(nrm.x, nrm.y, nrm.z);
      U.push(col < 0 ? 0.5 : (s + 1) / 2, col < 0 ? 0.5 : (t + 1) / 2);
      K.push(col < 0 ? 0 : col);
    }
    I.push(k, k + 1, k + 2, k, k + 2, k + 3);
  };
  for (let a = 0; a < 3; a++) {
    const q = (a / 3) * PI;
    quad(
      v.clone().set(0, poplar ? 2.5 : 1.7, 0),
      new THREE.Vector3(cos(q) * 0.2, 0, sin(q) * 0.2),
      new THREE.Vector3(0, poplar ? 2.5 : 1.9, 0),
      -1,
      new THREE.Vector3(cos(q + 1.5), 0.2, sin(q + 1.5)),
    );
  }
  const lobes = poplar
    ? [[0, 6.5, 0, 1.3, 5.4]]
    : Array.from({ length: 6 }, (_, k) => [
        cos(k * 1.05 + seed) * 1.7,
        4 + R() * 2.2,
        sin(k * 1.05 + seed) * 1.7,
        1.9,
        1.7,
      ]);
  for (let k = 0; k < leaves; k++) {
    const [lx, ly, lz, lr, lh] = lobes[k % lobes.length],
      u = R() * 2 - 1,
      a = R() * 6.28,
      q = sqrt(1 - u * u),
      n = new THREE.Vector3(cos(a) * q, u, sin(a) * q),
      rr = 0.7 + 0.35 * R();
    const taper = poplar ? 1 - max(0, u) * 0.55 : 1;
    const o = new THREE.Vector3(lx + n.x * lr * rr * taper, ly + n.y * lh * rr, lz + n.z * lr * rr * taper),
      s = (poplar ? 0.62 : 0.95) * size;
    const t = new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).normalize(),
      b = t.clone().cross(n).normalize();
    quad(
      o,
      t.multiplyScalar(s),
      b.multiplyScalar(s),
      0.55 + 0.45 * min(1, max(0, (o.y - 2) / 7)) * (0.8 + R() * 0.3),
      n
        .clone()
        .add(new THREE.Vector3(o.x * 0.25, 0.5, o.z * 0.25))
        .normalize(),
    );
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 1));
  g.setIndex(I);
  return g;
}

/** What trees are painted with. leaf: from leaves(). light: more than 1 for trees seen from far off,
 * whose leaves would otherwise go black as the picture of them shrinks. */
export function treePaint(leaf, light = 1) {
  const mat = new THREE.MeshLambertMaterial({ map: leaf, alphaTest: 0.45, side: THREE.DoubleSide });
  mat.onBeforeCompile = sh => {
    sh.uniforms.uT = time;
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float aK; varying float vK; varying float vR; uniform float uT;',
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvK=aK; vR=fract(instanceMatrix[3].x*.137+instanceMatrix[3].z*.071); transformed.x+=sin(uT*1.3+position.y+instanceMatrix[3].x)*.012*position.y;',
      );
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vK; varying float vR;')
      .replace(
        '#include <color_fragment>',
        'if(vK<.01) diffuseColor=vec4(.09,.065,.045,1.); else diffuseColor.rgb*=mix(vec3(.1,.17,.045),vec3(.17,.2,.05),vR)*(.35+1.1*vK)*LIGHT;'.replace(
          'LIGHT',
          light.toFixed(2),
        ),
      )
      .replace(
        '#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\nnormal=normalize(vNormal); // a spray is lit as part of the round crown, whichever side of it is seen',
      );
  };
  return mat;
}

/** The shadow of a tree has holes too. */
export const treeShade = leaf =>
  new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: leaf, alphaTest: 0.45 });

export class Plants {
  constructor(view) {
    const leaf = leaves();
    this.trees = [];
    const mat = treePaint(leaf);
    const lists = [[], [], [], []],
      put = (k, px, pz, s, sy = s) => lists[k].push([px, pz, s, sy]);
    let sd = 7;
    const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647,
      clear = (a, b) => abs(a) < 285 && abs(b) < 215;
    for (let i = 0; i < 520; i++) {
      const a = R() * 6.28,
        r = 330 + R() * R() * 900,
        px = cos(a) * r + sin(i) * 40,
        pz = sin(a) * r;
      if (!clear(px, pz)) put(i % 2, px, pz, 0.9 + R() * 0.8);
    }
    for (const [cx, cz, rx, n] of PLACES.woods)
      for (let i = 0; i < n; i++) {
        const a = R() * 6.28,
          r = sqrt(R()) * rx;
        put(i % 2, cx + cos(a) * r, cz + sin(a) * r, 1 + R() * 0.8);
      }
    for (let k = 0; k < 46; k++) {
      const z = -420 + k * 18;
      if (abs(z) > 190) put(2, 210 + 40 * sin(z * 0.008) + z * 0.12 + 6, z, 1.1 + R() * 0.3);
    }
    for (const [ax, az, bx, bz] of PLACES.hedges) {
      const L = hypot(bx - ax, bz - az);
      for (let t = 0; t < L; t += 2.3)
        put(3, ax + ((bx - ax) * t) / L + R(), az + ((bz - az) * t) / L + R(), 0.42 + R() * 0.14, 0.3 + R() * 0.1);
    }
    [tree(false, 11), tree(false, 29), tree(true, 5), tree(false, 47)].forEach((g, k) => {
      const L = lists[k].sort((a, b) => hypot(a[0], a[1]) - hypot(b[0], b[1])),
        m = new THREE.InstancedMesh(g, mat, L.length),
        M = new THREE.Matrix4(),
        Q = new THREE.Quaternion(),
        Y = new THREE.Vector3(0, 1, 0);
      L.forEach(([a, b, s, sy], i) =>
        m.setMatrixAt(
          i,
          M.compose(
            new THREE.Vector3(a, height(a, b) - (k === 3 ? 0.5 : 0.1), b),
            Q.setFromAxisAngle(Y, i * 2.4),
            new THREE.Vector3(s, sy, s),
          ),
        ),
      );
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      m.userData.full = L.length;
      m.customDepthMaterial = treeShade(leaf);
      this.trees.push(m);
      view.scene.add(m);
    });
  }

  quality(q) {
    for (const t of this.trees) t.count = floor(t.userData.full * q.trees);
  }
}
