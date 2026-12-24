// The fire of the shots: tongues of flame at pan, vent and muzzle, and the light they throw for an instant on men,
// ground and smoke. No burning grains fly about: drawn as bright dots they made every shot glitter like a star (Simon, 24 December). Measured on film of real shots (README.md): in daylight a cannon's flame fills one picture
// of 1/30 s, its root glows a little longer, and the powder in a musket's pan burns for about 0.12 s.
//
// A flame lives by the player's clock, not the battle's: at five times the speed it would otherwise fall between two pictures.
// While the battle is stopped, so is the fire.
import * as THREE from 'three';
import { cos, max, min, sin } from '../core/maths.js';

const { random } = Math; // looks only
const some = (a, b) => a + (b - a) * random();

/** Metres and seconds. Lengths for a musket and for an 8-pounder with 1.3 kg of powder; other guns by the cube root of the charge. */
export const FIRE = {
  pan: { long: 0.42, wide: 0.34, life: 0.12, light: 0.3 },
  muzzle: { long: 1.1, wide: 0.34, life: 0.07, light: 0.9 },
  cannon: { long: 5.4, wide: 2.3, life: 0.1, light: 26 },
  vent: { long: 0.95, wide: 0.3, life: 0.13, light: 1 },
  root: { long: 0.5, wide: 0.26, life: 0.24, light: 0.5 }, // what still burns in the mouth of a cannon
  grenade: { long: 0.9, wide: 0.75, life: 0.06, light: 2.2 }, // OURS: a quarter of a pound of powder in an iron ball
  charge: 1300, // grams, for the lengths above
};
const TONGUES = 900,
  LIGHTS = 8;

/** Shared with the smoke and the finished picture: x, y, z and strength of the brightest fires. */
export const lights = { value: Array.from({ length: LIGHTS }, () => new THREE.Vector4()) };
export const lit = { value: 0 };
/** GLSL: how much light of the fires falls on place p. soft: square of the size of what is lit. */
export const LIT = `uniform vec4 uFire[${LIGHTS}]; uniform int uFires;
  float firelight(vec3 p, float soft){ float s=0.; for(int k=0;k<${LIGHTS};k++){ if(k>=uFires) break; vec3 d=p-uFire[k].xyz; s+=uFire[k].w/(dot(d,d)+.35+soft); } return s; }`;

const QUAD = new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3);
const HIDDEN = `uniform sampler2D uDepth; uniform vec2 uRes,uNF; varying float vZ;
  float clear(float r){ float z=texture2D(uDepth,gl_FragCoord.xy/uRes).x; z=uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x)); return clamp((z-vZ+r)/r,0.,1.); }`;

function mesh(n, names, uniforms, vertexShader, fragmentShader) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', QUAD);
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const at = names.map(k => {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute(k, a);
    return a;
  });
  g.instanceCount = 0;
  const m = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms,
      vertexShader,
      fragmentShader,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 1; // over the smoke, which it shines through
  return { m, g, at };
}

export class Fire {
  /** scene: that of the smoke; uniforms: the smoke's, for the picture's depth. */
  constructor(scene, uniforms) {
    this.tongues = [];
    const { uDepth, uRes, uNF, uTex } = uniforms,
      u = { uDepth, uRes, uNF, uTex };
    // aA: root and length. aB: direction and width. aC: age as a share of its life, seed, heat
    this.flame = mesh(
      TONGUES,
      ['aA', 'aB', 'aC'],
      u,
      `attribute vec4 aA,aB,aC; uniform vec2 uRes; varying vec2 vP; varying vec4 vC; varying float vZ,vSide,vR;
      void main(){ vec4 mv=viewMatrix*vec4(aA.xyz+aB.xyz*aA.w*.5,1.); vec2 ax=(viewMatrix*vec4(aB.xyz,0.)).xy; float al=min(1.,length(ax)); ax=al>.01?ax/al:vec2(1.,0.);
        float px=-mv.z*2./(projectionMatrix[1][1]*uRes.y), w=max(aB.w*.5,px), l=max(mix(w,aA.w*.5,al),px); // never less than a dot, however far off
        mv.xy+=ax*position.x*l+vec2(-ax.y,ax.x)*position.y*w; vP=position.xy; vC=aC; vSide=al*al; vR=w; vZ=-mv.z; gl_Position=projectionMatrix*mv; }`,
      `uniform sampler2D uTex; varying vec2 vP; varying vec4 vC; varying float vSide,vR; ${HIDDEN}
      void main(){ float u=vP.x*.5+.5, t=vC.x, body=mix(.2,1.,smoothstep(0.,.6,u))*sqrt(max(0.,1.-pow(max(0.,u-.55)/.45,2.))), ball=sqrt(max(0.,1.-vP.x*vP.x));
        vec2 at=vec2(u*.55-t*.35,vP.y*.3)+vC.y*vec2(7.3,3.9); float n=texture2D(uTex,at).r*.65+texture2D(uTex,at*2.7).r*.35;
        float d=abs(vP.y)/max(.04,mix(ball,body,vSide)), heat=1.15-d-(n-.4)*(1.5+1.6*u)*(.7+.9*t); heat*=1.-t*t*mix(.55,1.,u); if(heat<=0.) discard;
        float a=smoothstep(0.,.55,heat)*(1.-.75*t*t)*clear(vR*.6); heat*=vC.z;
        vec3 c=mix(vec3(1.5,.3,.05),vec3(2.7,.85,.12),smoothstep(.05,.6,heat)); c=mix(c,vec3(4.6,2.7,.95),smoothstep(.65,1.25,heat)); gl_FragColor=vec4(c*a,a*.8); }`,
    );
    scene.add(this.flame.m);
  }

  begin() {
    this.tongues.length = lit.value = 0;
    this.t = this.at = undefined;
  }

  /** p: root, or a function that gives it anew; h: heading; up: sine of the climb; what: of FIRE; size: 1 as given there; t: battle time at which it bursts out. */
  tongue(p, h, up, what, size, t, glow = 1) {
    if (this.tongues.length >= TONGUES) this.tongues.shift();
    const flat = (1 - up * up) ** 0.5,
      k = size * some(0.75, 1.25);
    this.tongues.push({
      at: typeof p === 'function' ? p : null,
      p: typeof p === 'function' ? p() : p,
      d: [sin(h) * flat, up, cos(h) * flat],
      long: what.long * k,
      wide: what.wide * size * some(0.8, 1.2),
      life: what.life * some(0.85, 1.2),
      light: what.light * size * size * glow,
      seed: random(),
      t,
      age: -1,
    });
  }

  /** The priming in the pan. h: away from the lock. */
  pan(p, h, t) {
    this.tongue(p, h, some(0.6, 0.95), FIRE.pan, 1, t);
  }

  /** A musket's muzzle. */
  muzzle(p, h, t) {
    this.tongue(p, h, some(-0.04, 0.06), FIRE.muzzle, some(0.8, 1.2), t);
  }

  /** mouth(): where the mouth of the barrel is now, for the gun rolls back; vent: touch-hole; charge in grams. */
  cannon(mouth, vent, h, t, charge) {
    const p = mouth(),
      size = (charge / FIRE.charge) ** (1 / 3);
    this.tongue(vent, h, 0.99, FIRE.vent, 1, t);
    this.tongue(p, h, 0.02, FIRE.cannon, size, t);
    // shorter ones close about it make it ragged; they keep to the line of the barrel, or from the front they would stand out like the rays of a star
    for (let k = 0; k < 3; k++)
      this.tongue(p, h + some(-0.07, 0.07), some(-0.04, 0.1), FIRE.cannon, size * some(0.5, 0.8), t, 0);
    this.tongue(mouth, h, 0.05, FIRE.root, size, t);
  }

  /** A grenade bursts at p: a short ragged ball of fire. */
  burst(p, t) {
    this.tongue(p, random() * 6.28, 0.8, FIRE.grenade, 1, t);
    for (let k = 0; k < 2; k++) this.tongue(p, random() * 6.28, some(0.2, 0.7), FIRE.grenade, some(0.5, 0.75), t, 0);
  }

  /** t: battle time; eye: where one looks from. */
  frame(t, eye) {
    const now = performance.now(),
      step = min(0.05, (now - (this.at ?? now)) / 1000, max(0, t - (this.t ?? t)));
    this.at = now;
    this.t = t;
    // a first picture always shows the fire at its fullest; what fell due long ago, unseen, is dropped
    const alive = q => {
      if (q.t > t) return true;
      if (q.age < 0) q.age = t - q.t > 1.5 ? 1e9 : 0;
      else q.age += step;
      return q.age <= q.life;
    };
    const { flame } = this;
    if (!this.tongues.length) {
      flame.g.instanceCount = lit.value = 0;
      return;
    }
    this.tongues = this.tongues.filter(alive);
    let n = 0;
    const cells = new Map();
    for (const q of this.tongues) {
      if (q.age < 0) continue;
      if (q.at) q.p = q.at();
      const share = q.age / q.life,
        [a, b, c] = flame.at;
      a.array.set([...q.p, q.long * (0.85 + 0.15 * min(1, share * 4))], n * 4);
      b.array.set([...q.d, q.wide * (0.85 + 0.3 * share)], n * 4);
      c.array.set([share, q.seed, 1 - 0.35 * share, 0], n * 4);
      n++;
      if (!q.light) continue;
      // fires within a few steps of each other count as one light
      const m = q.long * 0.4,
        x = q.p[0] + q.d[0] * m,
        y = q.p[1] + q.d[1] * m,
        z = q.p[2] + q.d[2] * m,
        w = q.light * (1 - share) ** 1.5,
        key = `${Math.round(x / 3)} ${Math.round(z / 3)}`,
        g = cells.get(key);
      if (!g) cells.set(key, { x: x * w, y: y * w, z: z * w, w });
      else ((g.x += x * w), (g.y += y * w), (g.z += z * w), (g.w += w));
    }
    flame.g.instanceCount = n;
    for (const a of flame.at) a.needsUpdate = true;
    const far = g => (g.x / g.w - eye.x) ** 2 + (g.z / g.w - eye.z) ** 2 + 25,
      best = [...cells.values()].filter(g => g.w > 0.01).sort((a, b) => b.w / far(b) - a.w / far(a));
    lit.value = min(LIGHTS, best.length);
    for (let k = 0; k < lit.value; k++) {
      const { x, y, z, w } = best[k];
      lights.value[k].set(x / w, y / w, z / w, w);
    }
  }
}
