// Sky, sun and drifting cloud.
import * as THREE from 'three';
import { HAZE, SUN, time } from './light.js';

export class Sky {
  constructor(view) {
    const m = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { uSun: { value: SUN }, uT: time, uHaze: { value: HAZE }, uLow: { value: 0.24 } },
      vertexShader:
        'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
      fragmentShader: `varying vec3 d; uniform vec3 uSun,uHaze; uniform float uT,uLow; /* how high the haze over the horizon reaches */ float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
        float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
        void main(){ vec3 v=normalize(d); float y=max(v.y,0.); vec3 c=mix(vec3(.56,.68,.78),vec3(.16,.31,.53),pow(y,.55)); float s=max(dot(v,uSun),0.);
          vec2 p=v.xz/(y+.12)*1.15+uT*.0025; float f=fbm(p+fbm(p*.7)*.6), cl=smoothstep(.46,.74,f), sh=fbm(p+uSun.xz*.16+3.1*0.); vec3 lit=mix(vec3(.98,.94,.86),vec3(.5,.53,.58),smoothstep(.4,.95,sh+.12*(f-.5)));
          c=mix(c,lit*(.92+.25*pow(s,4.)),cl*smoothstep(.02,uLow*.85,y)*.9); c+=vec3(1.,.8,.52)*(pow(s,350.)*3.+pow(s,9.)*.16); c=mix(uHaze*.92,c,smoothstep(-.01,uLow,v.y)); gl_FragColor=vec4(c,1.); }`,
    });
    const s = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), m);
    this.material = m;
    s.frustumCulled = false;
    s.renderOrder = -1;
    view.scene.add(s);
  }
}
