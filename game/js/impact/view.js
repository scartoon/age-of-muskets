// What a collision throws up: dust, torn earth and crops, weapons struck from men's hands, and a tremor in the ground.
//
//   new ImpactView(view)        once
//   begin()                     at the start of each battle
//   event(e, sim)               true if the event was one of ours to draw; 'impact' events still belong to the sound as well
//   frame(sim)                  each frame, after the camera is placed and before anything is drawn
import * as THREE from 'three';
import { height } from '../content/ground.js';

const { sin, cos, min, max, hypot, random, exp, PI, sqrt } = Math;
const DUST = 420,
  CLODS = 500,
  ARMS = 260;

export const SHAKE = {
  most: 0.07, // metres the eye is moved at most; 0 turns it off
  reach: 45, // metres from which blows are felt
  fade: 5, // how fast it dies away, per second
};
const HANG = 7; // seconds a clod lies about
const LIE = 60; // seconds a lost weapon stays on the ground if its man does not take it up

const VERTEX = `
  attribute vec4 aP; attribute vec4 aQ;   // where and when; size, a random number, the way it was going
  uniform float uNow, uH; uniform vec2 uWind;
  varying float vA, vS;
  void main() {
    float age = uNow - aP.w;
    if (age < 0. || age > 5.) { gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 0.; return; }
    float go = 1. - exp(-age * 2.5), r = aQ.x * (.3 + 1.3 * go + .22 * age);
    vec3 p = aP.xyz;
    p.y += r * .5 + aQ.x * .5 * go;
    p.xz += aQ.zw * go * .4 + uWind * age * .6;
    vec4 m = viewMatrix * vec4(p, 1.);
    vA = .2 * exp(-age * 1.0) * smoothstep(0., .08, age) * smoothstep(.8, 4., -m.z);
    vS = aQ.y;
    gl_Position = projectionMatrix * m;
    gl_PointSize = min(360., r * uH * projectionMatrix[1][1] / max(.5, -m.z));
  }`;
const FRAGMENT = `
  varying float vA, vS;
  float h(vec2 p) { return fract(sin(dot(p, vec2(12.9, 78.2))) * 43758.5); }
  float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
  void main() {
    vec2 q = gl_PointCoord * 2. - 1.;
    float a = vA * smoothstep(1., .1, dot(q, q) + (n(q * 2.5 + vS * 40.) - .5) * 1.1);
    if (a < .01) discard;
    gl_FragColor = vec4(mix(vec3(.3, .24, .16), vec3(.56, .47, .33), .5 - q.y * .4), a);
  }`;

function weapon(pike) {
  const parts = pike
    ? [
        [0.034, 0.034, 4.4, 0, '#5a3a22'],
        [0.05, 0.02, 0.25, 2.3, '#80858a'],
      ]
    : [
        [0.045, 0.07, 1.1, -0.2, '#5a3a22'],
        [0.03, 0.03, 1.12, 0.22, '#80858a'],
        [0.05, 0.12, 0.26, -0.66, '#5a3a22'],
      ];
  const P = [],
    N = [],
    K = [],
    c = new THREE.Color();
  for (const [w, h, l, z, colour] of parts) {
    const g = new THREE.BoxGeometry(w, h, l).toNonIndexed();
    g.translate(0, 0, z);
    P.push(...g.attributes.position.array);
    N.push(...g.attributes.normal.array);
    c.set(colour);
    for (let k = 0; k < g.attributes.position.count; k++) K.push(c.r, c.g, c.b);
  }
  const g = new THREE.BufferGeometry();
  for (const [name, a] of [
    ['position', P],
    ['normal', N],
    ['color', K],
  ])
    g.setAttribute(name, new THREE.Float32BufferAttribute(a, 3));
  return g;
}

export class ImpactView {
  constructor(view) {
    this.v = view;
    this.on = { impact: e => this.event(e, this.sim), dropped: e => this.event(e, this.sim) };
    this.o = new THREE.Object3D();
    this.o.rotation.order = 'YXZ';
    this.size = new THREE.Vector2();
    const many = (g, m, n) => {
      const q = new THREE.InstancedMesh(g, m, n);
      q.count = 0;
      q.frustumCulled = false;
      q.castShadow = true;
      view.scene.add(q);
      return q;
    };
    this.clodMesh = many(new THREE.TetrahedronGeometry(1), new THREE.MeshLambertMaterial({ color: '#5a452d' }), CLODS);
    const wood = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.arms = [many(weapon(false), wood, ARMS), many(weapon(true), wood, ARMS)];
    const g = new THREE.BufferGeometry();
    this.p = new THREE.BufferAttribute(new Float32Array(DUST * 4).fill(-99), 4);
    this.q = new THREE.BufferAttribute(new Float32Array(DUST * 4), 4);
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DUST * 3), 3));
    g.setAttribute('aP', this.p);
    g.setAttribute('aQ', this.q);
    const uniforms = { uNow: { value: 0 }, uH: { value: 800 }, uWind: { value: new THREE.Vector2() } };
    this.dust = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms,
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
      }),
    );
    this.dust.frustumCulled = false;
    view.scene.add(this.dust);
    this.begin();
  }
  begin(sim) {
    this.sim = sim;
    this.clods = [];
    this.lost = [];
    this.at = 0;
    this.shake = 0;
    this.last = 0;
    this.p.array.fill(-99);
    this.p.needsUpdate = true;
  }

  event(e, sim) {
    if (e.k === 'dropped') {
      if (this.lost.length > ARMS * 1.5) this.lost.shift();
      const r = random;
      this.lost.push({
        i: e.i,
        t: sim.t,
        x: e.x,
        z: e.z,
        y: height(e.x, e.z) + 1.15,
        h: e.h,
        vx: e.vx * (0.5 + r() * 0.5) + r() - 0.5,
        vz: e.vz * (0.5 + r() * 0.5) + r() - 0.5,
        vy: 0.8 + r() * 1.8,
        spin: (r() - 0.5) * 9,
        turn: (r() - 0.5) * 5,
        pike: e.pike ? 1 : 0,
      });
      return true;
    }
    if (e.k !== 'impact') return false;
    const c = this.v.cam.position,
      away = hypot(e.x - c.x, e.z - c.z),
      heavy = min(1, e.force / 2500);
    this.shake = min(
      1,
      this.shake + (e.kind === 'man-man' ? 0.02 : 0.05 + 0.5 * heavy) * max(0, 1 - away / SHAKE.reach) ** 2,
    );
    if (e.kind === 'man-man' || away > 420) return true;
    const y = height(e.x, e.z),
      vx = sim.impacts.vx[e.i] || 0,
      vz = sim.impacts.vz[e.i] || 0;
    if (e.kind === 'check' && random() < 0.6) return true;
    const puffs = e.kind === 'horse-fall' ? 4 : 1,
      size = e.kind === 'horse-man' ? 0.7 : e.kind === 'check' ? 0.6 : e.kind === 'horse-fall' ? 1.5 : 1.1;
    for (let k = 0; k < puffs; k++) {
      const i = this.at++ % DUST;
      this.p.array.set([e.x + vx * k * 0.1, y, e.z + vz * k * 0.1, sim.t + k * 0.12], i * 4);
      this.q.array.set([size * (0.7 + random() * 0.6), random(), vx, vz], i * 4);
    }
    this.p.needsUpdate = this.q.needsUpdate = true;
    if (away > 120) return true;
    const n = e.kind === 'horse-fall' ? 14 : e.kind === 'check' ? 3 : 4;
    for (let k = 0; k < n && this.clods.length < CLODS; k++) {
      this.clods.push({
        x: e.x,
        y,
        z: e.z,
        t: sim.t,
        vx: vx * 0.4 * random() + (random() - 0.5) * 2,
        vz: vz * 0.4 * random() + (random() - 0.5) * 2,
        vy: 1 + random() * 2.6,
        s: 0.012 + random() * 0.035,
      });
    }
    return true;
  }

  frame(sim) {
    const now = sim.t - (1 - this.v.alpha) / 30,
      dt = max(0, now - this.last),
      cam = this.v.cam,
      o = this.o;
    this.last = now;
    // The ground trembles under half a tonne of horse; the eye is moved by a few centimetres and no more.
    this.shake *= exp(-dt * SHAKE.fade);
    if (dt && this.shake > 0.01) {
      const a = SHAKE.most * this.shake;
      cam.position.y += a * (sin(now * 71) * 0.6 + sin(now * 113 + 1) * 0.4);
      cam.position.x += a * 0.5 * sin(now * 89 + 2);
      cam.updateMatrixWorld();
    }
    let n = 0;
    this.clods = this.clods.filter(q => now - q.t < HANG);
    for (const q of this.clods) {
      const land = (q.vy + sqrt(q.vy * q.vy + 1)) / 9.8,
        t = min(land, max(0, now - q.t)),
        x = q.x + q.vx * t,
        z = q.z + q.vz * t;
      o.position.set(x, max(height(x, z) + q.s * 0.3, q.y + q.vy * t - 4.9 * t * t), z);
      o.rotation.set(t * q.vx * 3, q.s * 90, t * 5);
      o.scale.setScalar(q.s);
      o.updateMatrix();
      this.clodMesh.setMatrixAt(n++, o.matrix);
    }
    this.clodMesh.count = n;
    if (n) this.clodMesh.instanceMatrix.needsUpdate = true;
    this.weapons(sim, now);
    const u = this.dust.material.uniforms;
    u.uNow.value = now;
    u.uH.value = this.v.r.getDrawingBufferSize(this.size).y;
    u.uWind.value.set(sim.wind.x, sim.wind.z);
  }
  // A weapon flies, turns over, falls flat, and lies there until its man gets up with it in his hands again.
  weapons(sim, now) {
    const o = this.o,
      n = [0, 0];
    o.scale.setScalar(1);
    this.lost = this.lost.filter(q => now - q.t < LIE && sim.noArm[q.i] === 1);
    for (const q of this.lost) {
      if (n[q.pike] >= ARMS) continue;
      const end = (q.vy + sqrt(q.vy * q.vy + 2 * 9.8 * 1.1)) / 9.8,
        t = min(end, max(0, now - q.t)),
        left = 1 - t / end,
        x = q.x + q.vx * t,
        z = q.z + q.vz * t;
      const ground = height(x, z) + 0.05;
      o.position.set(x, max(ground, q.y + q.vy * t - 4.9 * t * t), z);
      const pitch = -0.9 + q.spin * t,
        flat = Math.round((-0.9 + q.spin * end) / PI) * PI;
      o.rotation.set(left > 0.35 ? pitch : flat + (pitch - flat) * (left / 0.35), q.h + q.turn * t, 0);
      o.updateMatrix();
      this.arms[q.pike].setMatrixAt(n[q.pike]++, o.matrix);
    }
    this.arms.forEach((m, k) => {
      m.count = n[k];
      if (n[k]) m.instanceMatrix.needsUpdate = true;
    });
  }
}
