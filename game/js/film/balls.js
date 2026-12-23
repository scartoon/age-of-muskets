// Cannonballs seen from the field: the ball in the air, the earth it throws up at every bounce, and the scar it leaves. Flights come from
// the map's js/shots.js. The earth and dust are the cannon thread's (cannon/js/cannon/effects.js), fitted to this picture's light.
import * as THREE from 'three';
import { Shots } from '../../../js/shots.js';
import { HAZE, SUN } from '../draw/light.js';

const { ceil, exp, floor, hypot, max, min, random, sin, cos, sqrt } = Math;
export const SEEN = {
  reach: 900, // metres from the eye within which earth is seen to fly
  dot: 0.0011, // a ball is never drawn smaller than this share of its distance, or nobody could follow it
  trail: 0.011, // seconds of its flight that the eye runs together
  fly: 1.5, // the spray of earth, larger than it really was, so that it is noticed. OURS
};
const BALLS = 200,
  CLODS = 2200,
  DUST = 500,
  SCARS = 500;

const VERTEX = `
  attribute vec4 aP; attribute vec3 aQ;   // where and when; size, a random number, share of dust
  uniform float uNow, uH; uniform vec2 uWind;
  varying float vA, vS, vFar, vSoil;
  void main() {
    float age = uNow - aP.w;
    if (age < 0. || age > 7.) { gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 0.; return; }
    float soil = step(aQ.z, 0.);            // thrown earth: darker, thicker, soon down again. Dust: hangs and drifts
    float r = aQ.x * mix(.4 + 1.3 * (1. - exp(-age * 2.4)) + .3 * age, .35 + .9 * (1. - exp(-age * 5.)), soil);
    vec3 p = aP.xyz;
    p.y += r * .3 + mix(aQ.x * .8 * (1. - exp(-age * 3.2)), max(0., aQ.x * 2.4 * age - 2.4 * age * age), soil);
    p.xz += uWind * age * .7;
    vec4 m = viewMatrix * vec4(p, 1.);
    vA = mix(aQ.z * exp(-age * .75), -aQ.z * (1. - smoothstep(.35, 1.5, age)), soil) * smoothstep(0., .03, age); vSoil = soil;
    vS = aQ.y; vFar = -m.z;
    gl_Position = projectionMatrix * m;
    gl_PointSize = min(420., 2. * r * uH * projectionMatrix[1][1] / 2. / max(.5, -m.z));
  }`;
const FRAGMENT = `
  varying float vA, vS, vFar, vSoil; uniform vec3 uHaze; uniform float uAir, uSun;
  float h(vec2 p) { return fract(sin(dot(p, vec2(12.9, 78.2))) * 43758.5); }
  float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
  void main() {
    vec2 q = gl_PointCoord * 2. - 1.;
    float a = vA * smoothstep(1., .1, dot(q, q) + (n(q * 3. + vS * 40.) * .7 + n(q * 7. + vS * 90.) * .3 - .5) * 1.1);
    if (a < .01) discard;
    vec3 c = mix(vec3(.13, .09, .045), vec3(.36, .27, .145), clamp(.5 - q.y * .45, 0., 1.)) * mix(1., .42, vSoil) * uSun;
    gl_FragColor = vec4(mix(uHaze, c, exp(-uAir * uAir * vFar * vFar)), a);
  }`;

export class Balls {
  constructor(film, shots) {
    this.film = film;
    this.shots = shots;
    this.o = new THREE.Object3D();
    this.o.rotation.order = 'YXZ';
    const many = (g, m, n) => {
      const q = new THREE.InstancedMesh(g, m, n);
      q.frustumCulled = false;
      q.count = 0;
      film.scene.add(q);
      return q;
    };
    this.balls = many(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ color: '#141312' }), BALLS);
    this.earth = many(new THREE.TetrahedronGeometry(1), new THREE.MeshLambertMaterial({ color: '#5a452d' }), CLODS);
    const ring = new THREE.CircleGeometry(1, 9).rotateX(-Math.PI / 2);
    this.scars = many(
      ring,
      new THREE.MeshLambertMaterial({
        color: '#4a3722',
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
      }),
      SCARS,
    );
    this.scars.receiveShadow = true;
    this.clods = [];
    this.marked = 0;
    const g = new THREE.BufferGeometry();
    this.p = new THREE.BufferAttribute(new Float32Array(DUST * 4).fill(-1e5), 4);
    this.q = new THREE.BufferAttribute(new Float32Array(DUST * 3), 3);
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DUST * 3), 3));
    g.setAttribute('aP', this.p);
    g.setAttribute('aQ', this.q);
    this.u = {
      uNow: { value: 0 },
      uH: { value: 800 },
      uWind: { value: new THREE.Vector2() },
      uHaze: { value: HAZE },
      uAir: { value: 0 },
      uSun: { value: 1 },
    };
    this.dust = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: this.u,
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
      }),
    );
    this.dust.frustumCulled = false;
    film.scene.add(this.dust);
    this.size = new THREE.Vector2();
    this.next = 0;
  }

  /** Once a picture, after the guns have fired. */
  frame() {
    const { film, shots, o } = this,
      { height } = film,
      eye = film.cam.position,
      now = film.B.t,
      P = [];
    if (now < (this.last ?? 0)) this.clods.length = this.marked = 0;
    this.last = now;
    let n = 0;
    for (const b of shots.list) {
      for (const m of b.marks) {
        if (m.flown || m.t > now) continue;
        m.flown = true;
        if (m.v > 25 && !(b.few && random() < 0.7)) film.troops.minds.happen(b.few ? 'bullet' : 'ball', m.x, m.z);
        if (now - m.t < 7 && hypot(m.x - eye.x, m.z - eye.z) < SEEN.reach) this.strike(m, b.few);
      }
      // those whom it is about to pass see it coming
      if (Shots.at(b, now + 0.25, P) && P[1] - height(P[0], P[2]) < 4) film.troops.minds.happen('pass', P[0], P[2]);
      if (n >= BALLS || !Shots.at(b, now, P)) continue;
      const [x, y, z, h, el, v] = P,
        k = max(b.marks[0]?.r ?? 0.05, hypot(x - eye.x, y - eye.y, z - eye.z) * SEEN.dot);
      o.position.set(x, y, z);
      o.rotation.set(-el, h, 0);
      o.scale.set(k, k, max(k, v * SEEN.trail));
      o.updateMatrix();
      this.balls.setMatrixAt(n++, o.matrix);
    }
    this.balls.count = n;
    this.balls.instanceMatrix.needsUpdate = true;
    n = 0;
    this.clods = this.clods.filter(q => now - q.t < 9);
    for (const q of this.clods) {
      const t = min(q.land, max(0, now - q.t));
      o.position.set(q.x + q.vx * t, q.y + q.vy * t - 4.905 * t * t, q.z + q.vz * t);
      if (t === q.land) o.position.y = height(o.position.x, o.position.z) + q.s * 0.3;
      o.rotation.set(t * q.spin, q.s * 90, t * 3);
      o.scale.setScalar(max(q.s, 0.0011 * hypot(q.x - eye.x, q.z - eye.z)));
      o.updateMatrix();
      this.earth.setMatrixAt(n++, o.matrix);
    }
    this.earth.count = n;
    this.earth.instanceMatrix.needsUpdate = true;
    const { u } = this;
    u.uNow.value = now % 4096;
    u.uH.value = film.r.getDrawingBufferSize(this.size).y;
    u.uWind.value.set(film.B.smoke.wind.x, film.B.smoke.wind.z);
    u.uAir.value = film.scene.fog.density;
    u.uSun.value = 0.75 + 0.5 * max(0, SUN.y);
  }

  /** Earth thrown up and forward along the way of the ball. */
  strike({ x, z, v, h, r, t }, small) {
    const { height } = this.film,
      y = height(x, z),
      big = (small ? 0.32 : min(1.25, 0.35 + v / 260) * (r / 0.05)) * SEEN.fly,
      n = small ? 5 : floor(14 + 22 * big);
    for (let k = 0; k < n && this.clods.length < CLODS; k++) {
      const a = h + (random() - 0.5) * 1.7,
        s = (1 + random() * 4.5) * big,
        vy = (2 + random() * 6) * sqrt(big),
        vx = sin(a) * s,
        vz = cos(a) * s,
        flat = (2 * vy) / 9.81,
        fall = height(x + vx * flat, z + vz * flat) - y;
      this.clods.push({
        x,
        y,
        z,
        t,
        vx,
        vy,
        vz,
        spin: 3 + random() * 9,
        s: 0.03 + random() * random() * 0.12,
        land: max(0.1, (vy + sqrt(max(0, vy * vy - 19.62 * fall))) / 9.81),
      });
    }
    for (let k = 0; k < (small ? 2 : 6); k++) {
      const i = this.next++ % DUST;
      this.p.array.set(
        [x + sin(h) * k * 0.7 * big, y + (k > 1 ? 0.5 * big : 0), z + cos(h) * k * 0.7 * big, t % 4096],
        i * 4,
      );
      this.q.array.set([big * (0.7 + random() * 0.5), random(), k % 2 ? 0.55 : -0.95], i * 3);
    }
    this.p.needsUpdate = this.q.needsUpdate = true;
    if (small) return;
    // the furrow
    const { o } = this,
      d = 1.5;
    o.position.set(x, y + 0.05, z);
    o.rotation.set(-Math.atan2(height(x + sin(h) * d, z + cos(h) * d) - y, d), h, 0);
    o.scale.set(0.15 * big, 1, (0.35 + v / 420) * big);
    o.updateMatrix();
    this.scars.setMatrixAt(this.marked++ % SCARS, o.matrix);
    this.scars.count = min(SCARS, this.marked);
    this.scars.instanceMatrix.needsUpdate = true;
  }
}
