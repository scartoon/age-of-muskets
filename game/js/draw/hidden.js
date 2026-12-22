// Our own units behind smoke show through it as a faint patch on the ground, so that the player keeps a rough sense of where they
// are. By Simon's choice: a general could not have seen them. The enemy is never shown, and the smoke itself is left as it is.
import * as THREE from 'three';
import { HEIGHT_GLSL } from '../content/ground.js';
import { max, min } from '../core/maths.js';

const MOST = 200; // units
const FROM = 0.3; // how thick the smoke must be before a unit begins to show: 0 clear, 1 nothing to be seen (Sim.throughSmoke)
const FULL = 0.8;
const STRENGTH = 0.34;

export class Hidden {
  constructor(view) {
    this.view = view;
    this.on = true;
    this.side = 0; // whose units are shown
    this.wait = 0;
    this.any = false;
    this.seen = new Map(); // unit: how much of it shows, 0 to 1
    const g = new THREE.InstancedBufferGeometry(),
      flat = new THREE.PlaneGeometry(1, 1, 24, 4);
    g.setIndex(flat.index);
    g.setAttribute('position', flat.attributes.position);
    const list = n =>
      new THREE.InstancedBufferAttribute(new Float32Array(MOST * n), n).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aAt', (this.at = list(4))); // x, z, way it faces, how much shows
    g.setAttribute('aSize', (this.dims = list(2)));
    this.mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthTest: false,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: { uColour: { value: new THREE.Color(0.48, 0.68, 1) } },
        vertexShader: `attribute vec4 aAt; attribute vec2 aSize; varying vec2 vP,vS; varying float vA; ${HEIGHT_GLSL}
          void main(){ vec2 s=aSize+3.; vec2 p=position.xy*s; float c=cos(aAt.z), d=sin(aAt.z); vec2 w=aAt.xy+vec2(-c*p.x+d*p.y,d*p.x+c*p.y);
            vP=p; vS=aSize*.5; vA=aAt.w; gl_Position=projectionMatrix*viewMatrix*vec4(w.x,groundY(w)+.9,w.y,1.); }`,
        fragmentShader: `varying vec2 vP,vS; varying float vA; uniform vec3 uColour;
          void main(){ vec2 q=abs(vP)-vS; float d=length(max(q,0.))+min(max(q.x,q.y),0.); float a=1.-smoothstep(-.6,1.5,d), rim=1.-smoothstep(.0,.9,abs(d));
            gl_FragColor=vec4(uColour,vA*(a*.55+rim*.45)); }`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.scene = new THREE.Scene();
    this.scene.add(this.mesh);
  }

  begin(sim) {
    this.side = sim.player ?? 0;
    this.seen.clear();
  }

  frame(sim, real) {
    const c = this.view.cam.position;
    if ((this.wait -= real) < 0) {
      this.wait = 0.15;
      this.goal = new Map();
      if (this.on)
        for (const u of sim.units)
          if (u.side === this.side && u.count && sim.up(u))
            this.goal.set(
              u,
              max(0, min(1, (sim.throughSmoke(c.x, c.z, u.cx ?? u.x, u.cz ?? u.z) - FROM) / (FULL - FROM))),
            );
    }
    let n = 0;
    for (const u of sim.units) {
      const was = this.seen.get(u) || 0,
        now = was + ((this.goal.get(u) || 0) - was) * min(1, real * 2.5);
      this.seen.set(u, now);
      if (now < 0.02 || n >= MOST) continue;
      const W = u.sq ? u.sq.half * 2 : sim.front(u),
        D = u.sq ? W : sim.deep(u),
        x = u.sq ? u.sq.x : u.x - Math.sin(u.h) * D * 0.5,
        z = u.sq ? u.sq.z : u.z - Math.cos(u.h) * D * 0.5;
      this.at.setXYZW(n, x, z, u.sq ? u.sq.h : u.h, now * STRENGTH);
      this.dims.setXY(n++, W, D);
    }
    this.any = n > 0;
    this.mesh.geometry.instanceCount = n;
    this.at.needsUpdate = this.dims.needsUpdate = true;
  }
}
