// Everything that is drawn: ground, crops, trees, sky, the crowd, smoke, and the final picture.
import * as THREE from 'three';
import { height, cropAt, HEIGHT_GLSL, PLACES } from './field.js';
import { FOOT, HORSE, FPS } from './clips.js';
import { bakeClips } from './anim.js';
import { soldier, horseman, palette, LOOKROW, VARIANTS, ORIGINS } from './models.js';
const { sin, cos, PI, sqrt, floor, min, max, random, hypot } = Math;
export const SUN = new THREE.Vector3(-.62, .66, -.36).normalize();
const HAZE = new THREE.Color('#c3c8c0');
// 'lod' lists the distances, in metres, at which each man changes to the next entry of LEVELS. The simulation knows nothing of this:
// it only says which clip a man plays and how far through it he is. To add a flat far-off soldier, add an entry to LEVELS and a distance here.
const LEVELS = [0, 1, 2, 3].map(l => (t, k) => t === 'horse' ? horseman(l, k) : soldier(t, l, k));
const JET = [[.07, .02], [.2, .05], [.36, .1], [.52, .15], [.66, .19], [.79, .2], [.89, .17], [.96, .12]];   // place along the jet, share of the smoke
export const QUALITY = {
  low: { ratio: .8, shadow: 1024, grass: 70, lod: [6, 22, 70], samples: 0, smoke: .4, trees: .55, shadowRange: 90 },
  medium: { ratio: 1.1, shadow: 2048, grass: 120, lod: [11, 38, 110], samples: 4, smoke: .5, trees: 1, shadowRange: 130 },
  high: { ratio: 2, shadow: 4096, grass: 170, lod: [18, 70, 190], samples: 4, smoke: .6, trees: 1, shadowRange: 170 },
};
const time = { value: 0 }, wind = { value: new THREE.Vector2(1, 0) };

// ---------- the crowd: one mesh per kind of man and level of detail ----------
const SKIN_HEAD = `
attribute vec4 aBone; attribute vec4 aCol; attribute vec4 iPos; attribute vec4 iAnim; attribute vec4 iTint;
uniform sampler2D uClips; uniform float uT; flat varying vec4 vDress; varying float vLow; varying vec4 vCol; varying vec3 vBind; uniform vec3 uBind[19];
mat4 boneRow(int b, int f){ vec4 a=texelFetch(uClips,ivec2(b*3,f),0),c=texelFetch(uClips,ivec2(b*3+1,f),0),d=texelFetch(uClips,ivec2(b*3+2,f),0); return transpose(mat4(a,c,d,vec4(0.,0.,0.,1.))); }
mat4 boneAt(int b, float f){ int i=int(f); float t=f-float(i); mat4 m=boneRow(b,i); return t<.02?m:m*(1.-t)+boneRow(b,i+1)*t; }
mat4 poseOf(int b){ mat4 m=boneAt(b,iAnim.x); return iAnim.z>.01 ? m*(1.-iAnim.z)+boneAt(b,iAnim.y)*iAnim.z : m; }
float own(float k){ return fract(sin(iTint.y*k+k)*43758.5453); }
void turn(inout vec3 v, float a){ float c=cos(a), s=sin(a); v=vec3(c*v.x+s*v.z,v.y,c*v.z-s*v.x); }
#ifdef FOOT
#define HEAD 2
#else
#define HEAD 13
#endif
void placeMan(inout vec3 p, inout vec3 n){
  int b=int(aBone.x+.5); int part=int(aBone.w+.5);
  if(b==HEAD){                                     // hat set, hair length and the way he looks are his own
    if(part==6||part==7){ turn(p,(own(3.1)-.5)*1.1); p.xz*=.94+.14*own(5.7); p.y+=p.x*(own(7.3)-.5)*.22; }
    if(part==5){ p.y=max(p.y,-.17+.2*own(9.1)*own(4.4)); p.xz*=.93+.13*own(8.2); }
    float look=(own(2.3)-.5)*.5+(own(11.9)-.5)*.9*smoothstep(.55,.95,sin(uT*(.13+.16*own(6.1))+own(1.7)*40.)); turn(p,look); turn(n,look); p.yz+=vec2(-p.z,p.y)*(own(12.7)-.5)*.16;
  }
  if(part==19&&own(13.3)>.62) p=vec3(0.,.1,0.);    // not everyone still has his knapsack
 mat4 m=poseOf(b); vec4 q=m*vec4(p,1.); vec3 k=mat3(m)*n;
  float w2=aBone.z/255.; vCol=aCol; vBind=position+float(b)*.37;
  if(w2>.004){ int c=int(aBone.y+.5); mat4 m2=poseOf(c); vec4 q2=m2*vec4(p+uBind[b]-uBind[c],1.); q=mix(q,q2,w2); k=mix(k,mat3(m2)*n,w2); }
  float slot=aBone.w; int fl=int(iAnim.w+.5); bool plug=slot>14.5&&slot<15.5||slot>99.;
  #ifdef FOOT
  if((plug&&(fl&1)==0)||((fl&2)!=0&&(b==11||b==12))) q.xyz=vec3(0.,.9,0.);
  #endif
  if(slot>99.) slot-=106.;
  float s=1.+(iTint.y-.5)*.12; q.xyz*=s; float bulk=(own(15.1)-.5)*.13; if(b<11||b>11) q.xz*=1.+bulk*.6;
  q.x+=q.y*(fract(iTint.y*61.7)-.5)*.045; q.z+=q.y*(fract(iTint.y*83.3)-.5)*.05; vLow=q.y;
  // main.js works out the same lean and turn, so that the smoke leaves this man's own muzzle
  float hd=iPos.w+(fract(iTint.y*97.1)-.5)*.16, c=cos(hd), d=sin(hd); p=vec3(c*q.x+d*q.z,q.y,-d*q.x+c*q.z)+iPos.xyz; n=vec3(c*k.x+d*k.z,k.y,-d*k.x+c*k.z);
  if(!(dot(n,n)>1e-6)) n=vec3(0.,1.,0.);
  vDress=vec4(iTint.x,slot==19.?8.:slot,iTint.y,iTint.z);
}`;
function patch(mat, clips, dress, foot, depth, near) {
  mat.defines = { ...(mat.defines || {}), ...(foot ? { FOOT: 1 } : {}), ...(near ? { NEAR: 1 } : {}) };
  mat.onBeforeCompile = sh => {
    sh.uniforms.uClips = { value: clips }; sh.uniforms.uT = time; sh.uniforms.uBind = { value: ORIGINS(foot).map(o => new THREE.Vector3(...o)) }; sh.uniforms.uDress = { value: dress };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + SKIN_HEAD);
    if (depth) sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position; vec3 nn=vec3(0.,1.,0.); placeMan(transformed,nn);');
    else {
      sh.vertexShader = sh.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normal; vec3 posed=position; placeMan(posed,objectNormal);').replace('#include <begin_vertex>', 'vec3 transformed=posed;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uDress; flat varying vec4 vDress; varying float vLow; varying vec4 vCol; varying vec3 vBind; float hs(float n){return fract(sin(n*78.233)*43758.5453);} float h3(vec3 p){p=fract(p*.3183099+vec3(.1,.2,.3));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));} float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}')
        .replace('#include <color_fragment>', `int sl=int(vDress.y+.5); vec3 dc=texelFetch(uDress,ivec2(sl,int(vDress.x+.5)),0).rgb; dc*=dc; float sd=vDress.z;
          float q1=hs(sd*91.+float(sl)), q2=hs(sd*29.+7.*float(sl));
          if(sl==0){ dc*=.72+.46*q1; dc=mix(dc,dc*vec3(1.16,1.,.78),q2*.7); }                       // faded, darker or browner cloth
          if(sl==1) dc*=.7+.5*q1;
          if(sl==2) dc=q2<.45?dc*(.75+.4*q1):q2<.7?vec3(.16,.11,.07)*(.7+.6*q1):q2<.88?vec3(.3,.27,.22)*(.7+.5*q1):vec3(.09,.09,.1);
          if(sl==3) dc=q2<.55?dc*(.8+.4*q1):q2<.8?vec3(.42,.39,.32)*(.7+.4*q1):vec3(.13,.11,.1);
          if(sl==6) dc=mix(vec3(.012,.011,.01),vec3(.085,.055,.035),q1*q1);                        // black felt, some gone brown
          if(sl==7&&q1>.55) dc=vec3(.02,.017,.014); if(sl==8) dc*=.6+.65*q1; if(sl==9) dc*=.65+.7*q1; if(sl==12) dc*=.7+.35*q1; if(sl==4) dc*=.86+.24*hs(sd*17.); if(sl==5) dc=mix(dc,mix(vec3(.02,.014,.01),vec3(.3,.18,.08),hs(sd*37.)),.75);
          if(sl==13) dc*=.9; if(sl==13||sl==14){ float h=hs(sd*53.); vec3 bay=vec3(.13,.055,.022), blk=vec3(.02,.017,.015), ch=vec3(.24,.1,.04), gr=vec3(.42,.4,.37); vec3 k=h<.45?bay:h<.72?blk:h<.92?ch:gr; dc=sl==13?k*(h<.45?mix(.22,1.,smoothstep(.35,.8,vLow)):1.)*(.8+.35*hs(sd*71.)):(h<.92?vec3(.012):k*.5); }
          dc=mix(dc,vec3(.15,.11,.07),(1.-smoothstep(.0,.75,vLow))*.45); dc=mix(dc,vec3(.05,.045,.04),vDress.w*.22);
          if(sl==20) dc=vec3(1.); vec3 vc=clamp(vCol.rgb,0.,1.); dc*=vc*vc*2.; dc*=mix(.72,1.,smoothstep(.0,.9,vLow));
          #ifdef NEAR
          float fine=1.-smoothstep(4.,14.,length(vViewPosition)); bool cloth=sl<4||sl==12||sl==16||sl==6||sl==8;
          if(cloth) dc*=1.+((n3(vBind*26.+sd*60.)-.5)*.34+(n3(vBind*420.)-.5)*.34*fine); if(sl==5) dc*=.72+.56*n3(vec3(vBind.x*260.,vBind.y*9.,vBind.z*260.)); if(sl==4) dc*=.93+.14*n3(vBind*170.); if(sl==9) dc*=.75+.5*n3(vec3(vBind.xy*160.,vBind.z*9.));
          #endif
          diffuseColor.rgb=dc;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=sl==10||sl==15?.46:sl==17?.38:sl==20?.12:sl==13?.56:sl==4?.62:sl==11?.5:sl==8||sl==9?.6:.96;')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          #ifdef NEAR
          if(cloth&&fine>.01){ float e=n3(vBind*380.)*.0007+n3(vBind*60.)*.0012; vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition); vec3 r1=cross(dy,normal),r2=cross(normal,dx); float dt=dot(dx,r1); normal=normalize(abs(dt)*normal-fine*.8*sign(dt)*(dFdx(e)*r1+dFdy(e)*r2)); }
          #endif`)
        .replace('#include <aomap_fragment>', `float ao=clamp(vCol.a,0.,1.);
          #ifndef NEAR
          ao=mix(1.,ao,.6);
          #endif
 reflectedLight.indirectDiffuse*=ao; reflectedLight.directDiffuse*=mix(1.,ao,.3); reflectedLight.directSpecular=min(reflectedLight.directSpecular*ao,vec3(1.));`)
        .replace('#include <opaque_fragment>', 'outgoingLight=clamp(outgoingLight,vec3(0.),vec3(3.)); if(outgoingLight.r!=outgoingLight.r) outgoingLight=vec3(.05);\n#include <opaque_fragment>');
    }
  };
  mat.customProgramCacheKey = () => (foot ? 'foot' : 'horse') + (depth ? 'D' : '') + (near ? 'N' : ''); return mat;
}
class Crowd {
  constructor(geo, clips, dress, foot, cap, near) {
    const g = this.g = new THREE.InstancedBufferGeometry(); for (const k of ['position', 'normal', 'aBone', 'aCol']) g.setAttribute(k, geo.attributes[k]); g.setIndex(geo.index);
    this.a = ['iPos', 'iAnim', 'iTint'].map(k => { const b = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, b); return b; });
    this.mesh = new THREE.Mesh(g, patch(near ? new THREE.MeshStandardMaterial({ metalness: 0 }) : new THREE.MeshLambertMaterial(), clips, dress, foot, false, near)); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.customDepthMaterial = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), clips, dress, foot, true); this.n = 0; this.cap = cap;
  }
  put(x, y, z, h, fa, fb, bl, fl, row, seed, dirt) {
    if (this.n >= this.cap) return; const o = this.n++ * 4, [p, a, t] = [this.a[0].array, this.a[1].array, this.a[2].array];
    p[o] = x; p[o + 1] = y; p[o + 2] = z; p[o + 3] = h; a[o] = fa; a[o + 1] = fb; a[o + 2] = bl; a[o + 3] = fl; t[o] = row; t[o + 1] = seed; t[o + 2] = dirt;
  }
  done() { this.g.instanceCount = this.n; this.mesh.visible = this.n > 0; for (const b of this.a) { b.clearUpdateRanges(); b.addUpdateRange(0, this.n * 4); b.needsUpdate = true; } }
}

// ---------- the picture ----------
export class View {
  constructor(canvas) {
    this.scale = 1; this.alpha = 1; this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFShadowMap; this.r.autoClear = false;
    this.r.toneMapping = THREE.NoToneMapping; this.r.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.scene = new THREE.Scene(); this.scene.fog = new THREE.FogExp2(HAZE.clone().multiplyScalar(.92), .00135);
    this.cam = new THREE.PerspectiveCamera(42, 1, .3, 4000); this.eye = { x: 0, z: -175, yaw: 0, dist: 105, tilt: 0 }; this.goal = { ...this.eye };
    this.scene.add(this.hemi = new THREE.HemisphereLight('#c4d4e6', '#6f6a45', 1.55));
    const s = this.sun = new THREE.DirectionalLight('#ffe9c6', 3.6); s.castShadow = true; s.shadow.bias = -.00012; s.shadow.normalBias = .05; this.scene.add(s, s.target);
    this.dress = palette(); this.footClips = bakeClips('foot'); this.horseClips = bakeClips('horse');
    this.ground(); this.sky(); this.plants(); this.village(); this.smokeInit(); this.finish(); this.lines();
  }
  remember(sim) { this.ox.set(sim.x); this.oz.set(sim.z); }
  setQuality(name) {
    const q = this.q = QUALITY[name]; this.qName = name; this.r.setPixelRatio(min(devicePixelRatio || 1, q.ratio) * this.scale); this.sun.shadow.mapSize.set(q.shadow, q.shadow); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null;
    const R = q.shadowRange, c = this.sun.shadow.camera; c.left = c.bottom = -R; c.right = c.top = R; c.near = 1; c.far = 700; c.updateProjectionMatrix();
    this.grass.geometry.instanceCount = q.grass * q.grass; this.grass.material.uniforms.uSide.value = q.grass; for (const t of this.trees) t.count = floor(t.userData.full * q.trees); this.size();
  }
  size() {
    const w = innerWidth, h = innerHeight; if (!w || !h) return; this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); const v = this.r.getDrawingBufferSize(new THREE.Vector2());
    this.rt?.dispose(); this.rs?.dispose(); this.rt?.depthTexture?.dispose();
    this.rt = new THREE.WebGLRenderTarget(v.x, v.y, { type: THREE.HalfFloatType, samples: this.q.samples, depthTexture: new THREE.DepthTexture(v.x, v.y, THREE.UnsignedIntType) });
    this.rs = new THREE.WebGLRenderTarget(max(2, floor(v.x * this.q.smoke)), max(2, floor(v.y * this.q.smoke)), { type: THREE.HalfFloatType, depthBuffer: false });
    this.smoke.material.uniforms.uDepth.value = this.rt.depthTexture; this.smoke.material.uniforms.uRes.value.set(this.rs.width, this.rs.height); this.fin.uniforms.uScene.value = this.rt.texture; this.fin.uniforms.uSmoke.value = this.rs.texture;
  }

  ground() {
    // corn and grass flattened by the men who have stood or marched there
    this.treadN = 512; const tread = this.tread = new THREE.DataTexture(new Uint8Array(512 * 512), 512, 512, THREE.RedFormat); tread.magFilter = tread.minFilter = THREE.LinearFilter; tread.needsUpdate = true; this.treadT = 0;
    const N = 2048, W = 1500, d = new Uint8Array(N * N * 4), tone = [[.155, .165, .062], [.41, .305, .125], [.225, .168, .105], [.135, .172, .066], [.36, .29, .19]];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const [c, s] = cropAt((i + .5) / N * W - W / 2, (j + .5) / N * W - W / 2), t = tone[c], k = .86 + .28 * s, o = (j * N + i) * 4; for (let q = 0; q < 3; q++) d[o + q] = min(255, sqrt(t[q] * k) * 255); d[o + 3] = [40, 240, 8, 95, 0][c]; }
    const crops = this.crops = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); crops.magFilter = crops.minFilter = THREE.LinearFilter; crops.wrapS = crops.wrapT = THREE.MirroredRepeatWrapping; crops.generateMipmaps = true; crops.minFilter = THREE.LinearMipmapLinearFilter; crops.anisotropy = 8; crops.needsUpdate = true;
    const g = new THREE.PlaneGeometry(3000, 3000, 340, 340); g.rotateX(-PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i))); g.computeVertexNormals();
    const m = new THREE.MeshLambertMaterial(); m.onBeforeCompile = sh => {
      sh.uniforms.uCrops = { value: crops }; sh.uniforms.uTread = { value: this.tread };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vW; uniform sampler2D uCrops,uTread; float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}`)
        .replace('#include <color_fragment>', `vec2 w=vW.xz; float d=length(vViewPosition); float n1=ns(w*.05),n2=ns(w*.6),n3=ns(w*5.),n4=ns(w*22.); vec4 cr=texture2D(uCrops,(w+vec2(n2-.5+(n3-.5)*.7,ns(w*.7+31.)-.5+(n4-.5)*.5)*1.9)/1500.+.5); vec3 c=cr.rgb*cr.rgb; float tall=smoothstep(.55,.9,cr.a); float tr=texture2D(uTread,w/920.+.5).r*step(abs(w.x),459.)*step(abs(w.y),459.);
          float near=1.-smoothstep(25.,140.,d); c*=.8+.4*n1; c*=mix(1.,.55+.9*mix(n3,n4,.5),near*.8); c*=.86+.28*n2; vec2 rw=vec2(w.x*.94+w.y*.34,-w.x*.34+w.y*.94); float row=.5+.5*sin(rw.x*4.5); c*=mix(1.,.82+.3*row,tall*(1.-smoothstep(30.,110.,d)));
          c=mix(c,c*vec3(1.18,1.02,.7),n1*.35*(1.-tall)); c*=.9+.22*ns(w*.013+7.); c=mix(c,mix(c*vec3(.86,.82,.78),vec3(.25,.19,.12),.4*n3+.15),tr*.75); diffuseColor.rgb=c;`);
    };
    const q = this.land = new THREE.Mesh(g, m); q.receiveShadow = true; this.scene.add(q);
    // standing crops and grass: tufts that follow the camera and take their height from the crop map
    const blades = [], idx = []; for (let b = 0; b < 7; b++) { const a = b * 2.4, o = blades.length / 4, r = b * .055, s = 1 - b * .06; for (const [side, up] of [[-1, 0], [1, 0], [-.7, .6], [.7, .6], [0, 1]]) blades.push(cos(a) * r + side * .017 * cos(a * 1.7), up * s, sin(a) * r + side * .017 * sin(a * 1.7), a); idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4); }
    const gg = new THREE.InstancedBufferGeometry(); gg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(blades.length / 4 * 3), 3)); gg.setAttribute('aB', new THREE.Float32BufferAttribute(blades, 4)); gg.setIndex(idx); gg.instanceCount = 1;
    const mat = new THREE.ShaderMaterial({
      uniforms: { uSide: { value: 100 }, uEye: { value: new THREE.Vector2() }, uCrops: { value: crops }, uTread: { value: tread }, uT: time, uWind: wind, uSun: { value: SUN }, uFade: { value: 1 } }, side: THREE.DoubleSide,
      vertexShader: `attribute vec4 aB; uniform float uSide,uT,uFade; uniform vec2 uEye,uWind; uniform sampler2D uCrops,uTread; varying vec3 vC; varying float vU; ${HEIGHT_GLSL}
        float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
        void main(){ float S=.36; vec2 id=vec2(mod(float(gl_InstanceID),uSide),floor(float(gl_InstanceID)/uSide))-uSide*.5+floor(uEye/S); vec2 j=vec2(h(id),h(id+7.3)); vec2 c=(id+j)*S; vec4 cr=textureLod(uCrops,c/1500.+.5,0.);
          float tall=cr.a, H=tall>.8?1.02:tall>.3?.42:tall>.1?.13:.0; float d=length(c-uEye)/(uSide*S*.5); H*=(.75+.5*h(id+3.1))*(1.-smoothstep(.45,1.,d+.3*h(id+1.7)-.15))*uFade*(1.-.8*textureLod(uTread,c/920.+.5,0.).r*(.7+.3*h(id+5.))); float a=j.x*6.28; vec2 b=vec2(aB.x*cos(a)-aB.z*sin(a),aB.x*sin(a)+aB.z*cos(a))*(tall>.8?.62:1.35);
          float sway=sin(uT*1.7+c.x*.35+c.y*.2)*.05+sin(uT*3.1+c.x*1.3)*.02; vec2 lean=(uWind*.05+sway*normalize(uWind+.001))*aB.y*aB.y*H*2.+vec2(cos(aB.w),sin(aB.w))*aB.y*aB.y*H*.16;
          vec3 p=vec3(c.x+b.x+lean.x,groundY(c)+aB.y*H-.02,c.y+b.y+lean.y); vec3 k=cr.rgb*cr.rgb; vU=aB.y; vC=k*(tall>.8?1.2:1.35)*(.78+.44*j.y); if(tall>.8) vC=mix(vC*vec3(.75,.85,.6),vC*vec3(1.25,1.12,.85),aB.y);
          gl_Position=H<.01?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: `varying vec3 vC; varying float vU; void main(){ gl_FragColor=vec4(vC*(.45+.95*vU)*vec3(1.55,1.45,1.25),1.); }`,
    });
    this.grass = new THREE.Mesh(gg, mat); this.grass.frustumCulled = false; this.scene.add(this.grass);
  }

  sky() {
    const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { uSun: { value: SUN }, uT: time, uHaze: { value: HAZE } },
      vertexShader: 'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
      fragmentShader: `varying vec3 d; uniform vec3 uSun,uHaze; uniform float uT; float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
        float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
        void main(){ vec3 v=normalize(d); float y=max(v.y,0.); vec3 c=mix(vec3(.56,.68,.78),vec3(.16,.31,.53),pow(y,.55)); float s=max(dot(v,uSun),0.);
          vec2 p=v.xz/(y+.12)*1.15+uT*.0025; float f=fbm(p+fbm(p*.7)*.6), cl=smoothstep(.46,.74,f), sh=fbm(p+uSun.xz*.16+3.1*0.); vec3 lit=mix(vec3(.98,.94,.86),vec3(.5,.53,.58),smoothstep(.4,.95,sh+.12*(f-.5)));
          c=mix(c,lit*(.92+.25*pow(s,4.)),cl*smoothstep(.02,.2,y)*.9); c+=vec3(1.,.8,.52)*(pow(s,350.)*3.+pow(s,9.)*.16); c=mix(uHaze*.92,c,smoothstep(-.01,.24,v.y)); gl_FragColor=vec4(c,1.); }` });
    const s = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), m); s.frustumCulled = false; s.renderOrder = -1; this.scene.add(s);
  }

  plants() {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.clearRect(0, 0, 128, 128);
    for (let i = 0; i < 90; i++) { const a = random() * 6.3, r = sqrt(random()) * 50, v = 130 + random() * 110; x.fillStyle = `rgb(${v},${v},${v})`; x.save(); x.translate(64 + cos(a) * r, 64 + sin(a) * r); x.rotate(random() * 6); x.beginPath(); x.ellipse(0, 0, 9, 4.5, 0, 0, 7); x.fill(); x.restore(); }
    const leaf = new THREE.CanvasTexture(c); this.trees = [];
    const make = (poplar, seed) => {
      const P = [], N = [], U = [], K = [], I = [], v = new THREE.Vector3(); let sd = seed; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      const quad = (o, a, b, col, nrm) => { const k = P.length / 3; for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(o.x + a.x * s + b.x * t, o.y + a.y * s + b.y * t, o.z + a.z * s + b.z * t); N.push(nrm.x, nrm.y, nrm.z); U.push(col < 0 ? .5 : (s + 1) / 2, col < 0 ? .5 : (t + 1) / 2); K.push(col < 0 ? 0 : col); } I.push(k, k + 1, k + 2, k, k + 2, k + 3); };
      for (let a = 0; a < 3; a++) { const q = a / 3 * PI; quad(v.clone().set(0, poplar ? 2.5 : 1.7, 0), new THREE.Vector3(cos(q) * .2, 0, sin(q) * .2), new THREE.Vector3(0, poplar ? 2.5 : 1.9, 0), -1, new THREE.Vector3(cos(q + 1.5), .2, sin(q + 1.5))); }
      const lobes = poplar ? [[0, 6.5, 0, 1.3, 5.4]] : Array.from({ length: 6 }, (_, k) => [cos(k * 1.05 + seed) * 1.7, 4 + R() * 2.2, sin(k * 1.05 + seed) * 1.7, 1.9, 1.7]);
      for (let k = 0; k < (poplar ? 90 : 130); k++) { const [lx, ly, lz, lr, lh] = lobes[k % lobes.length], u = R() * 2 - 1, a = R() * 6.28, q = sqrt(1 - u * u), n = new THREE.Vector3(cos(a) * q, u, sin(a) * q), rr = .7 + .35 * R(); const taper = poplar ? 1 - max(0, u) * .55 : 1; const o = new THREE.Vector3(lx + n.x * lr * rr * taper, ly + n.y * lh * rr, lz + n.z * lr * rr * taper), s = poplar ? .62 : .95; const t = new THREE.Vector3(R() - .5, R() - .5, R() - .5).normalize(), b = t.clone().cross(n).normalize(); quad(o, t.multiplyScalar(s), b.multiplyScalar(s), .55 + .45 * min(1, max(0, (o.y - 2) / 7)) * (.8 + R() * .3), n.clone().add(new THREE.Vector3(o.x * .25, .5, o.z * .25)).normalize()); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 1)); g.setIndex(I); return g;
    };
    const mat = new THREE.MeshLambertMaterial({ map: leaf, alphaTest: .45, side: THREE.DoubleSide }); mat.onBeforeCompile = sh => { sh.uniforms.uT = time;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aK; varying float vK; varying float vR; uniform float uT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvK=aK; vR=fract(instanceMatrix[3].x*.137+instanceMatrix[3].z*.071); transformed.x+=sin(uT*1.3+position.y+instanceMatrix[3].x)*.012*position.y;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vK; varying float vR;').replace('#include <color_fragment>', 'if(vK<.01) diffuseColor=vec4(.09,.065,.045,1.); else diffuseColor.rgb*=mix(vec3(.1,.17,.045),vec3(.17,.2,.05),vR)*(.35+1.1*vK);').replace('faceDirection = gl_FrontFacing ? 1.0 : - 1.0', 'faceDirection = 1.0'); };
    const lists = [[], [], [], []], put = (k, px, pz, s, sy = s) => lists[k].push([px, pz, s, sy]);
    let sd = 7; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647, clear = (a, b) => Math.abs(a) < 285 && Math.abs(b) < 215;
    for (let i = 0; i < 520; i++) { const a = R() * 6.28, r = 330 + R() * R() * 900, px = cos(a) * r + sin(i) * 40, pz = sin(a) * r; if (!clear(px, pz)) put(i % 2, px, pz, .9 + R() * .8); }
    for (const [cx, cz, rx, n] of PLACES.woods) for (let i = 0; i < n; i++) { const a = R() * 6.28, r = sqrt(R()) * rx; put(i % 2, cx + cos(a) * r, cz + sin(a) * r, 1 + R() * .8); }
    for (let k = 0; k < 46; k++) { const z = -420 + k * 18; if (Math.abs(z) > 190) put(2, 210 + 40 * sin(z * .008) + z * .12 + 6, z, 1.1 + R() * .3); }
    for (const [ax, az, bx, bz] of PLACES.hedges) { const L = hypot(bx - ax, bz - az); for (let t = 0; t < L; t += 2.3) put(3, ax + (bx - ax) * t / L + R(), az + (bz - az) * t / L + R(), .42 + R() * .14, .3 + R() * .1); }
    [make(false, 11), make(false, 29), make(true, 5), make(false, 47)].forEach((g, k) => { const L = lists[k].sort((a, b) => hypot(a[0], a[1]) - hypot(b[0], b[1])), m = new THREE.InstancedMesh(g, mat, L.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0); L.forEach(([a, b, s, sy], i) => m.setMatrixAt(i, M.compose(new THREE.Vector3(a, height(a, b) - (k === 3 ? .5 : .1), b), Q.setFromAxisAngle(Y, i * 2.4), new THREE.Vector3(s, sy, s)))); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.userData.full = L.length; m.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: leaf, alphaTest: .45 }); this.trees.push(m); this.scene.add(m); });
  }

  village() {
    const parts = [], col = (g, c) => { const n = g.attributes.position.count, a = new Float32Array(n * 3), k = new THREE.Color(c); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; };
    const roof = (w, h, d) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2); return g; };
    const house = (x, z, r, w, d, h, wall, rf, spire) => { const y = height(x, z) - .4, add = (g, c) => { g.rotateY(r); g.translate(x, y, z); parts.push(col(g, c)); }, b = new THREE.BoxGeometry(w, h, d); b.translate(0, h / 2, 0); add(b, wall); const t = roof(w + .7, w * .62, d + .6); t.translate(0, h, 0); add(t, rf); const ch = new THREE.BoxGeometry(.8, 2, .8); ch.translate(w * .2, h + w * .5, d * .3); add(ch, '#7a4a3a');
      for (let k = -1; k <= 1; k++) { const o = new THREE.BoxGeometry(w + .08, 1.1, .9); o.translate(0, h * .5, k * d * .3); add(o, '#2b2622'); }
      if (spire) { const q = new THREE.BoxGeometry(6, 19, 6); q.translate(0, 9.5, -d / 2 - 3); add(q, '#8d8577'); const p = new THREE.ConeGeometry(4.6, 15, 4); p.rotateY(PI / 4); p.translate(0, 26.5, -d / 2 - 3); add(p, '#3f444c'); } };
    let s = 3; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (const [cx, cz, n, church] of PLACES.villages) { if (church) house(cx, cz, .3, 11, 24, 9, '#9a9182', '#4a4c52', 1); for (let i = 0; i < n; i++) { const a = i / n * 6.28 + R(), r = 28 + R() * 48; house(cx + cos(a) * r, cz + sin(a) * r * .7, R() * 3, 6 + R() * 2, 9 + R() * 7, 3 + R(), ['#cfc4ab', '#b9a98b', '#a5614a', '#d8d0bd'][i % 4], i % 3 ? '#7d6a48' : '#7a3b2a'); } }
    for (const a of PLACES.farms) house(...a);
    const n = parts.reduce((a, g) => a + g.attributes.position.count, 0), G = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color']) { const a = new Float32Array(n * 3); let o = 0; for (const g of parts) { a.set(g.attributes[k].array, o); o += g.attributes[k].array.length; } G.setAttribute(k, new THREE.BufferAttribute(a, 3)); }
    const m = new THREE.Mesh(G, new THREE.MeshLambertMaterial({ vertexColors: true })); m.castShadow = m.receiveShadow = true; this.scene.add(m);
    const mill = new THREE.Group(), L = c => new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide }), body = new THREE.Mesh(new THREE.BoxGeometry(4.6, 6.5, 5), L('#6b5743')), rf = new THREE.Mesh(roof(5, 3, 5.6), L('#4b4034')), post = new THREE.Mesh(new THREE.CylinderGeometry(.5, 1.8, 4, 6), L('#4b4034')); body.position.y = 7; rf.position.y = 10.2; post.position.y = 2; this.sails = new THREE.Group(); this.sails.position.set(0, 8.6, 3);
    for (let k = 0; k < 4; k++) { const a = new THREE.Mesh(new THREE.BoxGeometry(.2, 8.5, .15), L('#4b4034')), c = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 6.5), L('#cbbfa4')); a.position.y = 4.2; c.position.set(.85, 5, 0); const h = new THREE.Group(); h.add(a, c); h.rotation.z = k * PI / 2; this.sails.add(h); }
    mill.add(body, rf, post, this.sails); { const [mx, mz] = PLACES.mill; mill.position.set(mx, height(mx, mz), mz); } mill.rotation.y = 2.5; mill.traverse(o => { o.castShadow = true; }); this.scene.add(mill);
  }

  // ---------- smoke: thickness follows from the powder burnt ----------
  // A shot is a jet that becomes a cloud. For the first seconds it is drawn as a string of parcels along the line of the barrel, the
  // first out furthest ahead; their share of the smoke then passes to one long-lived cloud in the same place. A jet's reach grows
  // with the fourth root of time, because the push of the shot is shared with ever more air. It is a quarter as wide as it is long.
  smokeInit() {
    const N = this.SN = 20000, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.sa = ['aO', 'aD'].map(k => { const b = new THREE.InstancedBufferAttribute(new Float32Array(N * 4).fill(-1e4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, b); return b; }); { const b = new THREE.InstancedBufferAttribute(new Float32Array(N * 2), 2).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aJ', b); this.sa.push(b); } this.si = this.ji = 0; this.sLast = 0; g.instanceCount = N;
    const S = 128, c = new Uint8Array(S * S * 4), H = (i, j, p) => { const s = sin((i % p) * 127.1 + (j % p) * 311.7 + p) * 43758.5453; return s - floor(s); }, vn = (x, y, p) => { const i = floor(x), j = floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return (H(i, j, p) * (1 - u) + H(i + 1, j, p) * u) * (1 - v) + (H(i, j + 1, p) * (1 - u) + H(i + 1, j + 1, p) * u) * v; };
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { let a = 0, w = .55, p = 4; for (let k = 0; k < 5; k++) { a += w * vn(i / S * p, j / S * p, p); w *= .52; p *= 2; } const o = (j * S + i) * 4; c[o] = c[o + 1] = c[o + 2] = min(255, a * 235); c[o + 3] = 255; }
    const t = new THREE.DataTexture(c, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
    const m = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { uNow: { value: 0 }, uWind: wind, uTex: { value: t }, uDepth: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uNF: { value: new THREE.Vector2(.3, 4000) }, uSun: { value: SUN }, uHaze: { value: HAZE } },
      vertexShader: `attribute vec4 aO,aD; attribute vec2 aJ; uniform float uNow; uniform vec2 uWind; uniform vec3 uSun; varying vec2 vP; varying vec4 vI; varying float vZ,vR,vG,vHot; varying vec3 vL; ${HEIGHT_GLSL}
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
      fragmentShader: `uniform sampler2D uTex,uDepth; uniform vec2 uRes,uNF; uniform vec3 uHaze; varying vec2 vP; varying vec4 vI; varying float vZ,vR,vG,vHot; varying vec3 vL;
        void main(){ float q=dot(vP,vP); if(q>1.) discard; float z=texture2D(uDepth,gl_FragCoord.xy/uRes).x; z=uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x)); float soft=clamp((z-vZ+vR*.35)/(vR*.9),0.,1.); if(soft<=0.) discard;
          if(vI.w>=0.){ float e=texture2D(uTex,vP*.3+vI.y*7.+vI.z*3.).r, f=pow(1.-q,1.6)*smoothstep(.15,.6,e+.5-q*.6)*vI.w; gl_FragColor=vec4(mix(vec3(4.2,1.3,.25),vec3(7.,4.6,1.9),f)*f*soft,f*.35*soft); return; }
          vec2 uv=vP*.27+vI.y*vec2(7.3,3.9); float n=texture2D(uTex,uv+vI.z*.006).r, n2=texture2D(uTex,uv*2.6-vI.z*.012).r; float body=pow(1.-q,1.15)*2.1; float n3=texture2D(uTex,uv*5.3+vI.z*.009).r; float d=body*smoothstep(.02,.5,n*.95+n2*.5+n3*.25-.42-q*.62)*1.35; float nearCam=smoothstep(.6,4.5,vZ);
          float a=(1.-exp(-vI.x*d))*soft*nearCam; vec3 nm=normalize(vec3(vP+(vec2(n,n2)-.45)*1.9+(n3-.45)*.8,sqrt(max(0.,1.-q))+.25)); float l=dot(nm,vL)*.5+.5; float rim=pow(max(0.,-vL.z),3.)*.5;
          vec3 c=mix(vec3(.4,.43,.47),vec3(1.,.95,.86),smoothstep(.2,1.,l))*(.74+.42*n2)*(.88+.2*fract(vI.y*91.3))*mix(.66,1.04,smoothstep(-.2,4.2,vG+vP.y*vR))+vec3(.35,.27,.16)*rim*(1.-a); c=mix(c*vec3(.93,.9,.84),c,smoothstep(0.,14.,vI.z)); c+=vec3(1.7,.62,.14)*vHot*n; float fog=1.-exp(-pow(vZ*.00135,2.)); c=mix(c,uHaze*.92,fog); gl_FragColor=vec4(c*a,a); }` });
    this.smoke = new THREE.Mesh(g, m); this.smoke.frustumCulled = false; this.smokeScene = new THREE.Scene(); this.smokeScene.add(this.smoke);
  }
  // Clouds, flames and jets each have their own slots, so none can push out another. Flames come last and shine through their smoke.
  puff(x, y, z, h, t, kind, area = 0, s = 0, reach = 3.9) {
    const i = kind & 1 ? 19000 + (this.fi = ((this.fi || 0) + 1) % 1000) : kind === 4 ? 12000 + this.ji++ % 7000 : this.si++ % 12000, [o, d, j] = this.sa;
    o.array.set([x, y, z, t], i * 4); d.array.set([sin(h), cos(h), random(), kind + min(.99, area / 100)], i * 4); j.array.set([s, reach], i * 2); this.dirty = true;
  }
  // The whole of a musket shot, from the muzzle at x, y, z. The jet is only drawn where it can be made out.
  shot(x, y, z, h, t, area, reach) {
    const c = this.cam.position, near = hypot(x - c.x, y - c.y, z - c.z) < 420 * this.scale; this.puff(x, y, z, h, t, 0, area, near ? 1 : 0, reach); this.puff(x, y, z, h, t, 1, 0, 0, reach);
    if (near) for (const [s, w] of JET) this.puff(x, y, z, h, t, 4, area * w, s, reach);
  }
  finish() {
    this.fin = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { uScene: { value: null }, uSmoke: { value: null } }, vertexShader: 'varying vec2 u; void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `varying vec2 u; uniform sampler2D uScene,uSmoke; vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);} void main(){ vec3 c=texture2D(uScene,u).rgb; vec4 s=texture2D(uSmoke,u); c=c*(1.-s.a)+s.rgb; c=aces(c*.78); float l=dot(c,vec3(.3,.6,.1)); c=mix(vec3(l),c,.93); c=mix(c*vec3(.95,.99,1.04),c*vec3(1.035,1.,.94),smoothstep(.1,.75,l)); vec2 q=u-.5; c*=1.-dot(q,q)*.38; c=mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c)); gl_FragColor=vec4(c,1.); }` });
    this.finScene = new THREE.Scene(); const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.fin); q.frustumCulled = false; this.finScene.add(q); this.finCam = new THREE.Camera();
  }

  // ---------- marks on the ground ----------
  lines() {
    const cap = 30000; this.lg = new THREE.BufferGeometry(); this.lp = new THREE.BufferAttribute(new Float32Array(cap * 3), 3).setUsage(THREE.DynamicDrawUsage); this.lc = new THREE.BufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage); this.lg.setAttribute('position', this.lp); this.lg.setAttribute('color', this.lc); this.ln = 0;
    const m = new THREE.Mesh(this.lg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); m.frustumCulled = false; m.renderOrder = 5; this.scene.add(m);
  }
  line(ax, az, bx, bz, w, c, a, dash = 0) {
    const L = hypot(bx - ax, bz - az), n = max(1, Math.ceil(L / 4)), nx = -(bz - az) / (L || 1) * w / 2, nz = (bx - ax) / (L || 1) * w / 2;
    for (let k = 0; k < n; k++) { if (dash && k % 2) continue; const s = k / n, e = (k + (dash ? .9 : 1)) / n, P = [[s, 1], [s, -1], [e, 1], [s, -1], [e, -1], [e, 1]]; if (this.ln + 6 > this.lp.count) return; for (const [f, g] of P) { const x = ax + (bx - ax) * f + nx * g, z = az + (bz - az) * f + nz * g; this.lp.setXYZ(this.ln, x, height(x, z) + .14, z); this.lc.setXYZW(this.ln++, c.r, c.g, c.b, a); } }
  }
  block(x, z, h, w, d, lw, c, a, dash, arrow) { const s = sin(h), k = cos(h), P = (l, b) => [x - k * l - s * b, z + s * l - k * b], q = [P(-w / 2, -.9), P(w / 2, -.9), P(w / 2, d), P(-w / 2, d)]; for (let i = 0; i < 4; i++) this.line(...q[i], ...q[(i + 1) % 4], lw, c, a, dash); if (arrow) { const t = P(0, -7), l = P(-3.5, -2.5), r = P(3.5, -2.5); this.line(...l, ...t, lw, c, a); this.line(...r, ...t, lw, c, a); } }

  // ---------- each battle ----------
  begin(sim) {
    this.tread.image.data.fill(0); this.treadT = 0; for (let k = 0; k < 14; k++) { this.trample(sim, 1); this.treadT = 0; }
    for (const c of this.crowds || []) { this.scene.remove(c.mesh); c.g.dispose(); } for (const f of this.flags || []) this.scene.remove(f.group);
    const count = t => sim.units.reduce((s, u) => s + (u.type === t ? u.n0 : 0), 0) + (t === 'horse' ? 40 : 0);
    this.crowds = []; const mk = (g, foot, n, near) => { const c = new Crowd(g, foot ? this.footClips : this.horseClips, this.dress, foot, n, near); this.scene.add(c.mesh); this.crowds.push(c); return c; };
    this.geo ??= Object.fromEntries(['musket', 'pike', 'horse'].map(t => [t, LEVELS.map(f => Array.from({ length: VARIANTS() }, (_, k) => f(t, k)))]));
    this.kind = {}; for (const t of ['musket', 'pike', 'horse']) this.kind[t] = this.geo[t].map((G, l) => G.map(g => mk(g, t !== 'horse', min([400, 1500, 6000, 1e9][l], count(t)), l === 0)));
    const n = sim.N; this.ox = Float32Array.from(sim.x); this.oz = Float32Array.from(sim.z); this.pc = new Uint8Array(n); this.pt = new Float32Array(n); this.bl = new Float32Array(n); this.lc2 = Uint8Array.from(sim.clip); this.lt = new Float32Array(n); this.sa[0].array.fill(-1e4); this.dirty = true;
    this.flags = []; for (const u of sim.units) if (u.colours) for (let k = 0; k < (u.colours === 'navarre' ? 3 : 2); k++) this.flags.push(this.flag(u, k));
  }
  flag(u, k) {
    this.flagTex ??= {}; const key = u.colours + (k === 0 ? 'C' : 'O'); if (!this.flagTex[key]) { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), R = (f, ...a) => { x.fillStyle = f; x.fillRect(...a); };
      if (u.colours === 'navarre') { R(k === 0 ? '#e9e4d6' : '#8a4a26', 0, 0, 256, 256); R('#f0ecdf', 100, 0, 56, 256); R('#f0ecdf', 0, 100, 256, 56); if (k === 0) { x.strokeStyle = '#cfc8b4'; x.lineWidth = 3; x.strokeRect(100, -5, 56, 270); x.strokeRect(-5, 100, 270, 56); } }
      else if (u.colours === 'dutch') { R(k === 0 ? '#e6dfcc' : '#2d4a78', 0, 0, 256, 256); x.strokeStyle = '#c9752c'; x.lineWidth = 26; x.strokeRect(13, 13, 230, 230); x.fillStyle = '#c9752c'; x.beginPath(); x.ellipse(128, 128, 44, 50, 0, 0, 7); x.fill(); }
      else { R(k === 0 ? '#e6dfcc' : '#8a2f26', 0, 0, 256, 256); x.fillStyle = k === 0 ? '#8a2f26' : '#d3c9ae'; x.beginPath(); x.moveTo(128, 60); x.lineTo(196, 128); x.lineTo(128, 196); x.lineTo(60, 128); x.fill(); }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; this.flagTex[key] = t; }
    const g = new THREE.Group(), pole = new THREE.Mesh(new THREE.CylinderGeometry(.018, .02, 3.1, 5), new THREE.MeshLambertMaterial({ color: '#6b4a2c' })), geo = new THREE.PlaneGeometry(1.75, 1.75, 14, 8); geo.translate(.875, 0, 0);
    const m = new THREE.MeshLambertMaterial({ map: this.flagTex[key], side: THREE.DoubleSide }); m.onBeforeCompile = sh => { sh.uniforms.uT = time; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', `vec3 transformed=position; float w=position.x; transformed.z+=sin(w*4.2-uT*5.+${k}.)*.13*w+sin(w*7.+position.y*2.-uT*7.)*.04*w; transformed.y-=w*w*.12; transformed.x*=.94;`); };
    const cl = new THREE.Mesh(geo, m); pole.position.y = 1.75; cl.position.y = 2.42; cl.castShadow = pole.castShadow = true; g.add(pole, cl); g.rotation.order = 'YXZ'; this.scene.add(g); return { group: g, cloth: cl, u, k };
  }

  // eye: a point on the ground, a direction and a distance. Closer in, the view drops to a man's height.
  camera(dt) {
    const e = this.eye, g = this.goal, f = 1 - Math.exp(-dt * 9); g.dist = min(620, max(3.2, g.dist)); g.x = max(-430, min(430, g.x)); g.z = max(-430, min(430, g.z)); g.tilt = max(-.5, min(.6, g.tilt));
    for (const k of ['x', 'z', 'yaw', 'dist', 'tilt']) e[k] += (g[k] - e[k]) * f;
    const p = min(1.45, max(.03, .06 + .105 * Math.log2(e.dist / 3 + 1) + e.tilt)), y = height(e.x, e.z) + 1.35, r = e.dist * cos(p), cx = e.x - sin(e.yaw) * r, cz = e.z - cos(e.yaw) * r; this.cam.position.set(cx, max(height(cx, cz) + 1.2, y + e.dist * sin(p)), cz); this.cam.lookAt(e.x, y, e.z); this.cam.updateMatrixWorld();
    this.sails.rotation.z += dt * .45;
  }
  pick(px, py) {                                          // screen to ground
    const v = new THREE.Vector3(px / innerWidth * 2 - 1, 1 - py / innerHeight * 2, .5).unproject(this.cam).sub(this.cam.position).normalize(), o = this.cam.position; let t = 0;
    for (let i = 0; i < 400; i++) { const x = o.x + v.x * t, y = o.y + v.y * t, z = o.z + v.z * t, h = y - height(x, z); if (h < .05) return { x, z }; t += max(.05, h * (v.y < -.3 ? .8 : .45)); if (t > 2500) break; } return null;
  }
  project(x, y, z) { const v = this.pv ??= new THREE.Vector3(); v.set(x, y, z).project(this.cam); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, ok: v.z < 1 && Math.abs(v.x) < 1.15 && Math.abs(v.y) < 1.2 }; }

  crowdFrame(sim, dt) {
    const c = this.cam.position, d = this.cam.getWorldDirection(new THREE.Vector3()), fov = cos(min(1.5, Math.atan(Math.tan(this.cam.fov * PI / 360) * hypot(1, this.cam.aspect)) + .06)), lod = this.q.lod.map(d => d * d * this.scale ** 2); for (const k of this.crowds) k.n = 0; let shown = 0;
    const put = (type, x, z, h, list, clip, t, pcl, pt, bl, fl, row, seed, dirt) => { const y = height(x, z), dx = x - c.x, dy = y + 1 - c.y, dz = z - c.z, q = dx * dx + dy * dy + dz * dz; if (q > 400 && (dx * d.x + dy * d.y + dz * d.z) < fov * sqrt(q) - 5) return; shown++; const K = this.kind[type], w = floor(seed * 977) % K[0].length; let l = 0; while (l < K.length - 1 && (q > (lod[l] ?? 1e9) || K[l][w].n >= K[l][w].cap)) l++; const k = K[l][w]; const L = list[clip], P = list[pcl]; k.put(x, y, z, h, L.at + min(t * FPS, L.n - 1.01), P.at + min(pt * FPS, P.n - 1.01), bl, fl, row, seed, dirt); };
    for (const u of sim.units) { const list = u.type === 'horse' ? HORSE : FOOT, row = LOOKROW[u.look], foot = u.type !== 'horse';
      for (let i = u.from, e = u.from + u.n0; i < e; i++) { if (sim.st[i] === 6) continue; if (this.lc2[i] !== sim.clip[i]) { this.pc[i] = this.lc2[i]; this.pt[i] = this.lt[i]; this.bl[i] = 1; this.lc2[i] = sim.clip[i]; } this.lt[i] = sim.ct[i]; if (this.bl[i] > 0) this.bl[i] = max(0, this.bl[i] - dt * 4.5);
        const k = this.alpha; put(u.type, this.ox[i] + (sim.x[i] - this.ox[i]) * k, this.oz[i] + (sim.z[i] - this.oz[i]) * k, sim.h[i], list, sim.clip[i], sim.ct[i], this.pc[i], this.pt[i], this.bl[i], foot ? sim.bayOn[i] | sim.noArm[i] << 1 : 0, row, sim.seed[i], min(1, sim.fired[i] / 9)); } }
    const rider = (x, z, h, v, t, side, seed) => { const n = v > 4.6 ? 3 : v > 2 ? 2 : v > .3 ? 1 : 0, L = HORSE[n], tt = t * (n ? v / [1, 1.8, 3.8, 6.8][n] : 1) % L.dur; put('horse', x, z, h, HORSE, n, tt, n, 0, 0, 0, LOOKROW[side ? 'staffA' : 'staffF'], seed, 0); };
    for (const g of sim.generals) { const s = sin(g.h), k = cos(g.h), at = (l, b, sd) => rider(g.x - k * l - s * b, g.z + s * l - k * b, g.h + (sd - .5) * .3, g.v, sim.t + sd * 9, g.side, sd); at(0, 0, .95); at(-3, 2.5, .3); at(3, 2.8, .62); for (let i = 0; i < g.spare; i++) at((i - 2.5) * 2.3, 7.5, .1 + i * .13); }
    for (const q of sim.couriers) if (q.dead) put('horse', q.x, q.z, q.h, HORSE, 7, min(1.6, q.dt), 7, 0, 0, 0, LOOKROW[q.side ? 'staffA' : 'staffF'], q.seed, 0); else rider(q.x, q.z, q.h, q.v, q.ct, q.side, q.seed);
    for (const k of this.crowds) k.done(); this.shown = shown;
    for (const f of this.flags) { const u = f.u, on = u.count > 0 && u.act !== 'gone' && u.act !== 'rout'; f.group.visible = on; if (!on) continue; const l = (f.k - (u.colours === 'navarre' ? 1 : .5)) * 2.6, s = sin(u.h), k = cos(u.h), b = u.sq ? u.sq.half : u.T.rankD * .5, x = u.x - k * l - s * b, z = u.z + s * l - k * b; f.group.position.set(x, height(x, z), z); f.cloth.rotation.y = Math.atan2(-wind.value.y, wind.value.x); }
  }
  trample(sim, dt) {
    if ((this.treadT -= dt) > 0) return; this.treadT = .4; const n = this.treadN, a = this.tread.image.data, k = n / 920;
    for (const u of sim.units) { const add = u.type === 'horse' ? 40 : 16; for (let i = u.from, e = u.from + u.n0; i < e; i++) { if (sim.st[i] === 6) continue; const o = floor((sim.z[i] + 460) * k) * n + floor((sim.x[i] + 460) * k); if (o >= 0 && o < a.length && a[o] < 255) a[o] = min(255, a[o] + add); } }
    this.tread.needsUpdate = true;
  }
  frame(sim, dt, real) {
    time.value += real; this.trample(sim, dt); wind.value.set(sim.wind.x, sim.wind.z); this.camera(real); this.crowdFrame(sim, real);
    const e = this.eye, near = min(1, max(0, 1.7 - e.dist / 26)); this.grass.visible = near > 0; const gu = this.grass.material.uniforms; gu.uFade.value = min(1, near * 2); const fw = min(this.q.grass * .36 * .3, 22), cx = this.cam.position.x, cz = this.cam.position.z; gu.uEye.value.set(e.dist < 40 ? cx + sin(e.yaw) * fw : e.x, e.dist < 40 ? cz + cos(e.yaw) * fw : e.z);
    const R = this.q.shadowRange, sc = min(1, max(.22, e.dist / 130)), cam = this.sun.shadow.camera; if (Math.abs(cam.right - R * sc) > R * .04) { cam.left = cam.bottom = -R * sc; cam.right = cam.top = R * sc; cam.updateProjectionMatrix(); } const st = 2, sx = Math.round((e.x + sin(e.yaw) * R * .25 * sc) / st) * st, sz = Math.round((e.z + cos(e.yaw) * R * .25 * sc) / st) * st; this.sun.target.position.set(sx, height(sx, sz), sz); this.sun.position.copy(this.sun.target.position).addScaledVector(SUN, 330);
    this.lg.setDrawRange(0, this.ln); if (this.ln) { this.lp.needsUpdate = this.lc.needsUpdate = true; }
    if (this.dirty) { for (const a of this.sa) a.needsUpdate = true; this.dirty = false; } this.smoke.material.uniforms.uNow.value = sim.t - (1 - this.alpha) / 30;
    const r = this.r; r.setRenderTarget(this.rt); r.setClearColor(0, 1); r.clear(); r.render(this.scene, this.cam); r.setRenderTarget(this.rs); r.setClearColor(0, 0); r.clear(); r.render(this.smokeScene, this.cam); r.setRenderTarget(null); r.render(this.finScene, this.finCam); this.ln = 0;
  }
}
