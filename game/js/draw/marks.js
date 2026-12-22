// Lines painted on the ground: where units stand, where they are sent, and whom they are going for. Drawn afresh every frame.
import * as THREE from 'three';
import { height } from '../content/ground.js';
import { cos, hypot, max, sin } from '../core/maths.js';

export class Marks {
  constructor(view) {
    const cap = 30000;
    this.lg = new THREE.BufferGeometry();
    this.lp = new THREE.BufferAttribute(new Float32Array(cap * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.lc = new THREE.BufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.lg.setAttribute('position', this.lp);
    this.lg.setAttribute('color', this.lc);
    this.ln = 0;
    const m = new THREE.Mesh(
      this.lg,
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
      }),
    );
    m.frustumCulled = false;
    m.renderOrder = 5;
    view.scene.add(m);
  }

  /** w: width in metres. c: colour. a: how solid. dash: broken into pieces. */
  line(ax, az, bx, bz, w, c, a, dash = 0) {
    const L = hypot(bx - ax, bz - az),
      n = max(1, Math.ceil(L / 4)),
      nx = ((-(bz - az) / (L || 1)) * w) / 2,
      nz = (((bx - ax) / (L || 1)) * w) / 2;
    for (let k = 0; k < n; k++) {
      if (dash && k % 2) continue;
      const s = k / n,
        e = (k + (dash ? 0.9 : 1)) / n,
        P = [
          [s, 1],
          [s, -1],
          [e, 1],
          [s, -1],
          [e, -1],
          [e, 1],
        ];
      if (this.ln + 6 > this.lp.count) return;
      for (const [f, g] of P) {
        const x = ax + (bx - ax) * f + nx * g,
          z = az + (bz - az) * f + nz * g;
        this.lp.setXYZ(this.ln, x, height(x, z) + 0.14, z);
        this.lc.setXYZW(this.ln++, c.r, c.g, c.b, a);
      }
    }
  }

  /** The outline of a unit d metres deep whose front, w metres wide, has its middle at x, z and faces h. */
  block(x, z, h, w, d, lw, c, a, dash, arrow) {
    const s = sin(h),
      k = cos(h),
      P = (l, b) => [x - k * l - s * b, z + s * l - k * b],
      q = [P(-w / 2, -0.9), P(w / 2, -0.9), P(w / 2, d), P(-w / 2, d)];
    for (let i = 0; i < 4; i++) this.line(...q[i], ...q[(i + 1) % 4], lw, c, a, dash);
    if (arrow) {
      const t = P(0, -7),
        l = P(-3.5, -2.5),
        r = P(3.5, -2.5);
      this.line(...l, ...t, lw, c, a);
      this.line(...r, ...t, lw, c, a);
    }
  }

  frame() {
    this.lg.setDrawRange(0, this.ln);
    if (this.ln) this.lp.needsUpdate = this.lc.needsUpdate = true;
  }

  /** After the picture is drawn: a clean slate. */
  wipe() {
    this.ln = 0;
  }
}
