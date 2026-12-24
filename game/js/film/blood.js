// What a hit does to a man or a horse, as one sees it: the dust knocked out of his coat, threads of cloth, a few drops of blood; of a
// cannonball a burst of blood along its way, rags, his hat and his broken musket; and the blood that soaks into the ground under those who lie.
// The stains on their coats are in js/draw/stains.js. Nothing here decides anything. Where it comes from: README.md in this folder.
//   blood.hit(b, { x, z, h, how, body })   somebody of unit b.u is struck there, by something that flies along h
//   blood.lies(b)                          once b, of troops.bodies.list, has come to lie
//   blood.set('full' | 'little' | 'none')
import * as THREE from 'three';
import { CLIPS } from '../content/clips.js';
import { HAZE, SUN } from '../draw/light.js';
import { BLOOD, LEVELS } from '../draw/stains.js';

const { PI, atan2, ceil, cos, exp, hypot, max, min, random, sin } = Math; // looks only
/** All OURS, by eye, but for the order of size: a man has five litres, and most musket wounds bleed little to the outside. */
export const SPILT = {
  near: 170, // metres from the eye within which drops and rags are seen
  far: 420, // and within which the cloud of a cannonball's hit is
  pool: { musket: [0.2, 0.44], ball: [0.36, 0.64], horse: [0.5, 0.95] }, // metres from the middle to the edge
  soaks: [35, 110], // seconds until it has spread
  dries: 1500, // seconds in which it goes from red to brown
  things: 260, // hats and broken muskets
};
const POOLS = 12000,
  G = 9.81,
  RED = [0.2, 0.011, 0.008],
  DARK = [0.11, 0.012, 0.009],
  WOOD = [0.16, 0.075, 0.03],
  LEATHER = [0.3, 0.17, 0.075];
const between = (a, b) => a + (b - a) * random();

const POOL_V = `attribute vec4 aA,aB,aC; uniform float uNow; varying vec2 vQ; varying vec4 vS; varying float vFar; varying vec3 vP;
  void main(){ float age=mod(uNow-aA.w+4096.,4096.), far=distance(aA.xyz,cameraPosition);
    if(far>420.){ gl_Position=vec4(2.,2.,2.,1.); return; }
    float r=aB.z*(aC.x>0.?.25+.75*(1.-exp(-3.*age/aC.x)):1.), c=cos(aC.w), s=sin(aC.w);
    vQ=position.xy*2.; vec2 p=vec2(vQ.x,vQ.y*aC.z)*r*1.35; p=vec2(c*p.x+s*p.y,c*p.y-s*p.x);
    vP=aA.xyz+vec3(p.x,dot(p,aB.xy)+.025+far*.0004,p.y); vec4 m=viewMatrix*vec4(vP,1.);
    vS=vec4(aB.w*57.,aC.y,exp(-age/${SPILT.dries.toFixed(1)}),r); vFar=-m.z; gl_Position=projectionMatrix*m; }`;
const POOL_F = `varying vec2 vQ; varying vec4 vS; varying float vFar; varying vec3 vP; uniform vec3 uHaze,uSunDir; uniform float uAir;
  float h1(vec2 p){ p=fract(p*vec2(.1234,.4562)); p+=dot(p,p+45.32); return fract(p.x*p.y*91.7); }
  float n1(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y); }
  void main(){ float n=n1(vQ*2.1+vS.x)*.6+n1(vQ*5.7-vS.x)*.28+n1(vP.xz*42.)*.3, d=length(vQ)*1.35+(n-.55)*.95, a=smoothstep(1.,.72,d)*vS.y;
    if(a<.02) discard;
    float thick=smoothstep(.95,.25,d); vec3 k=mix(mix(vec3(.07,.036,.02),vec3(.095,.011,.008),vS.z),mix(vec3(.03,.014,.009),vec3(.042,.005,.004),vS.z),thick);
    vec3 e=normalize(cameraPosition-vP), u=normalize(e+uSunDir); float wet=thick*vS.z*vS.z;
    k=k*1.25+vec3(1.,.95,.85)*wet*(pow(max(0.,u.y+(n-.55)*.05),260.)*.5+.02*pow(1.-e.y,3.));
    gl_FragColor=vec4(mix(uHaze,k,exp(-uAir*uAir*vFar*vFar)),a*mix(.8,.94,thick)); }`;

/** A hat with three corners, and the two halves of a musket broken at the lock. */
function shapes() {
  const paint = (g, rgb) => {
      const c = new Float32Array(g.attributes.position.count * 3);
      for (let i = 0; i < c.length; i += 3) c.set(rgb, i);
      g.setAttribute('color', new THREE.BufferAttribute(c, 3));
      return g.index ? g.toNonIndexed() : g;
    },
    join = list => {
      const g = new THREE.BufferGeometry();
      for (const k of ['position', 'normal', 'color']) {
        const all = list.map(q => q.attributes[k].array),
          a = new Float32Array(all.reduce((n, q) => n + q.length, 0));
        let at = 0;
        for (const q of all) (a.set(q, at), (at += q.length));
        g.setAttribute(k, new THREE.BufferAttribute(a, 3));
      }
      return g;
    },
    brim = new THREE.CylinderGeometry(0.19, 0.1, 0.012, 18, 2),
    p = brim.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const r = hypot(p.getX(i), p.getZ(i)),
      a = atan2(p.getX(i), p.getZ(i));
    p.setY(i, p.getY(i) + max(0, r - 0.1) * (0.55 + 0.4 * cos(3 * a)));
  }
  brim.computeVertexNormals();
  const FELT = [0.02, 0.017, 0.015],
    IRON = [0.2, 0.21, 0.22],
    wood = (l, a, b, z) => paint(new THREE.CylinderGeometry(a, b, l, 7).rotateX(PI / 2).translate(0, 0, z), WOOD);
  return {
    hat: join([paint(brim, FELT), paint(new THREE.SphereGeometry(0.1, 12, 6, 0, 2 * PI, 0, PI / 2).scale(1, 0.95, 1.1), FELT)]), // prettier-ignore
    butt: join([wood(0.34, 0.034, 0.022, -0.02), wood(0.14, 0.05, 0.036, -0.24)]),
    barrel: join([wood(0.6, 0.017, 0.024, 0.02), paint(new THREE.CylinderGeometry(0.011, 0.014, 1.02, 7).rotateX(PI / 2).translate(0, 0.018, 0.2), IRON)]), // prettier-ignore
  };
}

export class Blood {
  constructor(film) {
    this.film = film;
    const g = (this.g = new THREE.InstancedBufferGeometry()),
      flat = new THREE.PlaneGeometry(1, 1);
    g.index = flat.index;
    g.setAttribute('position', flat.attributes.position);
    this.a = ['aA', 'aB', 'aC'].map(k => {
      const b = new THREE.InstancedBufferAttribute(new Float32Array(POOLS * 4), 4).setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(k, b);
      return b;
    });
    this.u = { uNow: { value: 0 }, uHaze: { value: HAZE }, uAir: { value: 0 }, uSunDir: { value: SUN } };
    this.pools = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        uniforms: this.u,
        vertexShader: POOL_V,
        fragmentShader: POOL_F,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -5,
        polygonOffsetUnits: -5,
      }),
    );
    this.pools.frustumCulled = false;
    this.pools.renderOrder = -1;
    film.scene.add(this.pools);
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    this.things = Object.fromEntries(
      Object.entries(shapes()).map(([k, shape]) => {
        const q = new THREE.InstancedMesh(shape, m, SPILT.things);
        q.frustumCulled = false;
        q.castShadow = q.receiveShadow = true;
        film.scene.add(q);
        return [k, q];
      }),
    );
    this.o = new THREE.Object3D();
    this.M = new THREE.Matrix4();
    this.coats = film.men.dress.image;
    this.clear();
    try {
      this.set(localStorage.getItem('fleurus-blood') ?? 'full');
    } catch {
      this.set('full'); // no store in this browser
    }
  }

  clear() {
    this.n = this.g.instanceCount = 0;
    this.wrote = null;
    this.flying = [];
    for (const q of Object.values(this.things)) q.count = q.n = 0;
  }

  /** The player's choice. It is remembered. */
  set(level) {
    BLOOD.level = LEVELS.includes(level) ? level : 'full';
    this.pools.visible = BLOOD.level !== 'none';
    try {
      localStorage.setItem('fleurus-blood', BLOOD.level);
    } catch {
      // then only until the page is closed
    }
  }

  /** The colour of his coat. */
  coat(row) {
    const { data, width } = this.coats,
      o = row * width * 4;
    return [0, 1, 2].map(k => (data[o + k] / 255) ** 2);
  }

  /** One thing that flies: a drop, a rag, a splinter. It comes down on ground as high as where it started. */
  bit(x, y, z, vx, vy, vz, size, colour, { drag = 0.5, long = 1, life = 90 } = {}) {
    const { grains } = this.film.balls ?? {};
    if (!grains) return;
    const low = this.film.height(x, z);
    let land = 0.1;
    for (; land < 3; land += 0.05) {
      const q = (1 - exp(-drag * land)) / drag;
      if (y + (vy + G / drag) * q - (G * land) / drag < low + 0.01) break;
    }
    const k = between(0.75, 1.2);
    grains.put([x, y, z, this.film.B.t % 4096], [vx, vy, vz, drag], [colour[0] * k, colour[1] * k, colour[2] * k, size], [land, between(4, 18), long, land + life * between(0.6, 1)]); // prettier-ignore
    return land;
  }
  cloud(x, y, z, v, from, to, alpha, life, colour, falls = 0, drag = 4) {
    this.film.balls?.dust?.put(
      [x, y, z, this.film.B.t % 4096],
      [...v, drag],
      [from, to, alpha, life],
      [...colour, falls],
    );
  }

  /**
   * b: the fallen or walking man: { u, row, figure }. x, z: where. h: which way it flew. how: 'shot', 'steel', 'case', 'stone', 'bone' or 'ball'.
   * up: how high above the ground. v: metres a second. gone: his body, which loses its hat and musket.
   */
  hit({ row = 0, figure = 'musket' }, { x, z, h, how, up = 1.2, v = 200, arms = true }) {
    const { film } = this,
      eye = film.cam.position,
      d = hypot(x - eye.x, z - eye.z),
      ball = how === 'ball';
    if (d > (ball ? SPILT.far : SPILT.near)) return;
    const horse = figure === 'horse',
      most = { full: 1, little: 0.35, none: 0 }[BLOOD.level],
      y = film.height(x, z) + max(0.25, min(horse ? 1.7 : 1.65, up)),
      s = sin(h),
      c = cos(h),
      many = d < 60 ? 1 : d < SPILT.near ? 0.45 : 0,
      coat = horse ? [0.13, 0.06, 0.03] : this.coat(row),
      dusty = coat.map((q, i) => 0.45 * q + 0.55 * [0.42, 0.36, 0.27][i]),
      out = (wide, a, b, lift) => {
        const turn = h + between(-wide, wide) * random(),
          w = between(a, b);
        return [sin(turn) * w, between(...lift), cos(turn) * w];
      };
    if (!ball) {
      const k = how === 'case' ? 1.5 : how === 'steel' ? 0.7 : 1;
      if (how !== 'steel') {
        // his coat is full of dust: it jumps off him where the ball goes in, and behind him where it comes out
        this.cloud(x - s * 0.14, y, z - c * 0.14, [-s * 0.9, 0.3, -c * 0.9], 0.05, 0.24 * k, 0.5, 0.75, dusty);
        this.cloud(x + s * 0.16, y, z + c * 0.16, [s * 2.2, 0.3, c * 2.2], 0.05, 0.3 * k, 0.4, 0.9, dusty);
        for (let i = ceil(4 * k * many); i > 0; i--)
          this.bit(x + s * 0.15, y, z + c * 0.15, ...out(0.8, 0.8, 3, [-0.3, 1.2]), 0.008, coat, { drag: 4, long: 2.5, life: 20 }); // prettier-ignore
      }
      if (!most) return;
      this.cloud(x + s * 0.17, y, z + c * 0.17, [s * 1.6, 0.1, c * 1.6], 0.03, 0.15 * k, 0.55 * most, 0.35, RED, 1);
      for (let i = ceil(9 * k * most * many); i > 0; i--)
        this.bit(x + s * 0.16, y, z + c * 0.16, ...out(0.5, 0.6, 3.4 * k, [-0.4, 1.3]), between(0.003, 0.008), RED, { drag: 0.8, long: 1.6 }); // prettier-ignore
      return;
    }
    // a cannonball "carries away all before it" (Longmore)
    const k = (horse ? 1.35 : 1) * min(1.25, 0.45 + v / 300);
    for (let i = 0; i < 4; i++)
      this.cloud(x + s * 0.12 * i, y, z + c * 0.12 * i, [s * (1 + 2.4 * i) * k, between(0.1, 0.8), c * (1 + 2.4 * i) * k], 0.12, between(0.4, 0.75) * k, 0.45, between(0.8, 1.6), dusty); // prettier-ignore
    for (let i = ceil(12 * many); i > 0; i--)
      this.bit(x, y, z, ...out(0.9, 1.5, 9 * k, [0.2, 3.6]), between(0.014, 0.04), random() < 0.7 ? coat : [0.62, 0.57, 0.46], { drag: 2.4, long: 0.18 }); // prettier-ignore
    if (!horse)
      for (let i = ceil(6 * many); i > 0; i--)
        this.bit(x, y, z, ...out(1, 3, 10 * k, [0.5, 4]), between(0.008, 0.016), random() < 0.6 ? WOOD : LEATHER, { long: between(4, 9) }); // prettier-ignore
    if (most) {
      for (let i = 0; i < ceil(6 * most); i++)
        this.cloud(x + s * 0.1 * i, y + between(-0.1, 0.1), z + c * 0.1 * i, [s * (1.5 + 2 * i) * k, between(-0.1, 1), c * (1.5 + 2 * i) * k], 0.07, between(0.25, 0.5) * k, 0.62 * most, between(0.35, 0.8), RED, 1.2); // prettier-ignore
      for (let i = ceil(95 * k * most * many); i > 0; i--)
        this.bit(x, y + between(-0.15, 0.15), z, ...out(0.75, 1, 11 * k, [-0.6, 3.4]), 0.004 + 0.012 * random() ** 3, RED, { drag: 0.7, long: 1.7 }); // prettier-ignore
      if (most === 1)
        for (let i = ceil(7 * k * many); i > 0; i--)
          this.bit(x, y, z, ...out(0.6, 2, 8 * k, [0.2, 3]), between(0.018, 0.042), DARK, { drag: 0.3, long: between(0.8, 1.8) }); // prettier-ignore
      // what comes down lies in streaks along its way
      for (let i = ceil((horse ? 9 : 6) * most); i > 0; i--) {
        const w = between(0.5, 4.2) * k,
          a = h + between(-0.4, 0.4);
        this.pool(x + sin(a) * w, z + cos(a) * w, between(0.04, 0.12) * k, { along: a, long: between(1, 1.9), dark: 0.8 }); // prettier-ignore
      }
    }
    if (horse || !arms || !many) return;
    this.throw('hat', x, film.height(x, z) + 1.7, z, h, between(1, 3.5), between(1.5, 3.6));
    if (figure === 'musket') {
      this.throw('butt', x, y, z, h + between(-0.9, 0.9), between(2, 6), between(1, 3.4));
      this.throw('barrel', x, y, z, h + between(-0.9, 0.9), between(1.5, 5), between(1, 3));
    }
  }

  throw(kind, x, y, z, h, v, up) {
    const q = this.things[kind],
      i = q.n++ % SPILT.things;
    q.count = min(q.n, SPILT.things);
    this.flying = this.flying.filter(f => f.q !== q || f.i !== i);
    this.flying.push({ q, i, kind, x, y, z, vx: sin(h) * v, vy: up, vz: cos(h) * v, a: random() * 6, b: h, w: between(5, 13) }); // prettier-ignore
  }

  /** Blood on the ground. wide: metres. soaks: seconds in which it spreads, 0 if it is there at once. */
  pool(x, z, wide, { along = random() * 6.3, long = between(0.75, 1.3), dark = 1, soaks = 0, age = 0 } = {}) {
    const { height } = this.film,
      i = this.n++ % POOLS,
      e = 0.4;
    this.a[0].array.set([x, height(x, z), z, (this.film.B.t - age + 4096) % 4096], i * 4);
    this.a[1].array.set([(height(x + e, z) - height(x - e, z)) / (2 * e), (height(x, z + e) - height(x, z - e)) / (2 * e), wide, random()], i * 4); // prettier-ignore
    this.a[2].array.set([soaks, dark, long, along], i * 4);
    if (!this.wrote) this.wrote = [i, i];
    else this.wrote = i < this.wrote[1] ? [0, POOLS - 1] : [this.wrote[0], i];
  }

  /** Under one who has come to lie: at the wound. born: when he was hit. */
  lies(b) {
    const horse = b.figure === 'horse',
      { t } = this.film.B,
      { dur } = CLIPS[horse ? 'horse' : 'foot'][b.clip],
      bone = horse ? (b.where === 'neck' ? 1 : b.where === 'quarters' ? 3 : 0) : { head: 2, chest: 1, belly: 0, leg: 9, arm: 3, legGone: 10, armGone: 4, torn: 1 }[b.where] ?? 1; // prettier-ignore
    this.film.men.bear();
    const at = this.film.men.bone(horse ? 'horse' : 'musket', bone, b.x, b.z, b.h, b.clip, dur, b.clip, dur, 0, b.seed, this.M).elements, // prettier-ignore
      [a, z] = SPILT.pool[horse ? 'horse' : b.by === 'ball' ? 'ball' : 'musket'],
      little = b.where === 'arm' ? 0.6 : b.where === 'belly' ? 0.75 : 1;
    this.pool(at[12] + between(-0.2, 0.2), at[14] + between(-0.2, 0.2), (a + (z - a) * random() ** 1.6) * little, {
      soaks: between(...SPILT.soaks),
      age: max(0, t - b.born),
    });
  }

  frame(dt) {
    const { film, u } = this,
      { t } = film.B;
    if (t < (this.last ?? 0)) this.clear();
    this.last = t;
    u.uNow.value = t % 4096;
    u.uAir.value = film.scene.fog.density;
    if (this.wrote) {
      const [a, b] = this.wrote;
      for (const q of this.a) {
        q.clearUpdateRanges();
        q.addUpdateRange(a * 4, (b - a + 1) * 4);
        q.needsUpdate = true;
      }
      this.g.instanceCount = min(this.n, POOLS);
      this.wrote = null;
    }
    if (!(dt > 0) || !this.flying.length) return;
    const { o } = this;
    this.flying = this.flying.filter(f => {
      let left = min(dt, 4),
        lies = false;
      for (; left > 0 && !lies; left -= 0.03) {
        const s = min(0.03, left);
        f.vy -= G * s;
        f.x += f.vx * s;
        f.y += f.vy * s;
        f.z += f.vz * s;
        f.a += f.w * s;
        const low = film.height(f.x, f.z) + (f.kind === 'hat' ? 0.02 : 0.03);
        if (f.y > low) continue;
        f.y = low;
        if (f.vy < -1.6) Object.assign(f, { vy: -f.vy * 0.22, vx: f.vx * 0.4, vz: f.vz * 0.4, w: f.w * 0.5 });
        else lies = true;
      }
      const flat = f.kind === 'hat' ? (sin(f.a) > 0 ? 0.12 : PI + 0.12) : 0.03;
      o.position.set(f.x, f.y + (lies && f.kind === 'hat' && flat > 1 ? 0.09 : 0), f.z);
      o.rotation.set(lies ? flat : f.a, f.b + (lies ? 0 : f.a * 0.2), 0, 'YXZ');
      o.updateMatrix();
      f.q.setMatrixAt(f.i, o.matrix);
      f.q.instanceMatrix.needsUpdate = true;
      return !lies;
    });
  }
}
