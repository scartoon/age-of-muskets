// The land: its shape, the fields, the standing crops and grass, and what the men have trodden down.
import * as THREE from 'three';
import { cropAt, height, HEIGHT_GLSL } from '../content/ground.js';
import { PI, cos, floor, max, min, sin, sqrt } from '../core/maths.js';
import { ST } from '../sim/states.js';
import { SUN, time, wind } from './light.js';

const TREAD = 920; // side of the square, metres, in which trodden ground is kept

/** One tuft of corn or grass: seven blades a metre high. */
export function tuft() {
  const blades = [],
    idx = [];
  for (let b = 0; b < 7; b++) {
    const a = b * 2.4,
      o = blades.length / 4,
      r = b * 0.055,
      s = 1 - b * 0.06;
    for (const [side, up] of [
      [-1, 0],
      [1, 0],
      [-0.7, 0.6],
      [0.7, 0.6],
      [0, 1],
    ])
      blades.push(cos(a) * r + side * 0.017 * cos(a * 1.7), up * s, sin(a) * r + side * 0.017 * sin(a * 1.7), a);
    idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4);
  }
  const gg = new THREE.InstancedBufferGeometry();
  gg.setAttribute('position', new THREE.BufferAttribute(new Float32Array((blades.length / 4) * 3), 3));
  gg.setAttribute('aB', new THREE.Float32BufferAttribute(blades, 4));
  gg.setIndex(idx);
  gg.instanceCount = 1;
  return gg;
}

export class Ground {
  constructor(view) {
    this.view = view;
    // corn and grass flattened by the men who have stood or marched there
    this.treadN = 512;
    const tread = (this.tread = new THREE.DataTexture(new Uint8Array(512 * 512), 512, 512, THREE.RedFormat));
    tread.magFilter = tread.minFilter = THREE.LinearFilter;
    tread.needsUpdate = true;
    this.treadT = 0;
    const N = 2048,
      W = 1500,
      d = new Uint8Array(N * N * 4),
      tone = [
        [0.155, 0.165, 0.062],
        [0.41, 0.305, 0.125],
        [0.225, 0.168, 0.105],
        [0.135, 0.172, 0.066],
        [0.36, 0.29, 0.19],
      ];
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const [c, s] = cropAt(((i + 0.5) / N) * W - W / 2, ((j + 0.5) / N) * W - W / 2),
          t = tone[c],
          k = 0.86 + 0.28 * s,
          o = (j * N + i) * 4;
        for (let q = 0; q < 3; q++) d[o + q] = min(255, sqrt(t[q] * k) * 255);
        d[o + 3] = [40, 240, 8, 95, 0][c];
      }
    const crops = (this.crops = new THREE.DataTexture(d, N, N, THREE.RGBAFormat));
    crops.magFilter = crops.minFilter = THREE.LinearFilter;
    crops.wrapS = crops.wrapT = THREE.MirroredRepeatWrapping;
    crops.generateMipmaps = true;
    crops.minFilter = THREE.LinearMipmapLinearFilter;
    crops.anisotropy = 8;
    crops.needsUpdate = true;
    const g = new THREE.PlaneGeometry(3000, 3000, 340, 340);
    g.rotateX(-PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)));
    g.computeVertexNormals();
    const m = new THREE.MeshLambertMaterial();
    m.onBeforeCompile = sh => {
      sh.uniforms.uCrops = { value: crops };
      sh.uniforms.uTread = { value: this.tread };
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vW;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;');
      sh.fragmentShader = sh.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
        varying vec3 vW; uniform sampler2D uCrops,uTread; float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}`,
        )
        .replace(
          '#include <color_fragment>',
          `vec2 w=vW.xz; float d=length(vViewPosition); float n1=ns(w*.05),n2=ns(w*.6),n3=ns(w*5.),n4=ns(w*22.); vec4 cr=texture2D(uCrops,(w+vec2(n2-.5+(n3-.5)*.7,ns(w*.7+31.)-.5+(n4-.5)*.5)*1.9)/1500.+.5); vec3 c=cr.rgb*cr.rgb; float tall=smoothstep(.55,.9,cr.a); float tr=texture2D(uTread,w/920.+.5).r*step(abs(w.x),459.)*step(abs(w.y),459.);
          float near=1.-smoothstep(25.,140.,d); c*=.8+.4*n1; c*=mix(1.,.55+.9*mix(n3,n4,.5),near*.8); c*=.86+.28*n2; vec2 rw=vec2(w.x*.94+w.y*.34,-w.x*.34+w.y*.94); float row=.5+.5*sin(rw.x*4.5); c*=mix(1.,.82+.3*row,tall*(1.-smoothstep(30.,110.,d)));
          c=mix(c,c*vec3(1.18,1.02,.7),n1*.35*(1.-tall)); c*=.9+.22*ns(w*.013+7.); c=mix(c,mix(c*vec3(.86,.82,.78),vec3(.25,.19,.12),.4*n3+.15),tr*.75); diffuseColor.rgb=c;`,
        );
    };
    const q = (this.land = new THREE.Mesh(g, m));
    q.receiveShadow = true;
    view.scene.add(q);
    // standing crops and grass: tufts that follow the camera and take their height from the crop map
    const gg = tuft();
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uSide: { value: 100 },
        uEye: { value: new THREE.Vector2() },
        uCrops: { value: crops },
        uTread: { value: tread },
        uT: time,
        uWind: wind,
        uSun: { value: SUN },
        uFade: { value: 1 },
      },
      side: THREE.DoubleSide,
      vertexShader: `attribute vec4 aB; uniform float uSide,uT,uFade; uniform vec2 uEye,uWind; uniform sampler2D uCrops,uTread; varying vec3 vC; varying float vU; ${HEIGHT_GLSL}
        float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
        void main(){ float S=.36; vec2 id=vec2(mod(float(gl_InstanceID),uSide),floor(float(gl_InstanceID)/uSide))-uSide*.5+floor(uEye/S); vec2 j=vec2(h(id),h(id+7.3)); vec2 c=(id+j)*S; vec4 cr=textureLod(uCrops,c/1500.+.5,0.);
          float tall=cr.a, H=tall>.8?1.02:tall>.3?.42:tall>.1?.13:.0; float d=length(c-uEye)/(uSide*S*.5); H*=(.75+.5*h(id+3.1))*(1.-smoothstep(.45,1.,d+.3*h(id+1.7)-.15))*uFade*(1.-.8*textureLod(uTread,c/920.+.5,0.).r*(.7+.3*h(id+5.))); float a=j.x*6.28; vec2 b=vec2(aB.x*cos(a)-aB.z*sin(a),aB.x*sin(a)+aB.z*cos(a))*(tall>.8?.62:1.35);
          float sway=sin(uT*1.7+c.x*.35+c.y*.2)*.05+sin(uT*3.1+c.x*1.3)*.02; vec2 lean=(uWind*.05+sway*normalize(uWind+.001))*aB.y*aB.y*H*2.+vec2(cos(aB.w),sin(aB.w))*aB.y*aB.y*H*.16;
          vec3 p=vec3(c.x+b.x+lean.x,groundY(c)+aB.y*H-.02,c.y+b.y+lean.y); vec3 k=cr.rgb*cr.rgb; vU=aB.y; vC=k*(tall>.8?1.2:1.35)*(.78+.44*j.y); if(tall>.8) vC=mix(vC*vec3(.75,.85,.6),vC*vec3(1.25,1.12,.85),aB.y);
          gl_Position=H<.01?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: `varying vec3 vC; varying float vU; void main(){ gl_FragColor=vec4(vC*(.45+.95*vU)*vec3(1.55,1.45,1.25),1.); }`,
    });
    this.grass = new THREE.Mesh(gg, mat);
    this.grass.frustumCulled = false;
    view.scene.add(this.grass);
  }

  begin(sim) {
    this.tread.image.data.fill(0);
    for (let k = 0; k < 14; k++) {
      this.treadT = 0;
      this.trample(sim, 1);
    }
    this.treadT = 0;
  }

  quality(q) {
    this.grass.geometry.instanceCount = q.grass * q.grass;
    this.grass.material.uniforms.uSide.value = q.grass;
  }

  /** Crops and grass flattened by the men who stand or march there. */
  trample(sim, dt) {
    if ((this.treadT -= dt) > 0) return;
    this.treadT = 0.4;
    const n = this.treadN,
      a = this.tread.image.data,
      k = n / TREAD;
    for (const u of sim.units) {
      const add = u.T.mounted ? 40 : 16;
      for (let i = u.from, e = u.from + u.n0; i < e; i++) {
        if (sim.st[i] === ST.GONE) continue;
        const o = floor((sim.z[i] + TREAD / 2) * k) * n + floor((sim.x[i] + TREAD / 2) * k);
        if (o >= 0 && o < a.length && a[o] < 255) a[o] = min(255, a[o] + add);
      }
    }
    this.tread.needsUpdate = true;
  }

  /** The grass follows the camera, and only close to the ground. */
  frame(sim, real, dt) {
    this.trample(sim, dt);
    const { eye: e, cam, q } = this.view,
      near = min(1, max(0, 1.7 - e.dist / 26));
    this.grass.visible = near > 0;
    const gu = this.grass.material.uniforms;
    gu.uFade.value = min(1, near * 2);
    const fw = min(q.grass * 0.36 * 0.3, 22),
      close = e.dist < 40;
    gu.uEye.value.set(close ? cam.position.x + sin(e.yaw) * fw : e.x, close ? cam.position.z + cos(e.yaw) * fw : e.z);
  }
}
