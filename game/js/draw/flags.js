// The colours: one white and the rest in the regiment's own, carried in the middle of the unit. The designs are our estimates.
import * as THREE from 'three';
import { atan2, cos, sin } from '../core/maths.js';
import { time, wind } from './light.js';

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

  /** One flag on its pole. colours: a name in FLAGS. k: 0 for the white one. */
  make(colours, k) {
    const cloth = this.cloth(colours, k === 0);
    const g = new THREE.Group(),
      pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.02, 3.1, 5),
        new THREE.MeshLambertMaterial({ color: '#6b4a2c' }),
      ),
      geo = new THREE.PlaneGeometry(1.75, 1.75, 14, 8);
    geo.translate(0.875, 0, 0);
    const m = new THREE.MeshLambertMaterial({ map: cloth, side: THREE.DoubleSide });
    m.onBeforeCompile = sh => {
      sh.uniforms.uT = time;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uT;')
        .replace(
          '#include <begin_vertex>',
          `vec3 transformed=position; float w=position.x; transformed.z+=sin(w*4.2-uT*5.+${k}.)*.13*w+sin(w*7.+position.y*2.-uT*7.)*.04*w; transformed.y-=w*w*.12; transformed.x*=.94;`,
        );
    };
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
