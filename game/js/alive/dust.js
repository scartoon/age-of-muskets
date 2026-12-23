// Dust behind troops that march, trot and gallop. Nobody mentions it at Fleurus, and we have no account of the weather: it follows from
// thousands of hooves on ploughland and field roads on the first of July. How much of it there is, is ours. It is only something to see.
import * as THREE from 'three';
import { cos, hypot, max, min, sin } from '../core/maths.js';
import { HAZE, wind } from '../draw/light.js';

const { random } = Math;
export const DUST = {
  most: 6000, // clouds at one time
  far: 2600, // metres from the eye
  step: 7, // metres a unit moves for each row of clouds
  wide: 8, // metres of its front for each cloud
  long: 45, // metres of a column
  life: [20, 48], // seconds
  foot: 0.13, // how thick, for foot, for horse at a walk, and for each metre a second above it
  walk: 0.2,
  faster: 0.035,
  colour: [0.42, 0.325, 0.2],
};
const VERTEX = `attribute vec4 aA,aB,aC; uniform float uNow; uniform vec2 uWind; varying vec2 vQ; varying vec3 vS; varying float vA,vFar,vUp;
  void main(){
    float age=uNow-aA.w; if(age<0.||age>aC.w){ gl_Position=vec4(2.,2.,2.,1.); return; }
    float r=mix(aC.x,aC.y,1.-exp(-age*.22)), slow=(1.-exp(-age*.6))/.6;
    vec3 c=aA.xyz+aB.xyz*slow; c.xz+=uWind*.6*max(0.,age-slow); c.y+=r*.35;
    vec4 m=viewMatrix*vec4(c,1.); m.xy+=position.xy*2.*r*vec2(1.35,.8);
    vUp=(c.y-aA.y+position.y*1.6*r*viewMatrix[1][1])/r; vQ=position.xy*2.; vS=vec3(aB.w*40.,aB.w*17.,age); vFar=-m.z;
    vA=aC.z*smoothstep(0.,1.5,age)*(1.-smoothstep(aC.w*.3,aC.w,age))*smoothstep(3.,14.,vFar);
    gl_Position=projectionMatrix*m; }`;
const FRAGMENT = `varying vec2 vQ; varying vec3 vS; varying float vA,vFar,vUp; uniform float uAir; uniform vec3 uHaze,uCol;
  float h1(vec2 p){ p=fract(p*vec2(.1234,.4562)); p+=dot(p,p+45.32); return fract(p.x*p.y*91.7); }
  float n1(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y); }
  void main(){
    vec2 w=vQ*1.6+vS.xy; float n=n1(w+vS.z*.05)*.6+n1(w*2.3-vS.z*.08)*.4, d=dot(vQ,vQ);
    float a=vA*smoothstep(1.,.0,d+(n-.5)*1.1)*smoothstep(1.,.5,d)*smoothstep(-.1,.4,vUp); if(a<.004) discard;
    vec3 k=uCol*(.75+.45*clamp(.5+vQ.y*.5+(n-.5),0.,1.));
    gl_FragColor=vec4(mix(uHaze,k,exp(-uAir*uAir*vFar*vFar)),a); }`;

export class Dust {
  constructor(film) {
    this.film = film;
    const g = (this.g = new THREE.InstancedBufferGeometry()),
      flat = new THREE.PlaneGeometry(1, 1);
    g.index = flat.index;
    g.setAttribute('position', flat.attributes.position);
    this.a = ['aA', 'aB', 'aC'].map(k => {
      const b = new THREE.InstancedBufferAttribute(new Float32Array(DUST.most * 4), 4).setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(k, b);
      return b;
    });
    this.u = {
      uNow: { value: 0 },
      uWind: wind,
      uHaze: { value: HAZE },
      uAir: { value: 0 },
      uCol: { value: new THREE.Vector3(...DUST.colour) },
    };
    this.mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        uniforms: this.u,
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        transparent: true,
        depthWrite: false,
      }),
    );
    this.mesh.frustumCulled = false;
    film.scene.add(this.mesh);
    this.clear();
  }
  clear() {
    this.next = this.g.instanceCount = 0;
    this.was = new Map();
    this.last = -1e9;
  }

  frame(units, t, eye) {
    if (t < this.last || t > this.last + 60) this.clear(); // another battle, or the map lay over the field
    this.last = t;
    this.u.uNow.value = t;
    this.u.uAir.value = this.film.scene.fog.density;
    const from = this.next;
    for (const u of units) {
      if (u.type === 'gun' || u.state === 'gone') continue;
      const q = this.was.get(u);
      if (!q) {
        this.was.set(u, { x: u.x, z: u.z, t });
        continue;
      }
      const d = hypot(u.x - q.x, u.z - q.z);
      if (d < DUST.step * (hypot(u.x - eye.x, u.z - eye.z) > 1200 ? 2 : 1)) {
        if (t - q.t > 20) Object.assign(q, { x: u.x, z: u.z, t }); // it only shifts in its place
        continue;
      }
      const v = d / max(0.05, t - q.t),
        near = hypot(u.x - eye.x, u.z - eye.z);
      if (d < 200 && near < DUST.far) this.raise(u, q, t, v, near);
      Object.assign(q, { x: u.x, z: u.z, t });
    }
    if (this.next === from) return;
    this.g.instanceCount = min(this.next, DUST.most);
    for (const b of this.a) b.needsUpdate = true;
  }

  raise(u, q, t, v, near) {
    const thick = (u.type === 'foot' ? DUST.foot : DUST.walk + DUST.faster * max(0, min(v, 9) - 1.7)) * (u.men / u.men0) ** 0.5 * (1 + min(0.8, near / 1000)), // prettier-ignore
      n = max(1, Math.round(u.w / DUST.wide / (near > 1200 ? 2 : 1))),
      dx = (u.x - q.x) / (t - q.t || 1),
      dz = (u.z - q.z) / (t - q.t || 1);
    for (let k = 0; k < n; k++) {
      const f = random(),
        l = ((k + random()) / n - 0.5) * u.w,
        b = 3 + (u.trail ? random() * DUST.long : 0), // a column raises it along its whole length
        x = q.x + (u.x - q.x) * f + cos(u.h) * l - sin(u.h) * b,
        z = q.z + (u.z - q.z) * f - sin(u.h) * l - cos(u.h) * b,
        r = 1.5 + random() * 1.3,
        i = (this.next++ % DUST.most) * 4;
      this.a[0].array.set([x, this.film.height(x, z), z, q.t + (t - q.t) * f], i);
      this.a[1].array.set([dx * 0.35 + random() - 0.5, 0.25 + random() * 0.5, dz * 0.35 + random() - 0.5, random()], i);
      this.a[2].array.set([r, r * (3 + random() * 2) * (n > 1 && near > 1200 ? 1.4 : 1), thick * (0.7 + 0.6 * random()), DUST.life[0] + (DUST.life[1] - DUST.life[0]) * random()], i); // prettier-ignore
    }
  }
}
