// The colours: one white and the rest in the regiment's own, carried in the middle of the unit. The designs are our estimates.
import * as THREE from 'three';
import { PI, atan2, cos, hypot, min, sin } from '../core/maths.js';
import { time, wind } from './light.js';

const [OUT, UP, SIDE] = [0, 1, 2].map(() => new THREE.Vector3());

// By the name the scenario gives ('colours'). count: flags carried. paint(R, x, white): R fills a rectangle on a canvas of 256 x 256.
export const FLAGS = {
  navarre: {
    count: 3,
    paint(R, x, white) {
      R(white ? '#e9e4d6' : '#8a4a26', 0, 0, 256, 256);
      R('#f0ecdf', 100, 0, 56, 256);
      R('#f0ecdf', 0, 100, 256, 56);
      if (!white) return;
      x.strokeStyle = '#cfc8b4';
      x.lineWidth = 3;
      x.strokeRect(100, -5, 56, 270);
      x.strokeRect(-5, 100, 270, 56);
    },
  },
  dutch: {
    count: 2,
    paint(R, x, white) {
      R(white ? '#e6dfcc' : '#2d4a78', 0, 0, 256, 256);
      x.strokeStyle = '#c9752c';
      x.lineWidth = 26;
      x.strokeRect(13, 13, 230, 230);
      x.fillStyle = '#c9752c';
      x.beginPath();
      x.ellipse(128, 128, 44, 50, 0, 0, 7);
      x.fill();
    },
  },
  german: {
    count: 2,
    paint(R, x, white) {
      R(white ? '#e6dfcc' : '#8a2f26', 0, 0, 256, 256);
      x.fillStyle = white ? '#8a2f26' : '#d3c9ae';
      x.beginPath();
      x.moveTo(128, 60);
      x.lineTo(196, 128);
      x.lineTo(128, 196);
      x.lineTo(60, 128);
      x.fill();
    },
  },
};

const sun = (x, c, r) => {
  x.fillStyle = c;
  x.beginPath();
  for (let k = 0; k < 32; k++)
    x.lineTo(128 + cos((k * PI) / 16) * r * (k % 2 ? 0.55 : 1), 128 + sin((k * PI) / 16) * r * (k % 2 ? 0.55 : 1));
  x.fill();
};
const standard = (cloth, device, fringe) => ({
  count: 2, // two cornets to a squadron: Rousset, in Lynn, p. 224, note 9
  size: 0.62,
  paint(R, x) {
    R(fringe, 0, 0, 256, 256);
    x.fillStyle = 'rgba(40,25,10,.35)';
    for (let k = 0; k < 256; k += 8)
      for (const a of [
        [k, 0, 3, 20],
        [k, 236, 3, 20],
        [236, k, 20, 3],
      ])
        x.fillRect(...a);
    R(cloth, 0, 20, 236, 216);
    x.strokeStyle = fringe;
    x.lineWidth = 6;
    x.strokeRect(14, 34, 208, 188);
    sun(x, device, 62);
  },
});
FLAGS.horseF = standard('#8f2230', '#d8b65a', '#d8b65a');
FLAGS.horseA = standard('#2d4a78', '#d9d2bd', '#c9752c');

export class Flags {
  /** view: { scene, height(x, z) } */
  constructor(view) {
    this.view = view;
    this.list = [];
    this.cloths = {};
  }

  begin(sim) {
    for (const f of this.list) this.view.scene.remove(f.group);
    this.list = [];
    for (const u of sim.units)
      if (u.colours)
        for (let k = 0; k < FLAGS[u.colours].count; k++) this.list.push({ ...this.make(u.colours, k), u, k });
  }

  frame() {
    for (const f of this.list) {
      const u = f.u,
        on = u.count > 0 && u.act !== 'gone' && u.act !== 'rout';
      f.group.visible = on;
      if (!on) continue;
      this.stand(f, f.k - (FLAGS[u.colours].count - 1) / 2, u.x, u.z, u.h, u.sq ? u.sq.half : u.T.rankD * 0.5);
    }
  }

  /** Puts a flag b metres behind the middle x, z of a front that faces h, and k places to its right. */
  stand(f, k, x0, z0, h, b) {
    const l = k * 2.6,
      x = x0 - cos(h) * l - sin(h) * b,
      z = z0 + sin(h) * l - cos(h) * b;
    f.group.position.set(x, this.view.height(x, z), z);
    f.cloth.rotation.y = atan2(-wind.value.y, wind.value.x);
  }

  cloth(colours, white) {
    return (this.cloths[colours + (white ? 'C' : 'O')] ??= (() => {
      const c = document.createElement('canvas');
      c.width = c.height = 256;
      const x = c.getContext('2d'),
        R = (f, ...a) => {
          x.fillStyle = f;
          x.fillRect(...a);
        };
      FLAGS[colours].paint(R, x, white);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      return t;
    })());
  }

  /** A flag for somebody to carry: hold() puts it into his hand. */
  carried(colours, k) {
    const { size = 1.9 } = FLAGS[colours],
      rides = size < 1,
      [a, b] = rides ? [-0.95, 2.05] : [-0.03, 3.2], // of the staff, from the hand of a rider, from the heel on foot
      wave = { value: 1 },
      g = new THREE.Group(),
      pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.014, 0.019, b - a, 6).translate(0, (a + b) / 2, 0),
        (this.wood ??= new THREE.MeshLambertMaterial({ color: '#6b4a2c' })),
      ),
      iron = new THREE.Mesh(
        new THREE.ConeGeometry(0.03, 0.17, 6).scale(1, 1, 0.4).translate(0, b + 0.08, 0),
        (this.gilt ??= new THREE.MeshLambertMaterial({ color: '#b8924a' })),
      ),
      cloth = new THREE.Mesh(
        new THREE.PlaneGeometry(size, size, 14, 8).translate(size / 2, b - size / 2 - 0.03, 0),
        this.silk(this.cloth(colours, k === 0), k, wave, size),
      );
    for (const m of [pole, iron, cloth]) {
      m.castShadow = true;
      g.add(m);
    }
    g.matrixAutoUpdate = false;
    this.view.scene.add(g);
    return { group: g, wave };
  }

  /** at: the place of its heel, or of the rider's hand. way: where the staff points, length 1. vx, vz: how fast it is carried. lies: 0 to 1, on the ground. */
  hold(f, at, way, vx = 0, vz = 0, lies = 0) {
    // the wind it feels, against its weight
    const x = wind.value.x - vx,
      z = wind.value.y - vz,
      v = hypot(x, z) || 1,
      k = min(1, v / 2.5) / v;
    OUT.set(x * k, -0.55 * (1 - lies), z * k).addScaledVector(way, -OUT.dot(way));
    if (OUT.lengthSq() < 1e-4) OUT.set(-way.z, 0, way.x);
    if (lies) OUT.y *= 1 - lies;
    OUT.normalize();
    f.wave.value = min(1, 0.35 + v / 4) * (1 - 0.93 * lies);
    f.group.matrix.makeBasis(OUT, UP.copy(way), SIDE.crossVectors(OUT, way)).setPosition(at);
    f.group.matrixWorldNeedsUpdate = true;
  }

  silk(map, k, wave = { value: 1 }, size = 1.75) {
    const m = new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide });
    m.onBeforeCompile = sh => {
      sh.uniforms.uT = time;
      sh.uniforms.uWave = wave;
      sh.uniforms.uFold = { value: 1.75 / size };
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uT,uWave,uFold;')
        .replace(
          '#include <begin_vertex>',
          `vec3 transformed=position; float w=position.x, q=w*uFold; transformed.z+=(sin(q*4.2-uT*5.+${k}.)*.13*w+sin(q*7.+position.y*2.-uT*7.)*.04*w)*uWave; transformed.y-=w*w*.12*uWave; transformed.x*=.94;`,
        );
    };
    return m;
  }

  /** One flag on its pole, standing by itself. colours: a name in FLAGS. k: 0 for the white one. */
  make(colours, k) {
    const cloth = this.cloth(colours, k === 0);
    const g = new THREE.Group(),
      pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.02, 3.1, 5),
        new THREE.MeshLambertMaterial({ color: '#6b4a2c' }),
      ),
      geo = new THREE.PlaneGeometry(1.75, 1.75, 14, 8);
    geo.translate(0.875, 0, 0);
    const m = this.silk(cloth, k);
    const cl = new THREE.Mesh(geo, m);
    pole.position.y = 1.75;
    cl.position.y = 2.42;
    cl.castShadow = pole.castShadow = true;
    g.add(pole, cl);
    g.rotation.order = 'YXZ';
    this.view.scene.add(g);
    return { group: g, cloth: cl };
  }
}
