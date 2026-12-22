// Houses, church and windmill.
import * as THREE from 'three';
import { height, PLACES } from '../content/ground.js';
import { PI, cos, sin } from '../core/maths.js';

const roof = (w, h, d) => {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(w / 2, 0);
  s.lineTo(0, h);
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
  g.translate(0, 0, -d / 2);
  return g;
};
/** Puts houses together into one mesh. height(x, z): the ground. house(...) adds one, box(...) any part of one, mesh() is the whole. */
export function builder(height) {
  const parts = [],
    col = (g, c) => {
      const n = g.attributes.position.count,
        a = new Float32Array(n * 3),
        k = new THREE.Color(c);
      for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3);
      g.setAttribute('color', new THREE.BufferAttribute(a, 3));
      g.deleteAttribute('uv');
      return g.index ? g.toNonIndexed() : g;
    };
  const house = (x, z, r, w, d, h, wall, rf, spire) => {
    const y = height(x, z) - 0.4,
      add = (g, c) => {
        g.rotateY(r);
        g.translate(x, y, z);
        parts.push(col(g, c));
      },
      b = new THREE.BoxGeometry(w, h, d);
    b.translate(0, h / 2, 0);
    add(b, wall);
    const t = roof(w + 0.7, w * 0.62, d + 0.6);
    t.translate(0, h, 0);
    add(t, rf);
    const ch = new THREE.BoxGeometry(0.8, 2, 0.8);
    ch.translate(w * 0.2, h + w * 0.5, d * 0.3);
    add(ch, '#7a4a3a');
    for (let k = -1; k <= 1; k++) {
      const o = new THREE.BoxGeometry(w + 0.08, 1.1, 0.9);
      o.translate(0, h * 0.5, k * d * 0.3);
      add(o, '#2b2622');
    }
    if (spire) {
      const q = new THREE.BoxGeometry(6, 19, 6);
      q.translate(0, 9.5, -d / 2 - 3);
      add(q, '#8d8577');
      const p = new THREE.ConeGeometry(4.6, 15, 4);
      p.rotateY(PI / 4);
      p.translate(0, 26.5, -d / 2 - 3);
      add(p, '#3f444c');
    }
  };
  const box = (x, z, r, w, h, d, at, c, cone = 0) => {
    const g = cone ? new THREE.ConeGeometry(w * 0.76, h, 4) : new THREE.BoxGeometry(w, h, d);
    if (cone) g.rotateY(PI / 4);
    g.translate(at[0], at[1] + h / 2, at[2]);
    g.rotateY(r);
    g.translate(x, height(x, z) - 0.4, z);
    parts.push(col(g, c));
  };
  const mesh = () => {
    const n = parts.reduce((a, g) => a + g.attributes.position.count, 0),
      G = new THREE.BufferGeometry();
    for (const k of ['position', 'normal', 'color']) {
      const a = new Float32Array(n * 3);
      let o = 0;
      for (const g of parts) {
        a.set(g.attributes[k].array, o);
        o += g.attributes[k].array.length;
      }
      G.setAttribute(k, new THREE.BufferAttribute(a, 3));
    }
    const m = new THREE.Mesh(G, new THREE.MeshLambertMaterial({ vertexColors: true }));
    m.castShadow = m.receiveShadow = true;
    return m;
  };
  return { house, box, mesh };
}

/** A post mill: { group, sails }. */
export function windmill() {
  const mill = new THREE.Group(),
    L = c => new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide }),
    body = new THREE.Mesh(new THREE.BoxGeometry(4.6, 6.5, 5), L('#6b5743')),
    rf = new THREE.Mesh(roof(5, 3, 5.6), L('#4b4034')),
    post = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 1.8, 4, 6), L('#4b4034'));
  body.position.y = 7;
  rf.position.y = 10.2;
  post.position.y = 2;
  const sails = new THREE.Group();
  sails.position.set(0, 8.6, 3);
  for (let k = 0; k < 4; k++) {
    const a = new THREE.Mesh(new THREE.BoxGeometry(0.2, 8.5, 0.15), L('#4b4034')),
      c = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 6.5), L('#cbbfa4'));
    a.position.y = 4.2;
    c.position.set(0.85, 5, 0);
    const h = new THREE.Group();
    h.add(a, c);
    h.rotation.z = (k * PI) / 2;
    sails.add(h);
  }
  mill.add(body, rf, post, sails);
  mill.rotation.y = 2.5;
  mill.traverse(o => {
    o.castShadow = true;
  });
  return { group: mill, sails };
}

export class Village {
  constructor(view) {
    const { house, mesh } = builder(height);
    let s = 3;
    const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (const [cx, cz, n, church] of PLACES.villages) {
      if (church) house(cx, cz, 0.3, 11, 24, 9, '#9a9182', '#4a4c52', 1);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.28 + R(),
          r = 28 + R() * 48;
        house(
          cx + cos(a) * r,
          cz + sin(a) * r * 0.7,
          R() * 3,
          6 + R() * 2,
          9 + R() * 7,
          3 + R(),
          ['#cfc4ab', '#b9a98b', '#a5614a', '#d8d0bd'][i % 4],
          i % 3 ? '#7d6a48' : '#7a3b2a',
        );
      }
    }
    for (const a of PLACES.farms) house(...a);
    view.scene.add(mesh());
    const { group, sails } = windmill(),
      [mx, mz] = PLACES.mill;
    this.sails = sails;
    group.position.set(mx, height(mx, mz), mz);
    view.scene.add(group);
  }

  frame(sim, real) {
    this.sails.rotation.z += real * 0.45;
  }
}
