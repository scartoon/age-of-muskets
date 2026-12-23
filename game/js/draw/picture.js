// Puts the picture together: the scene, then the smoke at a lower resolution, then both joined with tone and grain of light,
// and last what is drawn over the smoke (hidden.js).
import * as THREE from 'three';
import { floor, max } from '../core/maths.js';
import { LIT, lights, lit } from './fire.js';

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
      },
      vertexShader: 'varying vec2 u; void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `varying vec2 u; uniform sampler2D uScene,uSmoke,uDepth; uniform mat4 uBack; ${LIT} vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);} void main(){ vec3 c=texture2D(uScene,u).rgb; vec4 s=texture2D(uSmoke,u); if(uFires>0){ float z=texture2D(uDepth,u).r; if(z<1.){ vec4 p=uBack*vec4(vec3(u,z)*2.-1.,1.); c+=(c+.03)*vec3(1.25,.52,.14)*min(4.,firelight(p.xyz/p.w,0.)); } } c=c*(1.-s.a)+s.rgb; c=aces(c*.78); float l=dot(c,vec3(.3,.6,.1)); c=mix(vec3(l),c,.93); c=mix(c*vec3(.95,.99,1.04),c*vec3(1.035,1.,.94),smoothstep(.1,.75,l)); vec2 q=u-.5; c*=1.-dot(q,q)*.38; c=mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c)); gl_FragColor=vec4(c,1.); }`,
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
