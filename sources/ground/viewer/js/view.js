import * as THREE from 'three';
import { loadGround, CLASS } from './ground.js';
import { buildVillages } from './village.js';

const $ = id => document.getElementById(id), { PI, sin, cos, min, max, floor, hypot, sqrt, abs } = Math;
const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const DETAIL = {
  low: { ratio: 1, trees: 350, reach: 150, tufts: 90, shadow: 1024, leaves: .7, extras: 0 },
  medium: { ratio: 1.5, trees: 1000, reach: 260, tufts: 150, shadow: 2048, leaves: 1, extras: 0 },
  high: { ratio: 2, trees: 2200, reach: 420, tufts: 230, shadow: 4096, leaves: 2.2, extras: 1500 },
};
const NOISE = `float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float cloudShade(vec2 w,float t){return smoothstep(.42,.68,ns(w*.0011+t*.006)*.65+ns(w*.0031+t*.009)*.35);}`;

const G = await loadGround().catch(e => { $('note').textContent = 'The ground could not be loaded: ' + e.message; throw e; });
$('note').textContent = 'Planting the fields';
await new Promise(r => setTimeout(r, 30));

const canvas = $('view'), R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = .92; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.shadowMap.autoUpdate = false;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(48, 1, .4, 30000);
scene.fog = new THREE.FogExp2('#b4c3cd', .000095);
const hemi = new THREE.HemisphereLight('#c4d6ea', '#6d6a45', 1.4), sun = new THREE.DirectionalLight('#fff', 3.4);
sun.castShadow = true; sun.shadow.bias = -.0004; sun.shadow.normalBias = .25; scene.add(hemi, sun, sun.target);
const U = { uT: { value: 0 }, uSun: { value: new THREE.Vector3() }, uSunC: { value: new THREE.Color() }, uAmb: { value: new THREE.Color() }, uHaze: { value: scene.fog.color }, uHazeOut: { value: new THREE.Color() }, uDen: { value: scene.fog.density }, uProof: { value: 0 }, uEye: { value: new THREE.Vector3() }, uReach: { value: 260 } };

// ---------- textures from the land cover ----------
const cover = new THREE.DataTexture(G.cover, G.cw, G.ch, THREE.RedFormat); cover.unpackAlignment = 1; cover.magFilter = cover.minFilter = THREE.NearestFilter; cover.needsUpdate = true;
const colour = (() => {
  // colour, and in alpha the height of what grows there
  const tone = [[.47, .345, .125], [.41, .345, .175], [.27, .22, .125], [.2, .245, .085], [.12, .2, .055], [.13, .195, .06], [.045, .075, .025], [.4, .325, .215], [.11, .16, .075]], tall = [215, 255, 12, 120, 60, 50, 0, 0, 40];
  const d = new Uint8Array(G.cw * G.ch * 4);
  for (let j = 0; j < G.ch; j++) for (let i = 0; i < G.cw; i++) {
    const o = j * G.cw + i, c = G.cover[o], t = tone[c], k = .76 + .032 * G.shade[o];
    for (let q = 0; q < 3; q++) d[o * 4 + q] = min(255, sqrt(t[q] * k) * 255); d[o * 4 + 3] = tall[c];
  }
  const x = new THREE.DataTexture(d, G.cw, G.ch, THREE.RGBAFormat); x.magFilter = THREE.LinearFilter; x.minFilter = THREE.LinearMipmapLinearFilter; x.generateMipmaps = true; x.anisotropy = 8; x.needsUpdate = true; return x;
})();
const brook = new THREE.DataTexture(G.near, G.cw, G.ch, THREE.RedFormat); brook.unpackAlignment = 1; brook.magFilter = brook.minFilter = THREE.LinearFilter; brook.needsUpdate = true;
const hTex = new THREE.DataTexture(G.heights, G.cols, G.rows, THREE.RedFormat, THREE.FloatType); hTex.needsUpdate = true;
Object.assign(U, { uColour: { value: colour }, uCover: { value: cover }, uH: { value: hTex }, uBrook: { value: brook }, uSize: { value: new THREE.Vector2(G.W, G.H) } });
const GROUND_Y = `uniform sampler2D uH; uniform vec2 uSize; float hA(ivec2 p){return texelFetch(uH,p,0).r;}
float groundY(vec2 p){vec2 n=vec2(textureSize(uH,0))-1.; vec2 u=clamp((p/uSize+.5)*n,vec2(0),n-.001); ivec2 i=ivec2(u); vec2 f=u-vec2(i); float a=hA(i),b=hA(i+ivec2(1,0)),c=hA(i+ivec2(0,1)),d=hA(i+ivec2(1,1)); return f.x+f.y<1.?a+(b-a)*f.x+(c-a)*f.y:d+(c-d)*(1.-f.x)+(b-d)*(1.-f.y);}`;

const along = (A, i) => { const a = A[max(0, i - 1)], b = A[min(A.length - 1, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
// ---------- the land ----------
{
  const { cols, rows, heights, dx, dz, W, H } = G, n = cols * rows, ring = 2 * (cols + rows) - 4, P = new Float32Array((n + ring) * 3), I = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) P.set([i * dx - W / 2, heights[j * cols + i], j * dz - H / 2], (j * cols + i) * 3);
  for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) { const a = j * cols + i; I.push(a, a + cols, a + 1, a + 1, a + cols, a + cols + 1); }
  // beyond the survey the land simply runs on into the haze
  const edge = []; for (let i = 0; i < cols; i++) edge.push(i); for (let j = 1; j < rows; j++) edge.push(j * cols + cols - 1); for (let i = cols - 2; i >= 0; i--) edge.push((rows - 1) * cols + i); for (let j = rows - 2; j > 0; j--) edge.push(j * cols);
  edge.forEach((e, k) => { P.set([P[e * 3] * 3.2, 150, P[e * 3 + 2] * 3.2], (n + k) * 3); const f = edge[(k + 1) % ring], a = n + k, b = n + (k + 1) % ring; I.push(a, e, b, b, e, f); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
  const make = bank => { const m = new THREE.MeshLambertMaterial(); m.customProgramCacheKey = () => 'land' + bank; m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; ${bank ? 'attribute vec2 aBank; varying vec2 vB;' : ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvW=position; ${bank ? 'vB=aBank;' : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; uniform sampler2D uColour,uCover,uBrook; uniform vec2 uSize; uniform float uT,uProof; ${bank ? 'varying vec2 vB;' : ''} ${NOISE}`)
      .replace('#include <color_fragment>', `vec2 w=vW.xz; float bd=texture2D(uBrook,w/uSize+.5).r*15.94; ${bank ? 'if(vB.x>3.&&bd<vB.x-1.8) discard;' : 'if(all(lessThan(abs(w),uSize*.5))&&bd<7.) discard;'} float d=length(vViewPosition),near=1.-smoothstep(30.,220.,d),mid=1.-smoothstep(300.,2200.,d);
        float a=ns(w*.045),b=ns(w*.31),e=ns(w*2.3),f=ns(w*9.); vec2 wob=vec2(b+e*.5,ns(w*.31+40.)+ns(w*2.3+9.)*.5)-.75; vec2 uv=(w+wob*4.)/uSize+.5;
        bool inside=all(lessThan(abs(w),uSize*.5)); vec4 cr=inside?texture2D(uColour,uv):vec4(.62,.55,.37,.3); vec3 c=cr.rgb*cr.rgb;
        c*=mix(1.,.72+.56*a,.8)*mix(1.,.85+.3*b,mid); c*=mix(1.,.6+.8*mix(e,f,.55),near*.75);
        float cls=inside?floor(texture2D(uCover,uv).r*255.+.5):0.; if(cls<4.){ vec2 r=vec2(w.x*.92+w.y*.38,w.y*.92-w.x*.38); c*=mix(1.,.86+.24*(.5+.5*sin(r.x*3.2)),(1.-smoothstep(25.,120.,d))); c*=mix(1.,.93+.14*(.5+.5*sin(r.x*.42+b*2.)),mid); }
        c*=mix(vec3(1.),vec3(1.12,1.,.8),ns(w*.004)*.5); if(cls>1.5&&cls<2.5) c=mix(c,vec3(.17,.2,.075),smoothstep(.35,.8,ns(w*.021)*.6+b*.4)*.65);
        if(uProof>0.){ vec3 k=cls<4.?vec3(.62,.16,.08):vec3(.75,.42,.05); if(!inside) k=vec3(.3); float g=dot(c,vec3(.35,.5,.15)); c=mix(c,k*(.35+g*2.2),uProof*.72); float y=fract(vW.y/5.); float wd=fwidth(vW.y/5.); c=mix(c,vec3(.04,.16,.42),uProof*.8*(1.-smoothstep(wd*.8,wd*1.8,min(y,1.-y)))); }
        ${bank ? 'c=mix(c,mix(vec3(.12,.085,.045),vec3(.2,.15,.085),e)*(.6+.7*f),smoothstep(.25,.75,vB.y+(e-.5)*.3)); c*=1.-.25*smoothstep(.7,1.15,vB.y);' : ''}
        diffuseColor.rgb=c;`)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse*=1.-.62*cloudShade(vW.xz,uT);');
    if (bank) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
  }; return m; };
  const land = new THREE.Mesh(g, make(0)); land.receiveShadow = true; land.frustumCulled = false; scene.add(land);
  // the brooks are cut as strips with proper banks; the land above them is left out
  const C = [[-9, -.1], [-7, 0], [-3.4, -.03], [-2.6, -.3], [-1.8, -.95], [-1, -1.2], [1, -1.2], [1.8, -.95], [2.6, -.3], [3.4, -.03], [7, 0], [9, -.1]], Q = [], K = [], J = [];
  for (const s of G.streams) s.pts.forEach(([x, z], i, A) => { const [tx, tz] = along(A, i), k = Q.length / 3, wob = .25 * sin(i * .9) + .2 * sin(i * .37 + 2); C.forEach(([o, h], c) => { const inner = abs(o) < 7 && abs(o) > .9, q = o + (inner ? wob * (o > 0 ? 1 : -1) * (1 + .4 * sin(i * 1.7 + c)) : 0), a = x - tz * q, b = z + tx * q; Q.push(a, G.height(a, b) + h, b); K.push(abs(o), -h); if (i && c) { const v = k + c, u = v - C.length; J.push(u - 1, v - 1, u, u, v - 1, v); } }); });
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(Q, 3)); bg.setAttribute('aBank', new THREE.Float32BufferAttribute(K, 2)); bg.setIndex(J); bg.computeVertexNormals();
  const nr = bg.attributes.normal; for (let i = 0; i < nr.count; i++) if (nr.getY(i) < 0) nr.setXYZ(i, -nr.getX(i), -nr.getY(i), -nr.getZ(i));
  const bm = make(1); bm.side = THREE.DoubleSide; const banks = new THREE.Mesh(bg, bm); banks.receiveShadow = true; banks.frustumCulled = false; scene.add(banks);
}

// ---------- water ----------
{
  const P = [], I = [];
  for (const s of G.streams) s.pts.forEach(([x, z], i, A) => { const [tx, tz] = along(A, i), k = P.length / 3, y = G.height(x, z) - .86; for (const e of [-2.1, 2.1]) P.push(x - tz * e, y, z + tx * e); if (i) I.push(k - 2, k, k - 1, k - 1, k, k + 1); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U, uTop: { value: new THREE.Color('#3f74ad') } },
    vertexShader: 'varying vec3 w; void main(){w=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 w; uniform vec3 uSun,uSunC,uAmb,uHaze,uHazeOut,uEye,uTop; uniform float uT,uDen,uProof; ${NOISE}
      float wave(vec2 p){return ns(p*1.7+uT*.35)*.6+ns(p*5.3-uT*.5)*.28+ns(p*13.+uT*.9)*.12;}
      void main(){ float d=length(uEye-w),k=1.-smoothstep(20.,160.,d); vec2 e=vec2(.06,0.); float a=wave(w.xz); vec3 n=normalize(vec3((a-wave(w.xz+e))*.9*k,1.,(a-wave(w.xz+e.yx))*.9*k)),v=normalize(uEye-w),r=reflect(-v,n); float f=.03+.97*pow(1.-max(dot(v,n),0.),5.);
        vec3 bed=mix(vec3(.055,.05,.026),vec3(.1,.085,.045),ns(w.xz*2.1)),sky=mix(uHaze*.55,uTop*.8,clamp(r.y*1.4,0.,1.)); sky=mix(sky,vec3(.05,.07,.025),.45*ns(w.xz*.35+4.)); vec3 c=mix(bed*(uAmb*.5+uSunC*.3),sky,min(f+.06,.8))+uSunC*pow(max(dot(r,uSun),0.),260.)*1.2; c=mix(c,vec3(.5,.32,.06),uProof*.6);
        gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\ngl_FragColor.rgb=mix(uHazeOut,gl_FragColor.rgb,exp(-uDen*uDen*d*d)); }` }));
  m.frustumCulled = false; scene.add(m);
}
const water = scene.children[scene.children.length - 1].material;
for (const p of G.ponds) { const g = new THREE.CircleGeometry(1, 48); g.rotateX(-PI / 2); g.scale(p.rx, 1, p.rz); g.rotateY(p.turn * PI / 180); let y = 1e9; const q = g.attributes.position; for (let i = 0; i < q.count; i++) y = min(y, G.height(p.at[0] + q.getX(i), p.at[1] + q.getZ(i))); g.translate(p.at[0], G.height(...p.at) + .5, p.at[1]); scene.add(new THREE.Mesh(g, water)); }

// ---------- the armies, as the plan of 1692 draws them ----------
const armies = new THREE.Group(); armies.visible = false; scene.add(armies);
for (const l of G.troops.lines) {
  const c = new THREE.CatmullRomCurve3(l.pts.map(([x, z]) => new THREE.Vector3(x, 0, z))), n = Math.ceil(c.getLength() / 25), P = [], I = [], half = l.side === 'march' ? 14 : 32, dash = l.side === 'march' ? 5 : 6;
  for (let i = 0; i < n; i++) { const p = c.getPointAt(i / n), t = c.getTangentAt(i / n), k = P.length / 3; for (const e of [-1, 0, 1]) { const x = p.x - t.z * half * e, z = p.z + t.x * half * e; P.push(x, G.height(x, z) + 2.5, z); } if (i && i % dash) I.push(k - 3, k, k - 2, k - 2, k, k + 1, k - 2, k + 1, k - 1, k - 1, k + 1, k + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
  armies.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: { allied: '#e8791c', 'allied late': '#f0b56a', french: '#2b57c9', march: '#5d8bff' }[l.side], transparent: true, opacity: .8, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, fog: false })));
}

// ---------- trees: full ones near the eye, flat ones beyond ----------
const leaf = (() => {                       // sprays of leaves on twigs; the solid corner is for bark and blades
  const S = 256, c = document.createElement('canvas'), r = rng(5); c.width = c.height = S; const x = c.getContext('2d');
  for (let t = 0; t < 26; t++) { const a = r() * 6.28, L = 40 + r() * 74; x.save(); x.translate(S / 2 + cos(a) * 8, S / 2 + sin(a) * 8); x.rotate(a); x.strokeStyle = '#6b6b6b'; x.lineWidth = 2; x.beginPath(); x.moveTo(0, 0); x.lineTo(L, 0); x.stroke();
    for (let i = 0; i < 11; i++) { const v = 125 + r() * 130, l = 11 + r() * 9; x.save(); x.translate(L * (.12 + .88 * i / 10), 0); x.rotate((i % 2 ? 1 : -1) * (.5 + r() * .6)); x.fillStyle = `rgb(${v},${v},${v * .93})`; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(l * .5, -l * .42, l, 0); x.quadraticCurveTo(l * .5, l * .42, 0, 0); x.fill(); x.restore(); } x.restore(); }
  x.fillStyle = '#fff'; x.fillRect(0, S - 12, 12, 12); const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
})();
function treeShape(kind, seed, rich = 1) {   // 0 broad oak or elm, 1 small orchard tree, 2 pollard willow, 3 hedge shrub, 4 reeds
  const P = [], N = [], T = [], K = [], I = [], r = rng(seed), V = (x, y, z) => new THREE.Vector3(x, y, z);
  const quad = (o, a, b, k, n, solid) => { const s = P.length / 3; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(o.x + a.x * u + b.x * v, o.y + a.y * u + b.y * v, o.z + a.z * u + b.z * v); N.push(n.x, n.y, n.z); T.push(solid ? .015 : .06 + .47 * (u + 1), solid ? .015 : .06 + .47 * (v + 1)); K.push(k); } I.push(s, s + 1, s + 2, s, s + 2, s + 3); };
  const limb = (a, b, ra, rb, n) => { const d = b.clone().sub(a).normalize(), u = V(d.y, -d.x, .01).normalize(), w = d.clone().cross(u); for (let i = 0; i < n; i++) { const s = P.length / 3; for (const [q, o, t] of [[i, a, ra], [i + 1, a, ra], [i + 1, b, rb], [i, b, rb]]) { const e = q / n * 2 * PI, m = u.clone().multiplyScalar(cos(e)).add(w.clone().multiplyScalar(sin(e))); P.push(o.x + m.x * t, o.y + m.y * t, o.z + m.z * t); N.push(m.x, m.y, m.z); T.push(.015, .015); K.push(0); } I.push(s, s + 1, s + 2, s, s + 2, s + 3); } };
  const done = () => { const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', P, 3], ['normal', N, 3], ['uv', T, 2], ['aK', K, 1]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); g.setIndex(I); return g; };
  if (kind === 4) { for (let i = 0; i < 16 * rich; i++) { const a = r() * 6.28, d = sqrt(r()) * .75, h = .5 + r() * .45, l = (r() - .5) * .5; quad(V(cos(a) * d + l * .5, h, sin(a) * d), V(cos(a * 3) * .022, 0, sin(a * 3) * .022), V(l * .5, h, (r() - .5) * .25), .35 + .5 * r(), V(cos(a) * .4, .8, sin(a) * .4), 1); } return done(); }
  const top = [9, 4.2, 5, 2.2][kind], trunk = [3.4, 1.6, 2.2, .3][kind], wide = [3.7, 2, 1.9, 1.5][kind], girth = [.42, .16, .42, .06][kind], mid = trunk + (top - trunk) * .45, sides = rich > 1 ? 8 : 5;
  limb(V(0, -.3, 0), V(.08, trunk, .05), girth * 1.25, girth * .8, sides);
  const lobes = Array.from({ length: kind ? 5 : 10 }, (_, i) => { const a = i * 2.4 + seed, q = i ? wide * (.42 + .25 * r()) : 0; return [cos(a) * q, trunk + (top - trunk) * (.22 + .62 * r()) * (i ? 1 : 1.2), sin(a) * q, wide * (.4 + .2 * r())]; });
  if (kind < 3) for (const [x, y, z] of lobes) limb(V(.08, trunk * .92, .05), V(x * .85, y, z * .85), girth * .42, girth * .1, rich > 1 ? 5 : 3);
  const n = floor([230, 100, 110, 64][kind] * rich), size = [1.15, .75, .72, .66][kind] / Math.pow(rich, .32);
  for (let i = 0; i < n; i++) {
    const [lx, ly, lz, lr] = lobes[i % lobes.length], u = r() * 2 - 1, a = r() * 6.28, q = sqrt(1 - u * u), m = V(cos(a) * q, u, sin(a) * q), d = .55 + .5 * sqrt(r()), o = V(lx + m.x * lr * d, max(ly + m.y * lr * d * .85, trunk * .75), lz + m.z * lr * d);
    const t = V(r() - .5, r() - .5, r() - .5).normalize(), b = t.clone().cross(m).normalize(), depth = (d - .55) / .5, k = (.32 + .5 * min(1, max(0, (o.y - trunk * .8) / (top - trunk)))) * (.62 + .5 * depth) + .08; quad(o, t.multiplyScalar(size), b.multiplyScalar(size), k, m.add(V(o.x * .3, (o.y - mid) * .3 + .3, o.z * .3)).normalize());
  }
  return done();
}
const leafMat = new THREE.MeshLambertMaterial({ map: leaf, alphaTest: .36, side: THREE.DoubleSide });
leafMat.onBeforeCompile = s => {
  Object.assign(s.uniforms, U);
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aK; varying float vK,vR; varying vec2 vP; uniform float uT;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvK=aK; vP=instanceMatrix[3].xz; vR=fract(vP.x*.137+vP.y*.071); transformed.x+=sin(uT*1.3+position.y+vP.x)*.012*position.y;`);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vK,vR; varying vec2 vP; uniform float uT,uProof; ${NOISE}`)
    .replace('#include <color_fragment>', 'if(vK<.01) diffuseColor=vec4(.1,.075,.05,1.); else diffuseColor.rgb*=mix(vec3(.17,.25,.07),vec3(.3,.33,.1),vR)*(.45+1.1*vK); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.5,.3,.04)*(.3+vK),uProof*.7);')
    .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse*=1.-.62*cloudShade(vP,uT);').replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
};
const depthMat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: leaf, alphaTest: .36 });
const shapeSet = rich => [treeShape(0, 11, rich), treeShape(0, 29, rich), treeShape(1, 5, rich), treeShape(2, 47, rich), treeShape(3, 71, rich), treeShape(4, 13, rich)], shapes = shapeSet(1);

// where they stand
const plants = [], CELL = 60, bins = new Map();
const street = G.roads.find(r => r.name.startsWith('Village street')).pts, sk = street.length - 7, bi = floor(G.streams[0].pts.length * .57), bk = G.streams[0].pts[bi], bt = G.streams[0].pts[bi + 16];
const open = [[...bk, 13], [...bt, 7], [...street[sk], 9], [...street[sk + 2], 7]];      // keep the viewpoints clear
const plant = (k, x, z, s, sy = s, down = .15) => { if (k !== 5 && (G.brookDistance(x, z) < 3.8 || open.some(o => hypot(o[0] - x, o[1] - z) < o[2]))) return; const i = plants.length; plants.push([k, x, G.height(x, z) - down, z, s, sy]); const c = floor(x / CELL) + ',' + floor(z / CELL); (bins.get(c) || bins.set(c, []).get(c)).push(i); };
{
  const r = rng(77), hx = G.W / 2, hz = G.H / 2;
  for (let z = -hz + 6; z < hz - 6; z += 12) for (let x = -hx + 6; x < hx - 6; x += 12) { const a = x + r() * 11, b = z + r() * 11, c = G.classAt(a, b), q = r(); if (c === CLASS.wood) plant(q < .5 ? 0 : 1, a, b, .8 + r() * .75); else if (c === CLASS.orchard && q < .5) plant(2, a, b, .8 + r() * .5); else if (c === CLASS.meadow && q < .012) plant(3, a, b, .9 + r() * .4); }
  for (const s of G.streams) s.pts.forEach(([x, z], i) => { const [tx, tz] = along(s.pts, i); for (const e of [-1, 1]) { if (r() < .42) plant(5, x - tz * e * (2.2 + r() * .7), z + tx * e * (2.2 + r() * .7), .8 + r() * .5, .7 + r() * .5, .55); if (r() < .028) plant(3, x - tz * e * (4 + r() * 2), z + tx * e * (4 + r() * 2), .8 + r() * .5); } });
  for (const [x, z] of G.hedges) { if (G.classAt(x, z) === 7) continue; plant(4, x + r() * 2 - 1, z + r() * 2 - 1, 1.25 + r() * .6, .8 + r() * .5); if (r() < .07) plant(0, x, z, .55 + r() * .4); }
}
// the flat ones: each shape drawn once into a picture
const atlas = (() => {
  const S = 256, rt = new THREE.WebGLRenderTarget(S * 6, S, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), sc = new THREE.Scene(), l = new THREE.DirectionalLight('#fff', 2.6); l.position.set(.2, 1, .7); sc.add(l, new THREE.HemisphereLight('#fff', '#667', 1.3));
  const mat = new THREE.MeshLambertMaterial({ map: leaf, alphaTest: .36, side: THREE.DoubleSide }); mat.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aK; varying float vK;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvK=aK;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vK;').replace('#include <color_fragment>', 'if(vK<.01) diffuseColor=vec4(.3,.22,.14,1.); else diffuseColor.rgb*=vec3(.46,.6,.24)*(.3+1.1*vK);').replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); };
  const box = [[5.6, 11.2], [5.6, 11.2], [3, 6], [3, 6], [2.4, 4.8], [1.4, 2.8]], tm = R.toneMapping; R.toneMapping = THREE.NoToneMapping; R.setRenderTarget(rt); R.setClearColor(0x3c4a1e, 0); R.clear(); R.autoClear = false;
  shapes.forEach((g, i) => { const m = new THREE.Mesh(g, mat), [w, h] = box[i], c = new THREE.OrthographicCamera(-w, w, h, 0, -20, 20); sc.add(m); rt.viewport.set(i * S, 0, S, S); R.setRenderTarget(rt); R.render(sc, c); sc.remove(m); });
  R.autoClear = true; R.setRenderTarget(null); R.toneMapping = tm; return { tex: rt.texture, box };
})();
{
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const A = new Float32Array(plants.length * 4), B = new Float32Array(plants.length * 3); plants.forEach(([k, x, y, z, s, sy], i) => { A.set([x, y, z, k], i * 4); B.set([s * atlas.box[k][0], sy * atlas.box[k][1], (i * .618) % 1], i * 3); });
  g.setAttribute('aA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('aB', new THREE.InstancedBufferAttribute(B, 3)); g.instanceCount = plants.length;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...U, uMap: { value: atlas.tex } },
    vertexShader: `attribute vec4 aA; attribute vec3 aB; uniform vec3 uEye; uniform float uReach; varying vec2 vU; varying float vD,vR,vS; varying vec2 vP; varying vec3 vN; void main(){ vec3 t=uEye-aA.xyz; float d=length(t); vD=d; vP=aA.xz; vR=aB.z; vec2 f=normalize(t.xz+1e-4); vec3 r=vec3(f.y,0.,-f.x)*(aB.z>.5?1.:-1.); vN=vec3(f.x,0.,f.y); vU=vec2((aA.w+(position.x*.98+1.)*.5)/6.,position.y); vS=position.x*(aB.z>.5?1.:-1.); vec3 p=aA.xyz+r*position.x*aB.x+vec3(0.,position.y*aB.y,0.); gl_Position=d<uReach?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: `uniform sampler2D uMap; uniform vec3 uSun,uSunC,uAmb,uHazeOut; uniform float uDen,uT,uProof; varying vec2 vU,vP; varying float vD,vR,vS; varying vec3 vN; ${NOISE}
      void main(){ vec4 t=texture2D(uMap,vU); if(t.a<mix(.42,.2,smoothstep(300.,2500.,vD))) discard; vec3 k=t.rgb/max(t.a,.3); k*=mix(vec3(.5,.66,.38),vec3(.8,.82,.46),vR)*.36; vec3 n=normalize(vN*.75+vec3(vN.z,0.,-vN.x)*vS*.9+vec3(0.,.25+vU.y*.9,0.)); float s=(max(dot(n,uSun),0.)*.8+.2)*(1.-.62*cloudShade(vP,uT));
      vec3 c=k*(uAmb*.62*(.45+.65*vU.y)+uSunC*s*.62); c=mix(c,vec3(.5,.3,.05)*(.3+vU.y),uProof*.7); gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\ngl_FragColor.rgb=mix(uHazeOut,gl_FragColor.rgb,exp(-uDen*uDen*vD*vD)); }` })); m.frustumCulled = false; scene.add(m);
}
const richShapes = { 1: shapes }; let nearTrees = [], nearAt = null;
function setNear(q) {
  for (const m of nearTrees) { scene.remove(m); m.dispose(); }
  richShapes[q.leaves] ||= shapeSet(q.leaves);
  nearTrees = richShapes[q.leaves].map(g => { const m = new THREE.InstancedMesh(g, leafMat, q.trees * 2); m.castShadow = true; m.frustumCulled = false; m.customDepthMaterial = depthMat; scene.add(m); return m; }); nearAt = null;
}
function refreshNear(q) {
  for (const e of town.extras) e.visible = q.extras > 0 && hypot(e.userData.x - cam.position.x, e.userData.z - cam.position.z) < q.extras;
  const { x, y, z } = cam.position; if (nearAt && hypot(x - nearAt[0], y - nearAt[1], z - nearAt[2]) < 12) return; nearAt = [x, y, z];
  const L = [], c = Math.ceil(q.reach / CELL); for (let i = -c; i <= c; i++) for (let j = -c; j <= c; j++) for (const k of bins.get(floor(x / CELL + i) + ',' + floor(z / CELL + j)) || []) { const p = plants[k], d = hypot(p[1] - x, p[2] - y, p[3] - z); if (d < q.reach) L.push([d, p]); }
  L.sort((a, b) => a[0] - b[0]); const n = min(L.length, q.trees * 2), cnt = [0, 0, 0, 0, 0, 0], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), O = new THREE.Vector3(), S = new THREE.Vector3();
  U.uReach.value = L.length > n ? L[n][0] : q.reach;
  for (let i = 0; i < n; i++) { const [k, a, b, e, s, sy] = L[i][1]; nearTrees[k].setMatrixAt(cnt[k]++, M.compose(O.set(a, b, e), Q.setFromAxisAngle(Y, a * 1.7 + e), S.set(s, sy, s))); }
  nearTrees.forEach((m, k) => { m.count = cnt[k]; m.instanceMatrix.needsUpdate = true; });
}

// ---------- standing corn and grass round the eye ----------
const tufts = [[.3, 1], [1.15, 1.9]].map(([step, fat]) => {
  const v = [], I = []; for (let b = 0; b < 6; b++) { const a = b * 2.4, o = v.length / 4, r = b * step * .16; for (const [s, up] of [[-1, 0], [1, 0], [-.7, .6], [.7, .6], [0, 1]]) v.push(cos(a) * r + s * .02 * fat * cos(a * 1.7), up * (1 - b * .05), sin(a) * r + s * .02 * fat * sin(a * 1.7), a); I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('aV', new THREE.Float32BufferAttribute(v, 4)); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(v.length / 4 * 3), 3)); g.setIndex(I);
  const side = { value: 150 }, m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U, uSide: side },
    vertexShader: `attribute vec4 aV; uniform float uSide,uT,uProof; uniform vec3 uEye; uniform sampler2D uColour,uCover,uBrook; varying vec3 vC; varying float vU,vD; ${GROUND_Y} ${NOISE}
      void main(){ float S=${step.toFixed(2)}; vec2 id=vec2(mod(float(gl_InstanceID),uSide),floor(float(gl_InstanceID)/uSide))-uSide*.5+floor(uEye.xz/S); vec2 j=vec2(h2(id+9.1),h2(id+47.3)),c=(id+j)*S,uv=c/uSize+.5; vec4 cr=textureLod(uColour,uv,0.); float k=floor(textureLod(uCover,uv,0.).r*255.+.5);
        float H=k<.5?1.15:k<1.5?1.5:k<2.5?.12:k<3.5?.7:k<4.5?.42:k<5.5?.3:k>7.5?.5:0.; float d=length(c-uEye.xz)/(uSide*S*.5),alt=uEye.y-groundY(c); H*=(.75+.5*h2(id+3.1))*(1.-smoothstep(.55,1.,d+.2*j.x)); if(alt>uSide*S*.45||any(greaterThan(abs(c),uSize*.5-9.))) H=0.;
        float a=j.x*6.28; vec2 b=vec2(aV.x*cos(a)-aV.z*sin(a),aV.x*sin(a)+aV.z*cos(a)); float w=sin(uT*1.6+c.x*.33+c.y*.21)*.06+sin(uT*3.+c.x*1.3)*.02; vec2 lean=(vec2(.09,.03)+w)*aV.y*aV.y*H+vec2(cos(aV.w),sin(aV.w))*aV.y*aV.y*H*.17;
        vec3 p=vec3(c.x+b.x+lean.x,groundY(c)+aV.y*H-.03,c.y+b.y+lean.y); vec3 q=cr.rgb*cr.rgb; vU=aV.y; vC=q*(.75+.5*j.y); if(uProof>.5||textureLod(uBrook,uv,0.).r*15.94<3.3) H=0.; float bl=h2(id+91.7); if(k<1.5&&aV.y>.55&&bl<.03) { H*=.92; } if(k<1.5) vC=mix(vC*vec3(.62,.78,.5),vC*vec3(1.3,1.18,.92),aV.y); vC*=(1.-.62*.7*cloudShade(c,uT))*(k<1.5?1.:.78); if(k<1.5&&aV.y>.85&&bl<.03) vC=bl<.018?vec3(.75,.05,.03):vec3(.12,.2,.75); vD=length(p-uEye); gl_Position=H<.02?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: `uniform vec3 uSun,uSunC,uAmb,uHazeOut; uniform float uDen; varying vec3 vC; varying float vU,vD; void main(){ vec3 c=vC*(.35+.8*vU)*(uAmb*.45+uSunC*(.12+.3*max(uSun.y,0.))); gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\ngl_FragColor.rgb=mix(uHazeOut,gl_FragColor.rgb,exp(-uDen*uDen*vD*vD)); }` })); m.frustumCulled = false; scene.add(m); return { m, g, side };
});

// ---------- villages ----------
const town = buildVillages(THREE, G); scene.add(town.mesh, town.mill, ...town.extras);
town.material.onBeforeCompile = s => { Object.assign(s.uniforms, U);
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aM; varying vec3 vM,vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvM=aM; vW=position;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uProof; varying vec3 vM,vW; ${NOISE}
    float bond(vec2 q,vec2 sz,float gap,out float id){ q/=sz; q.x+=.5*mod(floor(q.y),2.); id=h2(floor(q)); vec2 f=min(fract(q),1.-fract(q))*sz; return smoothstep(gap*.4,gap,min(f.x,f.y)); }`)
    .replace('#include <color_fragment>', `#include <color_fragment>
      { vec2 q=vM.xy; float id=floor(vM.z+.5),px=max(length(dFdx(q)),length(dFdy(q))),r; vec3 c=diffuseColor.rgb; float blot=ns(vW.xz*.7+vW.y*.6),fine=ns(q*14.);
        if(id==1.||id==7.){ c*=.84+.26*blot; c*=mix(1.,.9+.2*fine,1.-smoothstep(.02,.15,px)); float up=q.y-1.2; c=mix(c,c*vec3(.62,.58,.45),(1.-smoothstep(.0,1.,up+blot*.5))*.7);
          if(id==7.){ float post=min(fract(q.x/1.55),1.-fract(q.x/1.55))*1.55,rail=min(abs(up-.42),abs(up-1.75)); float br=abs(fract(q.x/1.55)*1.33-(up-.42))*.8; if(mod(floor(q.x/1.55),3.)>.5) br=9.; float t=min(min(post,rail),br); c=mix(c,vec3(.085,.06,.04)*(.7+.6*fine),(1.-smoothstep(.075,.1+px,t))*(1.-smoothstep(.25,.9,px))); }
          float g=bond(q+vec2(0.,.1),vec2(.55,.3),.03,r); c=mix(c,vec3(.3,.28,.23)*(.7+.5*r)*(.5+.5*g),1.-step(.36,up)); }
        else if(id==2.){ float g=bond(q,vec2(.26,.085),.014,r),k=1.-smoothstep(.02,.07,px); c*=.82+.3*blot; c=mix(c,mix(vec3(.42,.38,.31),c*(.72+.6*r),g),k); }
        else if(id==3.){ float s=ns(vec2(q.x*11.,q.y*1.3)),l=fract(q.y/.85+.12*ns(vec2(q.x*1.5,3.))); c*=(.62+.62*mix(.55,s,1.-smoothstep(.05,.3,px)))*(1.-.28*smoothstep(.8,1.,l)*(1.-smoothstep(.2,.8,px))); c=mix(c,vec3(.07,.11,.03),smoothstep(.55,.85,ns(vW.xz*.55+7.))*.5); }
        else if(id==4.||id==6.){ vec2 z=id==4.?vec2(.22,.3):vec2(.24,.2); float g=bond(q,z,.02,r),k=1.-smoothstep(.05,.2,px); c*=.8+.35*blot; c=mix(c,c*(.72+.55*r)*(.62+.5*fract(q.y/z.y))*(.6+.4*g),k); c=mix(c,vec3(.1,.12,.05),smoothstep(.7,.95,ns(vW.xz*.8+3.))*.4); }
        else if(id==5.){ float g=bond(q,vec2(.62,.34),.03,r),k=1.-smoothstep(.06,.25,px); c*=.8+.35*blot; c=mix(c,c*(.75+.45*r)*(.55+.45*g),k); }
        else if(id==8.){ float a=.5+.5*sin(q.x*9.+step(.5,fract(q.y*5.))*3.14),k=1.-smoothstep(.04,.2,px); c*=mix(.8,(.45+.6*a)*(.6+.6*abs(fract(q.y*10.)-.5)*2.),k); }
        else if(id==9.) c*=.7+.6*mix(.5,ns(vec2(q.x*8.,q.y*8.)),1.-smoothstep(.05,.3,px));
        diffuseColor.rgb=mix(c,vec3(.8,.45,.06)*(.4+dot(c,vec3(.5))),uProof*.7); }`); };

// ---------- sky ----------
const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { ...U, uTop: { value: new THREE.Color() } },
  vertexShader: 'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
  fragmentShader: `varying vec3 d; uniform vec3 uSun,uSunC,uHaze,uHazeOut,uTop; uniform float uT; ${NOISE} float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*ns(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
    void main(){ vec3 v=normalize(d); float y=max(v.y,0.),s=max(dot(v,uSun),0.); vec3 c=mix(uHaze*1.02,uTop,pow(y,.5)); vec2 p=v.xz/(y+.1)*1.05+uT*.0022; float f=fbm(p+fbm(p*.7)*.6),cl=smoothstep(.47,.74,f),sh=fbm(p+uSun.xz*.17); vec3 lit=mix(uSunC*.3+.02,uHaze*.62,smoothstep(.38,.85,sh)); c=mix(c,lit*(.95+.3*pow(s,5.)),cl*smoothstep(.015,.2,y)*.88); c+=uSunC*(pow(s,900.)*4.+pow(s,10.)*.05); gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\ngl_FragColor.rgb=mix(uHazeOut,gl_FragColor.rgb,smoothstep(-.005,.13,v.y)); }` }));
sky.frustumCulled = false; sky.renderOrder = -1; scene.add(sky);

// ---------- the sun as it stood on 1 July at this latitude ----------
function setHour(t) {
  const f = 50.5 * PI / 180, D = 23.1 * PI / 180, h = (t - 12) * PI / 12, up = sin(f) * sin(D) + cos(f) * cos(D) * cos(h), e = -cos(D) * sin(h), n = sin(D) * cos(f) - cos(D) * sin(f) * cos(h), v = U.uSun.value.set(e, max(up, .02), -n).normalize(), k = min(1, max(0, up / .55));
  const c = new THREE.Color('#ff9a4a').lerp(new THREE.Color('#ffe6bd'), min(1, k * 2.2)).lerp(new THREE.Color('#fff6e4'), k), pw = .9 + 2.9 * sqrt(k);
  sun.color.copy(c); sun.intensity = pw; U.uSunC.value.copy(c).multiplyScalar(pw); hemi.intensity = .6 + 1.0 * sqrt(k); hemi.color.set('#9db4d6').lerp(new THREE.Color('#c9d9ea'), k); U.uAmb.value.copy(hemi.color).multiplyScalar(hemi.intensity);
  scene.fog.color.set('#c99f86').lerp(new THREE.Color('#b9c6cc'), min(1, k * 1.6)); sky.material.uniforms.uTop.value.set('#4a638f').lerp(new THREE.Color('#3f74ad'), k); scene.fog.color.multiplyScalar(.95);
  { const o = {}; scene.fog.color.getRGB(o, THREE.SRGBColorSpace); U.uHazeOut.value.r = o.r; U.uHazeOut.value.g = o.g; U.uHazeOut.value.b = o.b; }
  $('hourOut').value = `${floor(t)}:${String(Math.round(t % 1 * 60)).padStart(2, '0')}`; shadowAt = null; dirty = true;
}
let shadowAt = null, dirty = true;
function moveShadow() {
  const alt = max(4, cam.position.y - G.height(cam.position.x, cam.position.z)), reach = min(1100, 130 + alt * 3), f = new THREE.Vector3(); cam.getWorldDirection(f); const x = cam.position.x + f.x * reach * .7, z = cam.position.z + f.z * reach * .7;
  if (shadowAt && hypot(x - shadowAt[0], z - shadowAt[1]) < reach * .12 && abs(reach / shadowAt[2] - 1) < .15) return; shadowAt = [x, z, reach];
  sun.target.position.set(x, G.height(x, z), z); sun.position.copy(U.uSun.value).multiplyScalar(2500).add(sun.target.position); const c = sun.shadow.camera; c.left = c.bottom = -reach; c.right = c.top = reach; c.near = 200; c.far = 5200; c.updateProjectionMatrix(); sun.shadow.normalBias = reach / 700; R.shadowMap.needsUpdate = true;
}

// ---------- moving about ----------
const place = n => G.places.find(p => p.name === n).at, FL = place('Fleurus'), AM = place('Saint-Amand'), HE = place('Heppignies'), WA = place('Wagnelée');
const yard = G.buildings.filter(b => b[5]).sort((a, b) => hypot(a[0] - G.castle[0], a[1] - G.castle[1]) - hypot(b[0] - G.castle[0], b[1] - G.castle[1]))[13];
const VIEWS = {
  'The whole field': [[FL[0] + 250, 330, FL[1] + 1500], [FL[0] - 900, FL[1] - 1500], 'Looking north over Fleurus. The Allied line stood on the high ground beyond, from Heppignies on the left to Saint-Amand on the right.'],
  'The Allied line': [[-1250, 9, 250], FL, 'From the Allied ridge towards Fleurus, across the ground the French had to cross.'],
  'Down at the Orme brook': [[bk[0], 2.3, bk[1]], bt, 'Meadows along the brook in front of the Allied line. The 1770s survey marks the battlefield right here.'],
  'Saint-Amand castle': [[G.castle[0] + 230, 32, G.castle[1] + 260], [G.castle[0], G.castle[1]], 'The castle by Saint-Amand, held by Allied infantry. Its footprint is mapped, its look is our guess.'],
  'A street in Saint-Amand': [[street[sk][0], 2.6, street[sk][1]], street[sk + 5], 'Low houses of daub, timber and brick under steep thatch, as in views painted in Hainaut about 1600. The plots are mapped; which house stood on each is our guess.'],
  'A farmyard': [[yard[0] + Math.sin(yard[4] + .2) * 58, 17, yard[1] + Math.cos(yard[4] + .2) * 58], [yard[0], yard[1]], 'Separate buildings of different heights round a yard, after a farm painted in Hainaut about 1600 and 17th-century farms still standing in the next villages. The outline of the yard is mapped.'],
  'The hidden march': [[AM[0] + 1500, 38, AM[1] + 700], WA, 'From near Ligny, looking along the valley that covered the French right on its way round the Allied flank.'],
  'Fleurus from the south': [[FL[0] - 120, 26, FL[1] + 1050], [FL[0], FL[1] - 200], 'The town as the French army met it, coming up from the Sambre.'],
};
const look = { yaw: 0, pitch: 0 }, keys = new Set(); let fly = null, last = performance.now();
const aim = ([p, to]) => { const y = G.height(p[0], p[2]) + p[1], ty = G.height(to[0], to[1]) + 5, dx = to[0] - p[0], dz = to[1] - p[2]; return { x: p[0], y, z: p[2], yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(ty - y, hypot(dx, dz)) }; };
function go(name, now) { const a = aim(VIEWS[name]); $('note').textContent = VIEWS[name][2]; for (const b of $('views').children) b.setAttribute('aria-pressed', b.textContent === name); if (now) { cam.position.set(a.x, a.y, a.z); look.yaw = a.yaw; look.pitch = a.pitch; } else { let y = look.yaw; while (a.yaw - y > PI) y += 2 * PI; while (a.yaw - y < -PI) y -= 2 * PI; fly = { t: 0, a: { x: cam.position.x, y: cam.position.y, z: cam.position.z, yaw: y, pitch: look.pitch }, b: a }; } }
for (const n of Object.keys(VIEWS)) { const b = document.createElement('button'); b.textContent = n; b.onclick = () => go(n, matchMedia('(prefers-reduced-motion: reduce)').matches); $('views').append(b); }
const touches = new Map();
canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); touches.set(e.pointerId, [e.clientX, e.clientY]); fly = null; canvas.focus({ preventScroll: true }); });
canvas.addEventListener('pointermove', e => { const p = touches.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; touches.set(e.pointerId, [e.clientX, e.clientY]); if (touches.size > 1) { const s = pace() * .012; cam.position.x -= (cos(look.yaw) * dx + sin(look.yaw) * dy) * s; cam.position.z -= (-sin(look.yaw) * dx + cos(look.yaw) * dy) * s; } else { look.yaw += dx * .0032; look.pitch = max(-1.5, min(1.2, look.pitch + dy * .0032)); } });
for (const k of ['pointerup', 'pointercancel']) canvas.addEventListener(k, e => touches.delete(e.pointerId));
canvas.addEventListener('wheel', e => { e.preventDefault(); fly = null; const g = G.height(cam.position.x, cam.position.z) + 1.7, a = max(.5, cam.position.y - g); cam.position.y = g + min(3500, a * Math.exp(e.deltaY * .0012) + (e.deltaY > 0 ? .2 : 0)); }, { passive: false });
addEventListener('keydown', e => { if (/INPUT|SELECT/.test(e.target.tagName)) return; if (/^(Key[WASDQE]|Arrow|Shift)/.test(e.code)) { keys.add(e.code.replace('ShiftRight', 'ShiftLeft')); fly = null; if (e.code.startsWith('Arrow')) e.preventDefault(); } });
addEventListener('keyup', e => keys.delete(e.code.replace('ShiftRight', 'ShiftLeft'))); addEventListener('blur', () => keys.clear());
const pace = () => (12 + max(0, cam.position.y - G.height(cam.position.x, cam.position.z)) * 1.1) * (keys.has('ShiftLeft') ? 4 : 1);

const tags = [...G.places, { name: 'Saint-Amand castle', at: G.castle }, { name: 'Orme brook', at: G.streams[0].pts[floor(G.streams[0].pts.length * .5)] }].map(p => { const e = document.createElement('div'); e.className = 'tag'; e.textContent = p.name; $('tags').append(e); return { e, v: new THREE.Vector3(p.at[0], G.height(p.at[0], p.at[1]) + 34, p.at[1]) }; });
let showNames = true; const V = new THREE.Vector3();
function placeTags() { const used = []; for (const t of tags) { const d = V.copy(t.v).distanceTo(cam.position); t.d = d; } for (const { e, v, d } of [...tags].sort((a, b) => a.d - b.d)) { V.copy(v).project(cam); const x = (V.x + 1) / 2 * innerWidth, y = (1 - V.y) / 2 * innerHeight, ok = showNames && V.z < 1 && d < 7500 && abs(V.x) < 1.05 && abs(V.y) < 1 && !used.some(u => abs(u[0] - x) < 165 && abs(u[1] - y) < 24); e.hidden = !ok; if (ok) { used.push([x, y]); e.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%)`; e.style.opacity = max(.45, 1 - d / 9000); } } }

let Q = DETAIL.medium;
function size() { R.setPixelRatio(min(devicePixelRatio || 1, Q.ratio)); R.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }
function detail(n) { Q = DETAIL[n]; setNear(Q); for (const t of tufts) { t.side.value = Q.tufts; t.g.instanceCount = Q.tufts * Q.tufts; } sun.shadow.mapSize.set(Q.shadow, Q.shadow); sun.shadow.map?.dispose(); sun.shadow.map = null; shadowAt = null; size(); }
$('detail').onchange = e => detail(e.target.value); $('hour').oninput = e => setHour(+e.target.value);
$('names').onclick = e => { showNames = !showNames; e.target.setAttribute('aria-pressed', showNames); };
$('army').onclick = e => { armies.visible = !armies.visible; e.target.setAttribute('aria-pressed', armies.visible); $('armykey').hidden = !armies.visible; };
$('src').onclick = e => { $('credit').hidden = !$('credit').hidden; e.target.setAttribute('aria-pressed', !$('credit').hidden); };
$('proof').onclick = e => { const on = U.uProof.value < .5; U.uProof.value = on ? 1 : 0; e.target.setAttribute('aria-pressed', on); $('key').hidden = !on; };
addEventListener('resize', size);

export function frame(dt) {
  U.uT.value += dt;
  if (fly) { fly.t = min(1, fly.t + dt / 3.2); const s = fly.t * fly.t * (3 - 2 * fly.t), { a, b } = fly, m = (k) => a[k] + (b[k] - a[k]) * s; cam.position.set(m('x'), m('y') + sin(s * PI) * min(500, hypot(a.x - b.x, a.z - b.z) * .1), m('z')); look.yaw = m('yaw'); look.pitch = m('pitch'); if (fly.t === 1) fly = null; }
  const f = (keys.has('KeyW') || keys.has('ArrowUp')) - (keys.has('KeyS') || keys.has('ArrowDown')), s = (keys.has('KeyD') || keys.has('ArrowRight')) - (keys.has('KeyA') || keys.has('ArrowLeft')), v = pace() * dt;
  cam.position.x += (-sin(look.yaw) * f + cos(look.yaw) * s) * v; cam.position.z += (-cos(look.yaw) * f - sin(look.yaw) * s) * v; cam.position.y += ((keys.has('KeyE')) - (keys.has('KeyQ'))) * v;
  cam.position.x = max(-G.W / 2 + 20, min(G.W / 2 - 20, cam.position.x)); cam.position.z = max(-G.H / 2 + 20, min(G.H / 2 - 20, cam.position.z)); cam.position.y = max(G.height(cam.position.x, cam.position.z) + 1.7, cam.position.y);
  cam.rotation.set(look.pitch, look.yaw, 0, 'YXZ'); cam.updateMatrixWorld(); U.uEye.value.copy(cam.position); cam.near = max(.3, (cam.position.y - G.height(cam.position.x, cam.position.z)) * .03); cam.updateProjectionMatrix();
  town.sails.rotation.z = U.uT.value * .5; refreshNear(Q); moveShadow(); R.render(scene, cam); placeTags();
}
detail('medium'); setHour(7); go('The whole field', true);
let n = 0, t0 = performance.now();
const loop = now => { frame(min(.1, (now - last) / 1000)); last = now; if (++n >= 30) { $('fps').textContent = `${Math.round(n * 1000 / (now - t0))} frames a second`; n = 0; t0 = now; } if (!window.STILL) requestAnimationFrame(loop); };
if (!window.STILL) requestAnimationFrame(loop);
window.battlefield = { G, go, frame, setHour, detail, R, plants: plants.length, cam };
