// Banks of powder smoke over a whole battlefield. The map's battle keeps one sheet of numbers, grams over each square metre; here it is
// given depth, broken into billows and looked through step by step, in the light and colours of the shots' own smoke (draw/smoke.js).
import * as THREE from 'three';
import { max, min } from '../core/maths.js';
import { HAZE, SUN } from '../draw/light.js';

export class Vapour {
  /** sheet: { bytes, N, L, ox, oz, version } from the map's smoke.js. */
  constructor(sheet, land) {
    this.sheet = sheet;
    // The sheet is reckoned afresh every few seconds. The picture passes gently from one reckoning to the next, or whole banks would
    // start into view at once: red is the sheet as it was, green as it is.
    this.bytes = new Uint8Array(sheet.N * sheet.N * 2);
    for (let i = 0; i < sheet.bytes.length; i++) this.bytes[i * 2] = this.bytes[i * 2 + 1] = sheet.bytes[i];
    this.version = sheet.version;
    this.since = -1e9;
    this.span = 3;
    const t = (this.tex = new THREE.DataTexture(this.bytes, sheet.N, sheet.N, THREE.RGFormat));
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = t.minFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    const n = 32,
      grain = new THREE.Data3DTexture(
        Uint8Array.from({ length: n ** 3 }, () => Math.random() * 255),
        n,
        n,
        n,
      );
    grain.format = THREE.RedFormat;
    grain.wrapS = grain.wrapT = grain.wrapR = THREE.RepeatWrapping;
    grain.magFilter = grain.minFilter = THREE.LinearFilter;
    grain.unpackAlignment = 1;
    grain.needsUpdate = true;
    const v = () => ({ value: new THREE.Vector3() });
    this.u = {
      ...land.uniforms,
      uS: { value: t },
      uMix: { value: 1 },
      uN: { value: grain },
      uDepth: { value: null },
      uEye: v(),
      uF: v(),
      uR: v(),
      uU: v(),
      uA: { value: new THREE.Vector2() },
      uO: { value: new THREE.Vector2() },
      uNF: { value: new THREE.Vector2() },
      uL: { value: sheet.L },
      uT: { value: 0 },
      uTop: { value: 14 },
      uSun: { value: SUN },
      uLight: { value: 1 },
      uHaze: { value: HAZE },
      uAir: { value: 0 },
      uRoof: { value: land.top }, // the highest ground there is
      uNear: { value: 300 }, // metres within which each shot has its own smoke
    };
    const mat = new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: this.u,
      vertexShader: 'varying vec2 q; void main(){ q=position.xy; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: `precision highp sampler3D; varying vec2 q; uniform sampler2D uS,uDepth; uniform sampler3D uN; uniform vec3 uEye,uF,uR,uU,uSun,uHaze; uniform vec2 uA,uO,uNF; uniform float uMix,uL,uT,uTop,uLight,uAir,uNear,uRoof; ${land.glsl}
      float sheet(vec2 p){ vec2 s=texture2D(uS,(p-uO)/uL).rg; float v=mix(s.r,s.g,uMix)*3.45; return v*v; }
      float thick(vec3 p){ float a=sheet(p.xz); if(a<.01) return 0.; float h=(p.y-groundY(p.xz))/uTop; if(h>1.6||h<-.2) return 0.; vec3 w=vec3(p.x-uO.x,p.y*1.6-uT*.16,p.z-uO.y); float n=texture(uN,w*.0021).r*.42+texture(uN,w*.0063).r*.33+texture(uN,w*.019).r*.17+texture(uN,w*.057).r*.08; float b=smoothstep(.0,.3,n-.47-h*.13+min(a*2.5,2.5)*.085); return a*b*(1.-smoothstep(.75,1.5,h)); }
      // steps grow with distance, from where the ray comes down to the highest smoke there can be
      void main(){ vec3 r=normalize(uF+uR*q.x*uA.x+uU*q.y*uA.y); float z=texture2D(uDepth,q*.5+.5).r, lin=uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x)), D=min(lin/dot(r,uF),9000.); float roof=uRoof+uTop*1.6, t0=uEye.y>roof?(r.y<-.0005?(roof-uEye.y)/r.y:1e9):6.; if(uEye.y<roof&&r.y>.0005) D=min(D,(roof-uEye.y)/r.y); if(t0>=D){ gl_FragColor=vec4(0.); return; }
        // from an eye below the roof the first steps are even ones, or those that matter, some hundred metres off, would be too long and show as stripes
        const int K=60; const int NEAR=8; float edge=t0<90.?min(D,90.):t0, first=t0; int from=t0<90.?NEAR:0; float grow=pow(D/edge,1./float(K-from)), j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))), T=1.; vec3 C=vec3(0.), aside=normalize(vec3(uSun.x*1.6,uSun.y*.6,uSun.z*1.6));
        for(int i=0;i<K;i++){ float a0,st; if(i<from){ st=(edge-first)/float(NEAR); a0=first+st*float(i); } else { a0=edge*pow(grow,float(i-from)); st=a0*(grow-1.); } if(st<=0.) break; float t=a0+j*st; vec3 p=uEye+r*t; float a=thick(p); if(a>.004){ float k=1.-exp(-a*st*.44*mix(.12,1.,smoothstep(uNear*.6,uNear*1.4,t)));
          float s=thick(p+aside*7.)+thick(p+aside*19.)*1.6; vec3 lit=mix(vec3(1.,.95,.86)*1.08,vec3(.36,.39,.44),1.-exp(-s*1.5))*(.66+.36*clamp((p.y-groundY(p.xz))/uTop,0.,1.)); lit=mix(lit*uLight,uHaze*.92,1.-exp(-pow(t*uAir,2.))); C+=T*k*lit; T*=1.-k; if(T<.02) break; } }
        gl_FragColor=vec4(C,1.-T); }`,
    });
    const tri = new THREE.BufferGeometry().setAttribute(
        'position',
        new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3),
      ),
      mesh = new THREE.Mesh(tri, mat);
    mesh.frustumCulled = false;
    this.scene = new THREE.Scene();
    this.scene.add(mesh);
    // the grain that the few steps leave is smoothed away before the smoke goes into the picture
    this.smooth = new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      transparent: true,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { uRaw: { value: null }, uDepth: this.u.uDepth, uNF: this.u.uNF },
      vertexShader: mat.vertexShader,
      fragmentShader: `varying vec2 q; uniform sampler2D uRaw,uDepth; uniform vec2 uNF; float far(vec2 u){ float z=texture2D(uDepth,u).r; return uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x)); }
      void main(){ vec2 u=q*.5+.5, e=1./vec2(textureSize(uRaw,0)); float d=far(u), W=0.; vec4 c=vec4(0.); for(int y=-2;y<=2;y++) for(int x=-2;x<=2;x++){ vec2 o=u+vec2(x,y)*e; float w=exp(-float(x*x+y*y)*.22)*(abs(far(o)-d)<d*.12?1.:.02); c+=texture2D(uRaw,o)*w; W+=w; } gl_FragColor=c/W; }`,
    });
    const last = new THREE.Mesh(tri, this.smooth);
    last.frustumCulled = false;
    this.last = new THREE.Scene();
    this.last.add(last);
    this.none = new THREE.Camera();
  }

  /** c: { eye, f, r, u, k, w, h } from the map's camera(). */
  frame(c, cam, t, top, air) {
    const { u, sheet } = this;
    if (this.version !== sheet.version) {
      this.version = sheet.version;
      const { bytes } = this,
        k = u.uMix.value,
        away = t - this.since > 10; // nobody was looking
      for (let i = 0, j = 0; i < sheet.bytes.length; i++, j += 2) {
        bytes[j] = away ? sheet.bytes[i] : bytes[j] + (bytes[j + 1] - bytes[j]) * k;
        bytes[j + 1] = sheet.bytes[i];
      }
      this.tex.needsUpdate = true;
      this.span = away ? 3 : max(0.5, t - this.since);
      this.since = t;
    }
    u.uMix.value = min(1, max(0, (t - this.since) / this.span));
    u.uO.value.set(sheet.ox, sheet.oz);
    u.uT.value = t;
    u.uTop.value = top;
    u.uAir.value = air;
    u.uEye.value.set(...c.eye);
    u.uF.value.set(...c.f);
    u.uR.value.set(...c.r);
    u.uU.value.set(...c.u);
    u.uA.value.set(c.w / 2 / c.k, c.h / 2 / c.k);
    u.uNF.value.set(cam.near, cam.far);
  }

  /** Into the smoke's target, which is already chosen. */
  draw(r) {
    const into = r.getRenderTarget();
    if (this.raw?.width !== into.width || this.raw?.height !== into.height) {
      this.raw?.dispose();
      this.raw = new THREE.WebGLRenderTarget(into.width, into.height, {
        type: THREE.HalfFloatType,
        depthBuffer: false,
      });
      this.smooth.uniforms.uRaw.value = this.raw.texture;
    }
    r.setRenderTarget(this.raw);
    r.render(this.scene, this.none);
    r.setRenderTarget(into);
    r.render(this.last, this.none);
  }
}
