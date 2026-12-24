// Puts the picture together: the scene, then the smoke at a lower resolution, then both joined with tone and grain of light,
// and last what is drawn over the smoke (hidden.js).
import * as THREE from 'three';
import { floor, max } from '../core/maths.js';
import { LIT, lights, lit } from './fire.js';
import { SUN } from './light.js';

export class Picture {
  constructor(view) {
    this.view = view;
    this.fin = new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uScene: { value: null },
        uSmoke: { value: null },
        uDepth: { value: null },
        uBack: { value: new THREE.Matrix4() }, // from a place on the screen to one in the world
        uFire: lights,
        uFires: lit,
        // shadows of smoke and cloud, for a view that has banks of smoke (film/vapour.js)
        uSheet: { value: null },
        uSheetAt: { value: new THREE.Vector4(0, 0, 1, 1) }, // its corner, its side in metres, how far it has passed from red to green
        uSun: { value: SUN },
        uDrift: { value: new THREE.Vector2() }, // metres that the clouds have gone
        uEyeAt: { value: new THREE.Vector3() },
        uAir: { value: 0 },
      },
      vertexShader: 'varying vec2 u; void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `varying vec2 u; uniform sampler2D uScene,uSmoke,uDepth; uniform mat4 uBack; uniform sampler2D uSheet; uniform vec4 uSheetAt; uniform vec3 uSun; uniform vec2 uDrift; uniform vec3 uEyeAt; uniform float uAir; ${LIT}
      float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}
      // how much of the light reaches a place: through the smoke that hangs between it and the sun, and under small clouds
      float sunlit(vec3 p,float far){ vec2 way=uSun.xz/max(uSun.y,.3); vec2 g=texture2D(uSheet,(p.xz+way*7.-uSheetAt.xy)/uSheetAt.z).rg; float v=mix(g.r,g.g,uSheetAt.w)*3.45; float k=mix(.6,1.,exp(-v*v*2.2));
        vec2 c=(p.xz-uDrift)/520.; float n=ns(c)*.62+ns(c*2.3+7.)*.27+ns(c*5.1+3.)*.11; k*=1.-.24*smoothstep(.5,.68,n); return mix(k,1.,1.-exp(-pow(far*uAir,2.))); }
      vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);} void main(){ vec3 c=texture2D(uScene,u).rgb; vec4 s=texture2D(uSmoke,u); float z=texture2D(uDepth,u).r; if(z<1.&&(uFires>0||uAir>0.)){ vec4 p=uBack*vec4(vec3(u,z)*2.-1.,1.); if(uAir>0.) c*=sunlit(p.xyz/p.w,length(p.xyz/p.w-uEyeAt)); if(uFires>0) c+=(c+.03)*vec3(1.25,.52,.14)*min(4.,firelight(p.xyz/p.w,0.)); } c=c*(1.-s.a)+s.rgb; c=aces(c*.78); float l=dot(c,vec3(.3,.6,.1)); c=mix(vec3(l),c,.93); c=mix(c*vec3(.95,.99,1.04),c*vec3(1.035,1.,.94),smoothstep(.1,.75,l)); vec2 q=u-.5; c*=1.-dot(q,q)*.38; c=mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c)); gl_FragColor=vec4(c,1.); }`,
    });
    this.scene = new THREE.Scene();
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.fin);
    q.frustumCulled = false;
    this.scene.add(q);
    this.cam = new THREE.Camera();
  }

  /** New buffers for a new size of window or graphics level. */
  size() {
    const { r, q, smoke } = this.view,
      v = r.getDrawingBufferSize(new THREE.Vector2());
    this.rt?.dispose();
    this.rs?.dispose();
    this.rt?.depthTexture?.dispose();
    this.rt = new THREE.WebGLRenderTarget(v.x, v.y, {
      type: THREE.HalfFloatType,
      samples: q.samples,
      depthTexture: new THREE.DepthTexture(v.x, v.y, THREE.UnsignedIntType),
    });
    this.rs = new THREE.WebGLRenderTarget(max(2, floor(v.x * q.smoke)), max(2, floor(v.y * q.smoke)), {
      type: THREE.HalfFloatType,
      depthBuffer: false,
    });
    const u = smoke.mesh.material.uniforms;
    u.uDepth.value = this.rt.depthTexture;
    u.uRes.value.set(this.rs.width, this.rs.height);
    this.fin.uniforms.uDepth.value = this.rt.depthTexture;
    this.fin.uniforms.uScene.value = this.rt.texture;
    this.fin.uniforms.uSmoke.value = this.rs.texture;
  }

  draw() {
    const { r, cam, scene, smoke, hidden } = this.view;
    r.setRenderTarget(this.rt);
    r.setClearColor(0, 1);
    r.clear();
    r.render(scene, cam);
    r.setRenderTarget(this.rs);
    r.setClearColor(0, 0);
    r.clear();
    this.view.vapour?.draw(r); // the closer view of the command map has whole banks of smoke as well
    r.render(smoke.scene, cam);
    this.fin.uniforms.uBack.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse);
    r.setRenderTarget(null);
    r.render(this.scene, this.cam);
    if (hidden?.any) r.render(hidden.scene, cam);
  }
}
