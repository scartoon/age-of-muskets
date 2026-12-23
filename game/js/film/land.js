// The real ground of a battle, kilometres across, drawn as in the game: its heights, fields, roads and streams, and the corn and grass
// round the eye. The chart it reads (G) is the command map's: heights every 20 metres, and what grows in every square of 4 metres.
import * as THREE from 'three';
import { ceil, cos, floor, max, min, sin, sqrt } from '../core/maths.js';
import { tuft } from '../draw/ground.js';
import { SUN, time, wind } from '../draw/light.js';

const LOW = 130; // metres above the sea that count as nought here
const FAR = 24; // metres from a road or stream within which the distance to it is known
const NEAR = 0.36; // metres between tufts at your feet
// The corn at Fleurus stood so high that it helped to hide the French right wing (Saint-Hilaire, II, p. 129; Relation, 1690, p. 153): rye
// is drawn about as high as a man, wheat to his chest. The exact heights are ours; old kinds of corn were much taller than today's.
// By the chart's kinds of ground: colour in full daylight, and how high things stand there (240 corn, 95 young corn, 40 grass, 8 stubble).
// The first five colours are the game's own fields.
const KINDS = [
  [0.41, 0.305, 0.125, 240], // wheat or spelt
  [0.37, 0.3, 0.15, 252], // rye
  [0.225, 0.168, 0.105, 8], // fallow
  [0.135, 0.172, 0.066, 95], // spring corn
  [0.155, 0.165, 0.062, 40], // meadow
  [0.14, 0.158, 0.058, 40], // orchard and garden
  [0.07, 0.082, 0.034, 22], // wood
  [0.36, 0.29, 0.19, 0], // road
  [0.07, 0.1, 0.105, 0], // water
];
const ROAD = KINDS[7],
  WATER = KINDS[8],
  BANK = KINDS[4];

// The chart is coarse for a man's eye: close to, its points are given narrow, ragged edges.
const CRISP = `vec2 crisp(vec2 uv,float px){ vec2 n=vec2(textureSize(uCrops,0)),q=uv*n-.5,i=floor(q),f=q-i; float k=mix(.2,1.,smoothstep(.3,3.,px)); return (i+clamp((f-.5)/k+.5,0.,1.)+.5)/n; }`;

export class Land {
  constructor(G) {
    this.G = G;
    this.size = [G.W, G.H];
    const heights = new Uint16Array(G.heights.length);
    for (let i = 0; i < heights.length; i++) heights[i] = THREE.DataUtils.toHalfFloat(G.heights[i] - LOW);
    const h = new THREE.DataTexture(heights, G.cols, G.rows, THREE.RedFormat, THREE.HalfFloatType);
    h.magFilter = h.minFilter = THREE.LinearFilter;
    h.needsUpdate = true;
    this.uniforms = {
      uH: { value: h },
      uSize: { value: new THREE.Vector2(G.W, G.H) },
      uCells: { value: new THREE.Vector2(G.cols, G.rows) },
    };
    this.glsl =
      'uniform sampler2D uH; uniform vec2 uSize,uCells; float groundY(vec2 p){ vec2 u=(p/uSize+.5)*(uCells-1.); return textureLod(uH,(u+.5)/uCells,0.).r; }';
    this.height = (x, z) => G.height(fold(x, G.W), fold(z, G.H)) - LOW;
    this.top = G.heights.reduce((a, b) => max(a, b)) - LOW;
    this.trodden();
    this.ways = { value: ways(G) };
    this.crops = this.chart();
    this.mesh = this.ground();
    this.tufts = [this.growth(NEAR, 1), this.growth(1.15, 2.6)];
  }

  // ---------- the fields ----------
  /** Colour (its square root) of every point of the chart, and in alpha how high things stand. */
  chart() {
    const { G } = this,
      { cw, ch, cover, shade } = G,
      d = new Uint8Array(cw * ch * 4),
      drawn = this.ways.value.image.data;
    for (let j = 0, i = 0; j < ch; j++)
      for (let k = 0; k < cw; k++, i++) {
        const c = cover[i],
          s = shade[i],
          t = KINDS[c] ?? KINDS[2],
          field = c < 4,
          right = k + 1 < cw ? i + 1 : i,
          below = j + 1 < ch ? i + cw : i,
          // grass balks part the strips
          balk =
            field && (cover[right] !== c || cover[below] !== c || shade[right] !== s || shade[below] !== s) ? 0.3 : 0,
          own = field ? 0.84 + (0.32 * s) / 15 : 0.95 + (0.1 * s) / 15,
          bank = min(1, max(0, 1.6 - (drawn[i * 2 + 1] * FAR) / 255 / 6));
        for (let q = 0; q < 3; q++) {
          let v = t[q] * own * (q === 0 && field ? 1 + ((s * 7) % 16) * 0.008 - 0.06 : 1);
          v += (BANK[q] - v) * max(balk, bank);
          d[i * 4 + q] = min(255, sqrt(v) * 255);
        }
        d[i * 4 + 3] = t[3] + (BANK[3] - t[3]) * bank;
      }
    const t = new THREE.DataTexture(d, cw, ch, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 8;
    t.needsUpdate = true;
    return t;
  }

  /** The land itself. Its net has the same knots as the heights, so that feet touch it; past the edge of the chart it widens and mirrors. */
  ground() {
    const { G, height } = this,
      rule = (size, n, lo, hi) => {
        const a = [],
          b = [],
          s = size / (n - 1);
        for (let x = -size / 2, d = s; x > lo;) a.unshift((x -= d *= 1.09));
        for (let x = size / 2, d = s; x < hi;) b.push((x += d *= 1.09));
        return [...a, ...Array.from({ length: n }, (_, i) => i * s - size / 2), ...b];
      },
      X = rule(G.W, G.cols, -G.W * 1.3, G.W * 1.3),
      Z = rule(G.H, G.rows, -G.H * 1.3, G.H * 1.3),
      nx = X.length,
      nz = Z.length,
      P = new Float32Array(nx * nz * 3),
      N = new Float32Array(nx * nz * 3),
      I = new Uint32Array((nx - 1) * (nz - 1) * 6),
      e = 14,
      n = new THREE.Vector3();
    for (let j = 0, o = 0; j < nz; j++)
      for (let i = 0; i < nx; i++, o += 3) {
        const x = X[i],
          z = Z[j];
        P.set([x, height(x, z), z], o);
        n.set(height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)).normalize();
        N.set([n.x, n.y, n.z], o);
      }
    for (let j = 0, o = 0; j < nz - 1; j++)
      for (let i = 0; i < nx - 1; i++, o += 6) {
        const a = j * nx + i;
        I.set([a, a + nx, a + 1, a + 1, a + nx, a + nx + 1], o);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    g.setIndex(new THREE.BufferAttribute(I, 1));
    const m = new THREE.MeshLambertMaterial();
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, {
        uCrops: { value: this.crops },
        uTread: this.tread,
        uWays: this.ways,
        uSize: this.uniforms.uSize,
      });
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vW;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;');
      sh.fragmentShader = sh.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
        varying vec3 vW; uniform sampler2D uCrops,uTread,uWays; uniform vec2 uSize; float h2(vec2 p){p=fract(p*vec2(.12334,.45621));p+=dot(p,p+45.32);return fract(p.x*p.y*91.7);} float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);} ${CRISP}`,
        )
        .replace(
          '#include <color_fragment>',
          `vec2 w=vW.xz; float d=length(vViewPosition), px=max(length(dFdx(w)),length(dFdy(w))*.5); float n1=ns(w*.05),n2=ns(w*.6),n3=ns(w*5.),n4=ns(w*22.);
          vec2 uv=(w+(vec2(ns(w/19.),ns(w/19.+40.))-.5)*5.+vec2(n2-.5+(n3-.5)*.7,ns(w*.7+31.)-.5+(n4-.5)*.5)*1.9)/uSize+.5; vec4 cr=texture2D(uCrops,crisp(uv,px)); vec3 c=cr.rgb*cr.rgb; float tall=smoothstep(.55,.9,cr.a); float tr=smoothstep(.1,.6,texture2D(uTread,w/uSize+.5).r+.3*(n2-.5));
          float near=1.-smoothstep(25.,140.,d), mid=1.-smoothstep(300.,1500.,d); c*=mix(.9+.2*n1,.8+.4*n1,1.-smoothstep(200.,900.,d)); c*=mix(1.,.55+.9*mix(n3,n4,.5),near*.8); c*=mix(1.,.86+.28*n2,mid);
          float turn=floor(cr.g*37.)*2.4; vec2 rw=vec2(cos(turn),sin(turn)); /* the plough's lands show from afar, the rows of corn close to */ float row=.5+.5*sin(dot(w,rw)*4.5), rig=.5+.5*sin(dot(w,rw)*.9+n1*2.); c*=mix(1.,.82+.3*row,tall*(1.-smoothstep(30.,110.,d))); c*=mix(1.,.86+.24*rig,(1.-smoothstep(.12,.25,cr.a)*(1.-tall))*(1.-smoothstep(.12,.7,px))*.7);
          c=mix(c,c*vec3(1.18,1.02,.7),n1*.35*(1.-tall)); c*=.82+.36*ns(w*.013+7.); c*=.9+.2*ns(w*.0041+3.); vec2 way=texture2D(uWays,w/uSize+.5).rg*FAR+(n2-.5)*1.1+(n3-.5)*.5; float soft=max(.35,px); c=mix(c,vec3(COLOUR_ROAD)*(.82+.2*n2+.16*n3)*(1.-.2*exp(-pow((way.x-.9)*2.5,2.))*near),1.-smoothstep(3.1-soft,3.1+soft,way.x)); c=mix(c,vec3(COLOUR_WATER)*(.85+.3*n2),1.-smoothstep(2.2-soft,2.2+soft,way.y)); c=mix(c,mix(c*vec3(.86,.82,.78),vec3(.25,.19,.12),.4*n3+.15),tr*.75); diffuseColor.rgb=c;`
            .replace('FAR', FAR.toFixed(1))
            .replace('COLOUR_ROAD', ROAD.slice(0, 3))
            .replace('COLOUR_WATER', WATER.slice(0, 3)),
        );
    };
    const mesh = new THREE.Mesh(g, m);
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    return mesh;
  }

  // ---------- corn and grass ----------
  /** Tufts that follow the eye, gap metres apart. What grows is read from the chart. broad: a far tuft stands for several. */
  growth(gap, broad) {
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        ...this.uniforms,
        uSide: { value: 100 },
        uEye: { value: new THREE.Vector2() },
        uCrops: { value: this.crops },
        uTread: this.tread,
        uWays: this.ways,
        uInner: { value: 0 }, // metres round the eye left to finer tufts
        uT: time,
        uWind: wind,
        uSun: { value: SUN },
        uFade: { value: 1 },
      },
      side: THREE.DoubleSide,
      // the game's own corn (draw/ground.js), on this chart
      vertexShader: `attribute vec4 aB; uniform float uSide,uT,uFade,uInner; uniform vec2 uEye,uWind; uniform sampler2D uCrops,uTread,uWays; varying vec3 vC; varying float vU; ${this.glsl}
        float h(vec2 p){return fract(sin(dot(mod(p,511.),vec2(12.9898,78.233)))*43758.5453);} ${CRISP}
        void main(){ float S=${gap}; vec2 id=vec2(mod(float(gl_InstanceID),uSide),floor(float(gl_InstanceID)/uSide))-uSide*.5+floor(uEye/S); vec2 j=vec2(h(id),h(id+7.3)); vec2 c=(id+j)*S; vec4 cr=textureLod(uCrops,crisp(c/uSize+.5,.1),0.);
          float tall=cr.a, H=tall>.965?1.7:tall>.8?1.35:tall>.3?.5:tall>.1?.16:tall>.06?.3:.0; float d=length(c-uEye)/(uSide*S*.5); float tr=smoothstep(.1,.6,textureLod(uTread,c/uSize+.5,0.).r+.3*(h(floor(c*.7))-.5)); H*=(.75+.5*h(id+3.1))*(1.-smoothstep(.45,1.,d+.3*h(id+1.7)-.15))*uFade*(1.-.85*tr*(.7+.3*h(id+5.))); vec2 way=textureLod(uWays,c/uSize+.5,0.).rg*${FAR}.; if(way.x<3.||way.y<2.4||length(c-cameraPosition.xz)<uInner*(.8+.4*j.x)) H=0.; float a=j.x*6.28; vec2 b=vec2(aB.x*cos(a)-aB.z*sin(a),aB.x*sin(a)+aB.z*cos(a))*(tall>.8?.62:1.35)*${broad.toFixed(2)};
          float sway=sin(uT*1.7+c.x*.35+c.y*.2)*.05+sin(uT*3.1+c.x*1.3)*.02; vec2 lean=(uWind*.05+sway*normalize(uWind+.001))*aB.y*aB.y*H*2.+vec2(cos(aB.w),sin(aB.w))*aB.y*aB.y*H*.16;
          vec3 p=vec3(c.x+b.x+lean.x,groundY(c)+aB.y*H-.02,c.y+b.y+lean.y); vec3 k=cr.rgb*cr.rgb; vU=aB.y; vC=k*(tall>.8?1.2:1.35)*(.78+.44*j.y); if(tall>.8) vC=mix(vC*vec3(.75,.85,.6),vC*vec3(1.25,1.12,.85),aB.y);
          gl_Position=H<.01?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: `varying vec3 vC; varying float vU; void main(){ gl_FragColor=vec4(vC*(.45+.95*vU)*vec3(1.55,1.45,1.25),1.); }`,
    });
    const mesh = new THREE.Mesh(tuft(), mat);
    mesh.frustumCulled = false;
    return Object.assign(mesh, { gap });
  }

  quality(q) {
    for (const t of this.tufts) {
      const side = floor(q.grass * (t.gap > NEAR ? 1.3 : 1));
      t.geometry.instanceCount = side * side;
      t.material.uniforms.uSide.value = side;
    }
  }

  /** The growth follows the eye. d: metres to what it looks at, yaw: which way, up: metres above the ground. */
  follow(cam, yaw, up) {
    this.tufts.forEach((t, k) => {
      const u = t.material.uniforms,
        half = (u.uSide.value * t.gap) / 2,
        near = min(1, max(0, k ? 2 - up / 45 : 2 - up / 9));
      t.visible = near > 0;
      u.uFade.value = min(1, near);
      if (k) u.uInner.value = this.tufts[0].material.uniforms.uFade.value * this.tufts[0].visible * 24;
      u.uEye.value.set(cam.position.x + sin(yaw) * half * 0.62, cam.position.z - cos(yaw) * half * 0.62);
    });
  }

  // ---------- what troops tread down ----------
  trodden() {
    const { G } = this,
      w = floor(G.W / 5.6),
      h = floor(G.H / 5.6),
      t = new THREE.DataTexture(new Uint8Array(w * h), w, h, THREE.RedFormat);
    t.magFilter = t.minFilter = THREE.LinearFilter;
    t.unpackAlignment = 1;
    t.needsUpdate = true;
    this.tread = { value: t };
    this.paths = new Map(); // unit: where it was last
  }

  /** Corn is trodden flat where troops stand or have passed. */
  trample(units) {
    const { G } = this,
      t = this.tread.value,
      { data, width: w, height: h } = t.image;
    let any = false;
    for (const u of units) {
      if (u.state === 'gone') continue;
      const was = this.paths.get(u) ?? { x: u.x, z: u.z, new: true },
        dx = u.x - was.x,
        dz = u.z - was.z,
        d = Math.hypot(dx, dz);
      if (d < 3 && !was.new) continue;
      this.paths.set(u, { x: u.x, z: u.z });
      any = true;
      const jumped = d > 3000, // moved to a new place before the battle
        steps = jumped ? 1 : max(1, ceil(d / 4)),
        [back, front] = u.type === 'gun' ? [-18, 6] : [(-3 * (u.full ?? u.w)) / u.w, (3 * (u.full ?? u.w)) / u.w], // gunners go to and fro as far as their powder
        files = max(1, ceil(u.w / 4));
      for (let i = 1; i <= steps; i++)
        for (let b = back; b <= front; b += 3)
          for (let k = 0; k <= files; k++) {
            const l = (k / files - 0.5) * u.w,
              f = jumped ? 0 : 1 - i / steps,
              x = u.x - dx * f - cos(u.h) * l + sin(u.h) * b,
              z = u.z - dz * f + sin(u.h) * l + cos(u.h) * b,
              X = floor((x / G.W + 0.5) * w),
              Z = floor((z / G.H + 0.5) * h);
            if (X >= 0 && Z >= 0 && X < w && Z < h) data[Z * w + X] = 255;
          }
    }
    if (any) t.needsUpdate = true;
  }
}

/** Beyond the edge of the chart the land is mirrored. */
function fold(v, L) {
  let u = (v / L + 0.5) % 2;
  if (u < 0) u += 2;
  return ((u > 1 ? 2 - u : u) - 0.5) * L;
}

/** Metres from every point of the chart to the middle of the nearest road (red) and stream (green), up to FAR. */
function ways(G) {
  const { cw, ch } = G,
    d = new Uint8Array(cw * ch * 2).fill(255),
    m = G.cw / G.W, // points to the metre
    n = G.ch / G.H,
    draw = (pts, at) => {
      for (let k = 1; k < pts.length; k++) {
        const [ax, az] = pts[k - 1],
          [bx, bz] = pts[k],
          L = (bx - ax) ** 2 + (bz - az) ** 2 || 1,
          i0 = max(0, floor((min(ax, bx) - FAR + G.W / 2) * m)),
          i1 = min(cw - 1, ceil((max(ax, bx) + FAR + G.W / 2) * m)),
          j0 = max(0, floor((min(az, bz) - FAR + G.H / 2) * n)),
          j1 = min(ch - 1, ceil((max(az, bz) + FAR + G.H / 2) * n));
        for (let j = j0; j <= j1; j++)
          for (let i = i0; i <= i1; i++) {
            const x = (i + 0.5) / m - G.W / 2,
              z = (j + 0.5) / n - G.H / 2,
              f = min(1, max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / L)),
              far = sqrt((x - ax - (bx - ax) * f) ** 2 + (z - az - (bz - az) * f) ** 2),
              o = (j * cw + i) * 2 + at;
            d[o] = min(d[o], (far / FAR) * 255);
          }
      }
    };
  for (const r of G.roads) draw(r.pts, 0);
  for (const s of G.streams) draw(s.pts, 1);
  const t = new THREE.DataTexture(d, cw, ch, THREE.RGFormat);
  t.unpackAlignment = 1;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}
