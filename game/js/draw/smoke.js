// Smoke: its thickness follows from the powder burnt.
// A shot is a jet that becomes a cloud. For the first seconds it is drawn as a string of parcels along the line of the barrel, the
// first out furthest ahead; their share of the smoke then passes to one long-lived cloud in the same place. A jet's reach grows
// with the fourth root of time, because the push of the shot is shared with ever more air. It is a quarter as wide as it is long.
import * as THREE from 'three';
import { cos, floor, hypot, min, sin } from '../core/maths.js';
import { HAZE, SUN, wind } from './light.js';

const { random } = Math; // looks only: the smoke that hides men from each other is in js/sim/smoke.js
// Places in the list of puffs. Each kind has its own, so none can push out another; flames come last and shine through their smoke.
const SLOTS = { cloud: [0, 12000], big: [12000, 2500], jet: [14500, 7000], flame: [21500, 1000] },
  ALL = 22500;
const JET = [
  [0.07, 0.02],
  [0.2, 0.05],
  [0.36, 0.1],
  [0.52, 0.15],
  [0.66, 0.19],
  [0.79, 0.2],
  [0.89, 0.17],
  [0.96, 0.12],
]; // place along the jet, share of the smoke

export class Smoke {
  /** view: { cam, scale, alpha, land }. land: the ground's height for shaders, { glsl: 'float groundY(vec2 p){...}', uniforms }. */
  constructor(view) {
    this.view = view;
    const N = ALL,
      g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.sa = ['aO', 'aD'].map(k => {
      const b = new THREE.InstancedBufferAttribute(new Float32Array(N * 4).fill(-1e4), 4).setUsage(
        THREE.DynamicDrawUsage,
      );
      g.setAttribute(k, b);
      return b;
    });
    {
      const b = new THREE.InstancedBufferAttribute(new Float32Array(N * 2), 2).setUsage(THREE.DynamicDrawUsage);
      g.setAttribute('aJ', b);
      this.sa.push(b);
    }
    this.next = { cloud: 0, big: 0, jet: 0, flame: 0 };
    g.instanceCount = N;
    const S = 128,
      c = new Uint8Array(S * S * 4),
      H = (i, j, p) => {
        const s = sin((i % p) * 127.1 + (j % p) * 311.7 + p) * 43758.5453;
        return s - floor(s);
      },
      vn = (x, y, p) => {
        const i = floor(x),
          j = floor(y);
        let u = x - i,
          v = y - j;
        u = u * u * (3 - 2 * u);
        v = v * v * (3 - 2 * v);
        return (
          (H(i, j, p) * (1 - u) + H(i + 1, j, p) * u) * (1 - v) +
          (H(i, j + 1, p) * (1 - u) + H(i + 1, j + 1, p) * u) * v
        );
      };
    for (let j = 0; j < S; j++)
      for (let i = 0; i < S; i++) {
        let a = 0,
          w = 0.55,
          p = 4;
        for (let k = 0; k < 5; k++) {
          a += w * vn((i / S) * p, (j / S) * p, p);
          w *= 0.52;
          p *= 2;
        }
        const o = (j * S + i) * 4;
        c[o] = c[o + 1] = c[o + 2] = min(255, a * 235);
        c[o + 3] = 255;
      }
    const t = new THREE.DataTexture(c, S, S);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.needsUpdate = true;
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: {
        ...view.land.uniforms,
        uNow: { value: 0 },
        uWind: wind,
        uTex: { value: t },
        uDepth: { value: null },
        uRes: { value: new THREE.Vector2(1, 1) },
        uNF: { value: new THREE.Vector2(0.3, 4000) },
        uSun: { value: SUN },
        uHaze: { value: HAZE },
        uAir: { value: 0.00135 }, // how fast things pale with distance, as in the scene's fog
      },
      vertexShader: `attribute vec4 aO,aD; attribute vec2 aJ; uniform float uNow; uniform vec2 uWind; uniform vec3 uSun; varying vec2 vP; varying vec4 vI; varying float vZ,vR,vG,vHot; varying vec3 vL; ${view.land.glsl}
        // kind 0 cloud from the muzzle, 1 muzzle flame, 2 smoke of the pan, 3 pan flame, 4 parcel of the jet. aJ: place along the jet, reach after one second
        void main(){ float age=uNow-aO.w, seed=aD.z, kind=floor(aD.w), dark=fract(aD.w)*100.; vP=position.xy; bool flash=kind==1.||kind==3., pan=kind==2.||kind==3., jet=kind==4.; float life=kind==1.?.07:kind==3.?.2:jet?5.5:130.; if(age<0.||age>life){ gl_Position=vec4(2.,2.,2.,1.); return; }
          float slow=4.*(1.-exp(-age/4.)), reach=min(420.*age,aJ.y*pow(slow,.25)), hand=smoothstep(1.,5.3,age), r, along, len=0.; vHot=0.;
          if(jet){ float s=mix(aJ.x,max(aJ.x,.4+.3*seed),1.-exp(-age*3.)); /* the last smoke out is drawn along after the rest and lets go of the muzzle */ along=reach*s; r=.02+.27*along*(.75+.5*seed); len=max(0.,reach*.13-r*.5); dark*=1.-hand; vHot=exp(-age*26.)*(1.-s*.6); }
          else if(kind==1.){ along=min(reach*.36,.75); r=.05+along*.3; len=along*.75; }
          else if(kind==3.){ along=.05+age*.5; r=.05+.55*age*(1.-age*1.6); }
          else if(pan){ along=.05+.18*(1.-exp(-age*5.)); r=(.04+.56*sqrt(age))*(.8+.4*seed); vHot=1.7*exp(-pow(age*6.,2.)); }
          else { along=reach*(.62+.2*seed); r=(.32+.98*sqrt(age))*(.72+.56*fract(seed*37.7)); if(aJ.x>0.) dark*=hand; len=reach*.2; }
          float carry=age-1.4*(1.-exp(-age/1.4)), wob=jet?r*.42:pan||flash?0.:1.; vec3 dir=vec3(aD.x,0.,aD.y), p=aO.xyz+dir*along; p.xz+=uWind*carry*(.85+.3*(jet?.5:seed));
          if(jet) p+=vec3(sin(seed*40.+age*1.1),sin(seed*91.+age*.9)*.8,cos(seed*70.+age))*wob; else if(!flash) p.xz+=vec2(sin(seed*40.+age*.21),cos(seed*70.+age*.17))*.34*sqrt(age)*(.6+seed)*(aJ.x>0.?hand:1.);
          float gy=groundY(p.xz); if(!flash) p.y+=gy-groundY(aO.xz)+.2*sqrt(age)*(jet?.5*min(1.,age*2.):1.)+seed*.05*age*.6; if(pan) p.y+=flash?age*1.1:.16+.75*(1.-exp(-age*2.4)); if(!flash) p.y=max(p.y,gy+r*.42);
          float area=3.1416*r*(r+len)*.62, tau=dark/area*exp(-age/95.)*smoothstep(130.,95.,age); vec4 mv=viewMatrix*vec4(p,1.);
          vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]), U=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]), F=cross(R,U); vL=vec3(dot(uSun,R),dot(uSun,U),dot(uSun,F)); vG=p.y-gy;
          vec2 ax=(viewMatrix*vec4(dir,0.)).xy; float al=length(ax); ax=al>.001?ax/al:vec2(1.,0.); vec2 q=position.xy*r*1.35; mv.xy+=q+ax*sign(dot(position.xy,ax))*min(1.,abs(dot(position.xy,ax))*1.4)*len*al;
          vI=vec4(tau,seed,age,flash?1.-age/life:-1.); vZ=-mv.z; vR=r; gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `uniform sampler2D uTex,uDepth; uniform vec2 uRes,uNF; uniform vec3 uHaze; uniform float uAir; varying vec2 vP; varying vec4 vI; varying float vZ,vR,vG,vHot; varying vec3 vL;
        void main(){ float q=dot(vP,vP); if(q>1.) discard; vec2 at=gl_FragCoord.xy/uRes, e=.25/uRes; /* smoke is drawn coarser than the scene: four looks at what stands before it, or its edge shimmers behind corn and men */ vec4 z=vec4(texture2D(uDepth,at+e).x,texture2D(uDepth,at-e).x,texture2D(uDepth,at+vec2(e.x,-e.y)).x,texture2D(uDepth,at+vec2(-e.x,e.y)).x); z=uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x)); float soft=dot(clamp((z-vZ+vR*.35)/(vR*.9),0.,1.),vec4(.25)); if(soft<=0.) discard;
          if(vI.w>=0.){ float e=texture2D(uTex,vP*.3+vI.y*7.+vI.z*3.).r, f=pow(1.-q,1.6)*smoothstep(.15,.6,e+.5-q*.6)*vI.w; gl_FragColor=vec4(mix(vec3(4.2,1.3,.25),vec3(7.,4.6,1.9),f)*f*soft,f*.35*soft); return; }
          vec2 uv=vP*.27+vI.y*vec2(7.3,3.9); float n=texture2D(uTex,uv+vI.z*.006).r, n2=texture2D(uTex,uv*2.6-vI.z*.012).r; float body=pow(1.-q,1.15)*2.1; float n3=texture2D(uTex,uv*5.3+vI.z*.009).r; float d=body*smoothstep(.02,.5,n*.95+n2*.5+n3*.25-.42-q*.62)*1.35; float nearCam=smoothstep(.6,4.5,vZ);
          float a=(1.-exp(-vI.x*d))*soft*nearCam; vec3 nm=normalize(vec3(vP+(vec2(n,n2)-.45)*1.9+(n3-.45)*.8,sqrt(max(0.,1.-q))+.25)); float l=dot(nm,vL)*.5+.5; float rim=pow(max(0.,-vL.z),3.)*.5;
          vec3 c=mix(vec3(.4,.43,.47),vec3(1.,.95,.86),smoothstep(.2,1.,l))*(.74+.42*n2)*(.88+.2*fract(vI.y*91.3))*mix(.66,1.04,smoothstep(-.2,4.2,vG+vP.y*vR))+vec3(.35,.27,.16)*rim*(1.-a); c=mix(c*vec3(.93,.9,.84),c,smoothstep(0.,14.,vI.z)); c+=vec3(1.7,.62,.14)*vHot*n; float fog=1.-exp(-pow(vZ*uAir,2.)); c=mix(c,uHaze*.92,fog); gl_FragColor=vec4(c*a,a); }`,
    });
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.frustumCulled = false;
    this.scene = new THREE.Scene();
    this.scene.add(this.mesh);
  }

  begin() {
    this.sa[0].array.fill(-1e4);
    this.dirty = true;
    this.from = undefined;
  }

  frame(sim) {
    if (this.dirty) {
      for (const a of this.sa) a.needsUpdate = true;
      this.dirty = false;
    }
    this.mesh.material.uniforms.uNow.value = this.clock(sim.t) - (1 - this.view.alpha) / 30;
  }

  /** Seconds since the first puff. The graphics card counts too coarsely for the time of day: smoke would leave the muzzle in jerks. */
  clock(t) {
    this.from ??= t;
    return t - this.from;
  }

  /** big: smoke of a cannon, which a battalion's hundreds of muskets must not push out. */
  puff(x, y, z, h, t, kind, area = 0, s = 0, reach = 3.9, big = false) {
    const list = kind & 1 ? 'flame' : kind === 4 ? 'jet' : big ? 'big' : 'cloud',
      [first, n] = SLOTS[list],
      i = first + (this.next[list]++ % n),
      [o, d, j] = this.sa;
    o.array.set([x, y, z, this.clock(t)], i * 4);
    d.array.set([sin(h), cos(h), random(), kind + min(0.99, area / 100)], i * 4);
    j.array.set([s, reach], i * 2);
    this.dirty = true;
  }

  // The whole of a musket shot, from the muzzle at x, y, z. The jet is only drawn where it can be made out.
  shot(x, y, z, h, t, area, reach) {
    const c = this.view.cam.matrixWorld.elements,
      near = hypot(x - c[12], y - c[13], z - c[14]) < 420 * this.view.scale;
    this.puff(x, y, z, h, t, 0, area, near ? 1 : 0, reach);
    this.puff(x, y, z, h, t, 1, 0, 0, reach);
    if (near) for (const [s, w] of JET) this.puff(x, y, z, h, t, 4, area * w, s, reach);
  }
}
