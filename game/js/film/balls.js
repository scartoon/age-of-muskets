// Cannonballs seen from the field: the ball in the air with the streak the eye makes of it, earth and dust wherever it strikes, the ball that
// rolls and lies still, and the scars it leaves. Where every ball goes, whom it hits and what ground it strikes is settled in the map's
// js/shots.js and js/soil.js; nothing here decides anything. Everything that flies is reckoned by the graphics card from the moment it left the ground.
//   const balls = new Balls(film, B.flights)
//   balls.from(u, i, x, y, z)     gun i of battery u is seen to go off, with its muzzle there: its ball starts from that place
//   balls.frame()                 once a picture, after the guns have fired
import * as THREE from 'three';
import { Shots } from '../../../js/shots.js';
import { HAZE, SUN } from '../draw/light.js';

const { PI, abs, ceil, cos, exp, floor, hypot, max, min, random, sin, sqrt } = Math;
/** All OURS: nobody measured what a cannonball throws up. Set by eye. */
export const SEEN = {
  reach: 1100, // metres from the eye within which earth is seen to fly
  near: 160, // and within which every crumb is
  dot: 0.0004, // a ball is never drawn smaller than this share of its distance, or nobody could follow it
  trail: 0.03, // seconds of its way that the eye runs together; as long as from one picture to the next when the clock runs faster
  shade: [0.011, 0.62], // the mark on the ground right under a ball, to show how high it flies: its breadth as a share of its distance, and how dark
  high: 1.35, // how high and wide the earth goes, against what looks right for a ball of four kilograms
  lies: 90, // seconds for which clods lie about before they sink into the ground
};
const BALLS = 260,
  GRAINS = 14000,
  DUST = 900,
  SCARS = 12000, // enough for every ball of a battle: they stay to the end
  G = 9.81;
const between = (a, b) => a + (b - a) * random();
const COLOURS = {
  straw: [0.6, 0.45, 0.17],
  leaf: [0.13, 0.17, 0.06],
  sod: [0.1, 0.115, 0.045],
  stone: [0.33, 0.3, 0.25],
  drop: [0.6, 0.66, 0.68],
};

/** Things that are drawn many times and written one after another into a ring. */
class Ring {
  constructor(shape, names, most) {
    const g = (this.g = new THREE.InstancedBufferGeometry());
    g.index = shape.index;
    for (const k of ['position', 'normal', 'uv']) if (shape.attributes[k]) g.setAttribute(k, shape.attributes[k]);
    this.a = names.map(n => {
      const b = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(n, b);
      return b;
    });
    this.most = most;
    this.clear();
  }
  clear() {
    this.next = this.g.instanceCount = 0;
    this.wrote = null;
  }
  put(...rows) {
    const i = this.next % this.most;
    this.next++;
    rows.forEach((r, k) => this.a[k].array.set(r, i * 4));
    if (!this.wrote) this.wrote = [i, i];
    else this.wrote = i < this.wrote[1] ? [0, this.most - 1] : [this.wrote[0], i];
  }
  send() {
    if (!this.wrote) return;
    const [a, b] = this.wrote;
    for (const q of this.a) {
      q.clearUpdateRanges();
      q.addUpdateRange(a * 4, (b - a + 1) * 4);
      q.needsUpdate = true;
    }
    this.g.instanceCount = min(this.next, this.most);
    this.wrote = null;
  }
}

/** A clod: a ball with its corners pushed in and out. */
function lump() {
  const g = new THREE.IcosahedronGeometry(1, 0),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)],
      k = 0.72 + 0.5 * abs(sin(x * 7.1 + y * 3.3 + z * 5.7));
    p.setXYZ(i, x * k, y * k, z * k);
  }
  g.computeVertexNormals();
  return g;
}

const NOISE = `float h1(vec2 p){ p=fract(p*vec2(.1234,.4562)); p+=dot(p,p+45.32); return fract(p.x*p.y*91.7); }
  float n1(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y); }`;
const AIR = 'uniform vec3 uHaze; uniform float uAir;';

// thrown with a speed, slowed by the air, and still from the moment it comes down
const GRAIN_V = `attribute vec4 aA,aB,aC,aD; uniform float uNow; uniform vec3 uSunDir; varying vec3 vC; varying float vFar;
  void main(){
    float age=uNow-aA.w; if(age<0.||age>aD.w){ gl_Position=vec4(2.,2.,2.,1.); return; }
    float t=min(age,aD.x), k=aB.w, e=(1.-exp(-k*t))/k;
    vec3 c=aA.xyz+vec3(aB.x*e,(aB.y+${G}/k)*e-${G}*t/k,aB.z*e);
    float far=distance(c,cameraPosition), s=max(aC.w,far*.0011)*smoothstep(aD.w,aD.w*.8,age), a=aD.y*t+aA.x*9.7, b=aA.z*7.3+a*.37;
    mat3 r=mat3(cos(a),sin(a),0.,-sin(a),cos(a),0.,0.,0.,1.)*mat3(1.,0.,0.,0.,cos(b),sin(b),0.,-sin(b),cos(b));
    if(age>aD.x&&abs(aD.z-1.)>.5) r=mat3(cos(a),0.,sin(a),0.,1.,0.,-sin(a),0.,cos(a))*mat3(0.,1.,0.,1.,0.,0.,0.,0.,1.); // what is long or flat lies down
    vec3 q=r*(position*s*vec3(1.,aD.z,1.)), n=normalize(r*(normal/vec3(1.,aD.z,1.)));
    vC=aC.rgb*(.5+1.5*max(0.,dot(n,uSunDir)));
    vec4 m=viewMatrix*vec4(c+q,1.); vFar=-m.z; gl_Position=projectionMatrix*m; }`;
const GRAIN_F = `varying vec3 vC; varying float vFar; ${AIR} void main(){ gl_FragColor=vec4(mix(uHaze,vC,exp(-uAir*uAir*vFar*vFar)),1.); }`;

// a parcel of dust or of fine earth: shoots out, is stopped by the air, swells, thins and drifts away
const DUST_V = `attribute vec4 aA,aB,aC,aD; uniform float uNow; uniform vec2 uWind; varying vec2 vQ; varying vec4 vC; varying vec3 vS; varying float vFar,vUp;
  void main(){
    float age=uNow-aA.w; if(age<0.||age>aC.w){ gl_Position=vec4(2.,2.,2.,1.); return; }
    float k=aB.w, e=(1.-exp(-k*age))/k, g=1.-exp(-age*2.2), r=mix(aC.x,aC.y,g)*(1.+.09*age);
    vec3 c=aA.xyz+vec3(aB.x*e,max(aB.y*e-aD.w*age*age,-r*.3),aB.z*e); c.xz+=uWind*.75*(age-(1.-exp(-age*1.5))/1.5); c.y+=r*.3;
    vec4 m=viewMatrix*vec4(c,1.); m.xy+=position.xy*2.*r;
    vUp=c.y-aA.y+position.y*2.*r*viewMatrix[1][1]; vQ=position.xy*2.; vS=vec3(aA.x*3.7+aA.w,aA.z*5.1,age);
    float thin=(aC.x*aC.x+.15)/(r*r+.15); vC=vec4(aD.rgb,aC.z*mix(1.,thin,.45)*smoothstep(0.,.04,age)*(1.-smoothstep(aC.w*.35,aC.w,age)));
    vFar=-m.z; gl_Position=projectionMatrix*m; }`;
const DUST_F = `varying vec2 vQ; varying vec4 vC; varying vec3 vS; varying float vFar,vUp; uniform float uSun; ${AIR} ${NOISE}
  void main(){
    float a1=vS.x, c=cos(a1), s=sin(a1); vec2 q=mat2(c,s,-s,c)*vQ, w=q*1.7+vS.xy;
    float n=n1(w)*.5+n1(w*2.3+vS.z*.3)*.3+n1(w*5.1-vS.z*.2)*.2, d=dot(vQ,vQ);
    float a=vC.a*smoothstep(1.,.1,d+(n-.5)*1.5)*smoothstep(1.,.45,d)*smoothstep(-.05,.45,vUp); if(a<.006) discard;
    vec3 k=vC.rgb*(.62+.5*clamp(.5+vQ.y*.5+(n-.5)*1.1,0.,1.))*uSun;
    gl_FragColor=vec4(mix(uHaze,k,exp(-uAir*uAir*vFar*vFar)),a); }`;

const STREAK_V = `attribute vec4 aA,aB; varying vec2 vQ; varying float vFar,vA;
  void main(){ vec4 a=viewMatrix*vec4(aA.xyz,1.), b=viewMatrix*vec4(aB.xyz,1.); if(a.z>-.3||b.z>-.3){ gl_Position=vec4(2.,2.,2.,1.); return; }
    vec2 d=a.xy/-a.z-b.xy/-b.z; float l=length(d); d=l>1e-6?d/l:vec2(0.,1.); vec4 m=mix(b,a,uv.y); m.xy+=vec2(-d.y,d.x)*position.x*2.*aA.w; vQ=vec2(position.x*2.,uv.y); vA=aB.w; vFar=-m.z; gl_Position=projectionMatrix*m; }`;
const STREAK_F = `varying vec2 vQ; varying float vFar,vA; ${AIR} void main(){ float a=vA*vQ.y*vQ.y*(1.-vQ.x*vQ.x); gl_FragColor=vec4(mix(uHaze,vec3(.03,.028,.025),exp(-uAir*uAir*vFar*vFar)),a); }`;

// a soft dark spot with a pale rim, in the slope of the ground: dark shows on corn and dust, pale on grass
const SHADE_V = `attribute vec4 aA,aB; varying vec2 vQ; varying float vFar,vA;
  void main(){ vQ=position.xy*2.; vec2 p=vQ*aA.w; vec4 m=viewMatrix*vec4(aA.xyz+vec3(p.x,dot(p,aB.xy),p.y),1.); vA=aB.z; vFar=-m.z; gl_Position=projectionMatrix*m; }`;
const SHADE_F = `varying vec2 vQ; varying float vFar,vA; ${AIR} void main(){ float r=length(vQ), core=smoothstep(.62,.2,r), rim=smoothstep(.3,.65,r)*smoothstep(1.,.6,r); gl_FragColor=vec4(mix(vec3(.02,.018,.014),vec3(.95,.86,.62),rim/(core+rim+.001)),vA*max(core,rim*.5)*exp(-uAir*uAir*vFar*vFar)); }`;

export class Balls {
  constructor(film, shots) {
    this.film = film;
    this.shots = shots;
    this.u = {
      uNow: { value: 0 },
      uWind: { value: new THREE.Vector2() },
      uHaze: { value: HAZE },
      uAir: { value: 0 },
      uSun: { value: 1 },
      uSunDir: { value: SUN },
    };
    const add = m => {
        m.frustumCulled = false;
        film.scene.add(m);
        return m;
      },
      ring = (shape, names, most, vertexShader, fragmentShader, more) => {
        const r = new Ring(shape, names, most);
        r.mesh = add(
          new THREE.Mesh(r.g, new THREE.ShaderMaterial({ uniforms: this.u, vertexShader, fragmentShader, ...more })),
        );
        return r;
      },
      soft = { transparent: true, depthWrite: false },
      flat = new THREE.PlaneGeometry(1, 1);
    this.grains = ring(lump(), ['aA', 'aB', 'aC', 'aD'], GRAINS, GRAIN_V, GRAIN_F);
    this.dust = ring(flat, ['aA', 'aB', 'aC', 'aD'], DUST, DUST_V, DUST_F, soft);
    this.streaks = ring(flat, ['aA', 'aB'], BALLS, STREAK_V, STREAK_F, soft);
    this.shades = ring(flat, ['aA', 'aB'], BALLS, SHADE_V, SHADE_F, {
      ...soft,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -6,
      polygonOffsetUnits: -6,
    });
    this.balls = add(new THREE.InstancedMesh(iron(), new THREE.MeshLambertMaterial({ vertexColors: true }), BALLS));
    this.balls.castShadow = true;
    this.scars = this.furrows(add);
    this.o = new THREE.Object3D();
    this.o.rotation.order = 'YXZ';
    this.rolled = new WeakMap(); // ball: when it raises dust again
    this.clear();
  }

  clear() {
    for (const r of [this.grains, this.dust, this.streaks, this.shades]) r.clear();
    this.scars.count = this.marked = this.known = 0;
    for (const m of this.shots.scars ?? []) m.drawn = false;
  }

  /** Scars in the ground, in the light and shadow of the ground itself. */
  furrows(add) {
    const m = new THREE.MeshLambertMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });
    m.onBeforeCompile = s => {
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vQ;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ=vec3(uv*2.-1.,instanceMatrix[3].x);');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vQ; ${NOISE}`)
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
        float n=n1(vQ.xy*vec2(3.,5.)+vQ.z)*.6+n1(vQ.xy*vec2(9.,14.)-vQ.z)*.4, d=length(vec2(vQ.x*1.05,vQ.y))+(n-.5)*.55;
        float deep=smoothstep(.55,.2,abs(vQ.x)*1.5+max(0.,abs(vQ.y)-.55)*1.6+(n-.5)*.3), rim=smoothstep(.35,.6,d)*(1.-smoothstep(.7,.95,d));
        diffuseColor.rgb*=mix(1.05,.38,deep)+.45*rim*n; diffuseColor.a=(1.-smoothstep(.62,.95,d))*.95;`,
        );
    };
    const g = new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), // its length along z
      q = add(new THREE.InstancedMesh(g, m, SCARS));
    q.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(SCARS * 3), 3);
    q.receiveShadow = true;
    q.renderOrder = -1;
    return q;
  }

  from(u, i, x, y, z) {
    const b = this.shots.list.findLast(q => q.u === u && q.i === i);
    if (b?.P) b.off = [x - b.P[1], y - (b.P[2] - this.drop()), z - b.P[3]];
  }
  /** The map's heights are metres above the sea, the picture's are not: so much is the difference. */
  drop() {
    return (this.sea ??= this.shots.height(0, 0) - this.film.height(0, 0));
  }

  frame() {
    const { film, shots, o, u } = this,
      eye = film.cam.position,
      now = film.B.t,
      sea = this.drop(),
      { minds } = film.troops;
    if (now < (this.last ?? 0)) this.clear();
    const dt = min(0.5, now - (this.last ?? now));
    this.last = now;
    u.uNow.value = now % 4096;
    u.uWind.value.set(film.B.smoke.wind.x, film.B.smoke.wind.z);
    u.uAir.value = film.scene.fog.density;
    u.uSun.value = 0.75 + 0.5 * max(0, SUN.y);

    let n = 0;
    const P = [],
      Q = [],
      put = (x, y, z, r, spin, h) => {
        if (n >= BALLS) return;
        o.position.set(x, y, z);
        o.rotation.set(spin, h, 0);
        o.scale.setScalar(max(r, hypot(x - eye.x, y - eye.y, z - eye.z) * SEEN.dot));
        o.updateMatrix();
        this.balls.setMatrixAt(n++, o.matrix);
      };
    // what fell while nobody looked
    for (const old = shots.scars ?? []; this.known < old.length; this.known++) {
      const m = old[this.known];
      if (!m.drawn) this.furrow(m);
      m.drawn = true;
    }
    this.streaks.clear();
    this.shades.clear();
    const trail = max(SEEN.trail, min(0.25, dt));
    for (const b of shots.list) {
      for (const m of b.marks) {
        if (m.t > now) break;
        if (m.drawn) continue;
        m.drawn = true;
        if (m.v > 25 && m.kind !== 'roll' && now - m.t < 6 && !(b.few && random() < 0.7))
          minds?.happen(b.few ? 'bullet' : 'ball', m.x, m.z); // men near by duck
        if (now - m.t < 6 && hypot(m.x - eye.x, m.z - eye.z) < SEEN.reach) this.strike(m);
        else this.furrow(m);
      }
      if (Shots.at(b, now + 0.25, P) && P[1] - sea - film.height(P[0], P[2]) < 4) minds?.happen('pass', P[0], P[2]);
      if (!Shots.at(b, now, P)) continue;
      const [x, y, z, h, , v] = P,
        k = b.off ? exp(-(now - b.t) * 7) : 0,
        [ox, oy, oz] = b.off ?? [0, 0, 0],
        Y = y - sea;
      put(x + ox * k, Y + oy * k, z + oz * k, b.r, (b.spin = (b.spin ?? 0) + (v * dt) / b.r), h);
      if (v > 25 && Shots.at(b, max(b.t, now - trail), Q)) {
        const d = hypot(x - eye.x, Y - eye.y, z - eye.z);
        this.streaks.put(
          [x + ox * k, Y + oy * k, z + oz * k, max(b.r * 0.9, d * SEEN.dot * 0.9)],
          [Q[0] + ox * k, Q[1] - sea + oy * k, Q[2] + oz * k, min(0.75, v / 220)],
        );
      }
      this.shade(x + ox * k, Y + oy * k, z + oz * k, b.r, eye);
      if (dt > 0) this.roll(b, now, sea, eye);
    }
    for (const b of shots.lying)
      if (hypot(b.x - eye.x, b.z - eye.z) < 260) put(b.x, film.height(b.x, b.z) + b.r * 0.55, b.z, b.r, b.t, b.x);
    this.balls.count = n;
    this.balls.instanceMatrix.needsUpdate = true;
    for (const r of [this.grains, this.dust, this.streaks, this.shades]) r.send();
  }

  /** The mark right under a ball, on the ground as it is drawn, or on the ears where corn stands: wider and fainter the higher the ball. */
  shade(x, y, z, r, eye) {
    const { height } = this.film,
      g = height(x, z),
      { tall } = this.shots.soil(x, z),
      up = max(0, y - g),
      d = hypot(x - eye.x, g - eye.y, z - eye.z),
      size = max(r * 2.2, d * SEEN.shade[0]) * (1 + min(1, up / 25));
    if (this.shades.next < BALLS)
      this.shades.put(
        [x, g + 0.04 + (tall > 1 && up > tall ? tall * 0.85 : 0), z, size],
        [
          (height(x + 1, z) - height(x - 1, z)) / 2,
          (height(x, z + 1) - height(x, z - 1)) / 2,
          SEEN.shade[1] * (1 - 0.4 * min(1, up / 25)),
          0,
        ],
      );
  }

  /** One crumb, clod, straw or drop. long: its length against its breadth; less than 1 is flat. */
  grain(x, y, z, t, vx, vy, vz, size, colour, { drag = 0.35, long = 1, life = SEEN.lies } = {}) {
    const { height } = this.film;
    // when does it come down?
    let land = 0.05;
    const e = s => (1 - exp(-drag * s)) / drag;
    for (let s = 0.08; s < 5; s += 0.08) {
      land = s;
      const q = e(s),
        Y = y + (vy + G / drag) * q - (G * s) / drag;
      if (vy - G * s < 0 && Y < height(x + vx * q, z + vz * q) + size * min(1, long) * 0.4) break;
    }
    const k = between(0.75, 1.25);
    this.grains.put(
      [x, y, z, t % 4096],
      [vx, vy, vz, drag],
      [colour[0] * k, colour[1] * k, colour[2] * k, size],
      [land, between(3, 16), long, land + life * between(0.6, 1)],
    );
  }
  /** A parcel of dust. from, to: its breadth as it starts and as it hangs. falls: fine earth comes down again. */
  cloud(x, y, z, t, vx, vy, vz, from, to, alpha, life, colour, falls = 0, drag = 2.6) {
    this.dust.put([x, y, z, t % 4096], [vx, vy, vz, drag], [from, to, alpha, life], [...colour, falls]);
  }

  /** The ball strikes. Earth goes forward and up along its way, most of it in a fan; dust stays behind and drifts. */
  strike(m) {
    const { x, z, h, v, t, soil: S, kind } = m,
      eye = this.film.cam.position,
      d = hypot(x - eye.x, z - eye.z),
      y = this.film.height(x, z) + max(0, m.up),
      many = d < SEEN.near ? 1 : d < 400 ? 0.45 : 0.18,
      s = sin(h),
      c = cos(h);
    if (m.few) return this.patter(m, y, many);
    if (kind === 'roll') return;
    const wall = kind === 'wall' || kind === 'tree',
      k = this.force(m),
      way = wall ? -0.35 : kind === 'bury' ? 0.15 : 1, // which way it is thrown, and how far forward
      n = ceil(420 * S.dirt * k * many),
      over = S.tall > 1 && !wall ? 1.3 : 1, // what does not come up above the corn is not seen
      out = (a, up, speed) => [
        sin(h + a) * cos(up) * speed * way,
        sin(up) * speed * over,
        cos(h + a) * cos(up) * speed * way,
      ];
    for (let i = 0; i < n; i++) {
      const [vx, vy, vz] = out(
          between(-1, 1) * between(0.15, 0.9),
          between(0.45, 1.4),
          k * between(1, 9) * between(0.4, 1),
        ),
        size = 0.009 + 0.012 * random() + 0.045 * random() ** 12 * k + (many < 1 ? 0.012 : 0),
        on = between(-0.3, 0.7) * k;
      this.grain(x + s * on, y + 0.04, z + c * on, t, vx, vy, vz, size, S.clod);
    }
    // what grows or lies there
    const bits = {
      straw: [70, 0.006, 26, 3.2],
      leaf: [36, 0.012, 7, 2.6],
      sod: [9, 0.06, 0.45, 0.4],
      stone: [14, 0.022, 0.8, 0.25],
      drop: [150, 0.014, 1.6, 0.5],
    }[S.bits];
    if (bits) {
      const [most, size, long, drag] = bits,
        water = S.bits === 'drop';
      for (let i = ceil(most * k * (S.bits === 'sod' ? 1 : many)); i > 0; i--) {
        const [vx, vy, vz] = out(
            between(-1.2, 1.2),
            water ? between(1, 1.5) : between(0.4, 1.4),
            k * between(2, water ? 11 : 9),
          ),
          on = between(-0.6, 1.2) * k;
        this.grain(
          x + s * on,
          y + (S.bits === 'straw' ? between(0.1, S.tall) : 0.05),
          z + c * on,
          t,
          vx,
          vy,
          vz,
          size * between(0.6, 1.5),
          COLOURS[S.bits],
          {
            drag,
            long,
            life: water ? 0.05 : SEEN.lies,
          },
        );
      }
    }
    // the dark spray of fine earth, up and down again in a second or so
    if (S.dirt > 0)
      for (let i = 0; i < 12; i++) {
        const a = i / 11,
          [vx, vy, vz] = out(between(-0.55, 0.55), between(0.5, 1.3), k * (2 + 7 * a));
        this.cloud(
          x + s * a * 0.6 * k,
          y + 0.1,
          z + c * a * 0.6 * k,
          t,
          vx,
          vy,
          vz,
          0.16 * k,
          between(0.45, 0.85) * k,
          0.75 * min(1, S.dirt),
          between(0.8, 1.5),
          S.clod.map((q, j) => q * 0.8 + S.dusty[j] * 0.45),
          1.3,
          2,
        );
      }
    // and the dust, low and long the way the ball went
    const puffs = ceil(min(12, 6 * S.dust * k));
    for (let i = 0; i < puffs; i++) {
      const a = i / max(1, puffs - 1),
        [vx, vy, vz] = out(between(-0.7, 0.7), between(0.2, 1), k * (1.5 + 5 * a) * between(0.6, 1.2));
      this.cloud(
        x + s * a * 1.6 * k * way,
        y + 0.12,
        z + c * a * 1.6 * k * way,
        t + 0.02 * i,
        vx,
        vy,
        vz,
        0.26 * k,
        between(0.8, 1.5) * k * min(1.4, 0.6 + 0.4 * S.dust),
        0.6 * min(1, 0.35 + 0.5 * S.dust),
        between(3, 7) * min(1.3, 0.5 + 0.5 * S.dust),
        S.dusty,
      );
    }
    this.furrow(m);
  }

  /** A hand grenade bursts on the ground: earth and dust fly out on all sides, low. OURS. */
  burst(x, z, t) {
    const y = this.film.height(x, z),
      S = this.shots.soil(x, z),
      eye = this.film.cam.position,
      many = hypot(x - eye.x, z - eye.z) < SEEN.near ? 1 : 0.35;
    for (let i = ceil(110 * many * max(0.3, S.dirt)); i > 0; i--) {
      const a = random() * 2 * PI,
        up = between(0.35, 1.3),
        v = between(2, 8);
      this.grain(x, y + 0.04, z, t, sin(a) * cos(up) * v, sin(up) * v, cos(a) * cos(up) * v, 0.009 + 0.014 * random(), S.clod); // prettier-ignore
    }
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * 2 * PI + random(),
        v = between(1.2, 3.2);
      this.cloud(x, y + 0.12, z, t, sin(a) * v, between(0.4, 2), cos(a) * v, 0.2, between(0.6, 1.1), 0.5, between(2, 4.5), S.dusty); // prettier-ignore
    }
  }

  /** How much earth it moves, against what looks right for four kilograms. */
  force({ r, v, kind, into }) {
    return (
      SEEN.high *
      sqrt(r / 0.05) *
      min(1.3, 0.6 + v / 400) *
      (kind === 'bury' ? 1.25 : kind === 'graze' ? 0.8 + min(0.5, into / 25) : 0.9)
    );
  }
  /** What stays of a strike. */
  furrow(m) {
    if (m.few || (m.kind !== 'graze' && m.kind !== 'bury') || m.soil.name === 'water') return;
    const k = this.force(m);
    this.scar(m.x, m.z, m.h, k * (m.kind === 'bury' ? 1 : min(1.5, 0.6 + m.v / 300)), k * 0.3, m.soil);
    this.film.land?.dig?.(m.x, m.z); // the earth round it crumbles a little
  }

  /** One small ball of case shot. */
  patter({ x, z, h, t, v, soil: S }, y, many) {
    const s = sin(h),
      c = cos(h),
      k = min(1.2, 0.6 + v / 300);
    for (let i = ceil(16 * many * max(0.4, S.dirt)); i > 0; i--) {
      const a = between(-0.7, 0.7),
        w = between(1, 5.5) * k,
        e = between(0.6, 1.4);
      this.grain(
        x,
        y + 0.02,
        z,
        t,
        sin(h + a) * cos(e) * w,
        sin(e) * w,
        cos(h + a) * cos(e) * w,
        between(0.008, 0.026),
        S.bits === 'straw' && random() < 0.4 ? COLOURS.straw : S.clod,
        { life: 20 },
      );
    }
    this.cloud(
      x,
      y + 0.05,
      z,
      t,
      s * 1.5 * k,
      3 * k,
      c * 1.5 * k,
      0.12,
      0.55 * k,
      0.75,
      0.9,
      S.clod.map(q => q * 1.4),
      0.8,
    );
    this.cloud(
      x + s * 0.2,
      y + 0.05,
      z + c * 0.2,
      t,
      s * 1.2,
      0.7,
      c * 1.2,
      0.14,
      between(0.6, 1.05),
      0.45 * min(1.3, S.dust),
      between(1.8, 3.6),
      S.dusty,
    );
  }

  /** A ball that runs along the ground: a little dust and torn stalks behind it, all along the way it has come since the last picture. */
  roll(b, now, sea, eye) {
    const { height } = this.film,
      Q = [];
    if (!b.marks.some(m => m.kind === 'roll' && m.t <= now)) return;
    let t = max(this.rolled.get(b) ?? 0, now - 0.6);
    for (let n = 0; t <= now && n < 20; n++) {
      const [x, y, z, h, , v] = Shots.at(b, t, Q) ?? [0, 1e9];
      if (v < 1.2) break;
      if (y - sea - height(x, z) < b.r + 0.1 && hypot(x - eye.x, z - eye.z) < 300) {
        const S = this.shots.soil(x, z),
          k = min(1, 0.4 + v / 60),
          Y = height(x, z) + 0.03;
        this.cloud(
          x,
          Y,
          z,
          t,
          sin(h) * v * 0.12,
          0.9 * k,
          cos(h) * v * 0.12,
          0.12,
          between(0.45, 0.8) * k,
          0.55 * min(1.3, 0.3 + S.dust * 0.6),
          between(1.5, 3),
          S.dusty,
        );
        for (let i = 0; i < 6; i++) {
          const a = h + between(-1.3, 1.3),
            w = between(0.4, 3) * k,
            straw = S.bits === 'straw' && random() < 0.6;
          this.grain(
            x,
            Y,
            z,
            t,
            sin(a) * w,
            between(0.8, 3.4) * k,
            cos(a) * w,
            straw ? 0.006 : between(0.008, 0.022),
            straw ? COLOURS.straw : S.clod,
            straw ? { drag: 3, long: 24, life: 30 } : { life: 30 },
          );
        }
      }
      t += (0.7 + v * 0.02) / max(v, 3);
    }
    this.rolled.set(b, t);
  }

  /** The furrow, in the slope of the ground. */
  scar(x, z, h, long, wide, S) {
    const { height } = this.film,
      d = 0.8,
      up = new THREE.Vector3(
        height(x - d, z) - height(x + d, z),
        2 * d,
        height(x, z - d) - height(x, z + d),
      ).normalize(),
      on = new THREE.Vector3(sin(h), 0, cos(h)).projectOnPlane(up).normalize(),
      m = new THREE.Matrix4()
        .makeBasis(new THREE.Vector3().crossVectors(up, on), up, on)
        .scale(new THREE.Vector3(wide * 2, 1, long * 1.6)),
      i = this.marked++ % SCARS;
    m.setPosition(x + on.x * long * 0.3, height(x, z) + 0.03, z + on.z * long * 0.3);
    this.scars.setMatrixAt(i, m);
    if (this.wrote?.t !== this.last) this.wrote = { t: this.last, a: i, b: i }; // only what is new goes to the graphics card
    if (i < this.wrote.a) Object.assign(this.wrote, { a: 0, b: SCARS - 1 });
    this.wrote.b = max(this.wrote.b, i);
    for (const [q, n] of [[this.scars.instanceMatrix, 16], [this.scars.instanceColor, 3]]) {
      q.clearUpdateRanges();
      q.addUpdateRange(this.wrote.a * n, (this.wrote.b - this.wrote.a + 1) * n);
    } // prettier-ignore
    this.scars.instanceColor.setXYZ(i, ...S.clod.map((q, j) => q * 0.35 + [0.05, 0.043, 0.034][j]));
    this.scars.count = min(SCARS, this.marked);
    this.scars.instanceMatrix.needsUpdate = this.scars.instanceColor.needsUpdate = true;
  }
}

/** Cast iron, rusty in places, so that it is seen to roll. */
function iron() {
  const g = new THREE.IcosahedronGeometry(1, 2),
    p = g.attributes.position,
    c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const k = 0.5 + 0.5 * sin(p.getX(i) * 5 + sin(p.getY(i) * 4) * 2 + p.getZ(i) * 3);
    c.set([0.035 + 0.07 * k * k, 0.033 + 0.032 * k * k, 0.032 + 0.015 * k * k], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}
