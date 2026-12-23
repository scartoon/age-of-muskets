// The smoke of a lit match: from each coal a thread as thin as that of incense, bluish, that rises straight for a hand's breadth and then
// curls and spreads until nothing is left of it. It has nothing to do with the smoke of powder (smoke.js), which is white and thick.
//
// Evidence: both ends of the match burn (Giffart, 1697, fig. 18, who draws their smoke); slowly, four or five inches an hour, to a hard,
// pointed coal (Saint-Remy, in Chandler, p. 76, has much the same); Vauban held against the matchlock that its "glowing smoking match"
// gave men away at night (Lynn, p. 462). How high the thread can be seen, and how fast it rises, is ours, from smouldering cotton cord.
//
// The graphics card works out where each man's coals are, from the bones of his hands and of the lock, and bends the threads by the wind.
import * as THREE from 'three';
import { crowdUniforms, SKIN_HEAD } from './crowd-shader.js';
import { wind } from './light.js';

/** bone: where the coal is; at: its place on that bone; high: metres; wide: metres at the top; thick: 0 to 1; steps along it. */
function threads(list) {
  const P = [],
    A = [],
    B = [],
    W = [],
    I = [];
  for (const { bone, at = [0, 0, 0.044], high, wide, thick, steps } of list) {
    const from = P.length / 3;
    for (let k = 0; k <= steps; k++)
      for (const side of [-1, 1]) {
        P.push(...at);
        A.push(side, (k / steps) ** 1.4, high, wide);
        B.push(bone, bone, 0, 22);
        W.push(thick);
      }
    for (let k = 0; k < steps; k++) {
      const a = from + k * 2;
      I.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(P.length), 3));
  g.setAttribute('aBone', new THREE.BufferAttribute(new Uint8Array(B), 4));
  // where on the thread, in place of the colour that the models of men have here
  g.setAttribute('aCol', new THREE.Float32BufferAttribute(A, 4));
  g.setAttribute('aThick', new THREE.Float32BufferAttribute(W, 1));
  g.setIndex(I);
  return g;
}

/** A layer of men.tool() that draws the smoke of match. list: see threads(). far: metres from the eye at which it has faded away. */
export function matchSmoke(men, list, most, far) {
  const g = threads(list),
    layer = men.tool(g, most),
    { mesh } = layer;
  layer.g.setAttribute('aThick', g.attributes.aThick);
  mesh.material.dispose();
  mesh.material = new THREE.ShaderMaterial({
    defines: { FOOT: 1 },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { ...crowdUniforms(men.clips.foot, men.dress, true), uWind: wind, uFar: { value: far } },
    vertexShader: `${SKIN_HEAD}
      attribute float aThick; uniform vec2 uWind; uniform float uFar; varying float vSide, vDense;
      // the air near men is slower than the wind over the field, and each puff of it takes the whole thread along
      vec3 along(vec3 p, float u, float high, float seed){
        float t=u*high, loose=smoothstep(.12,.7,t), w=uT*1.7+seed*40.;
        vec2 gust=uWind*(.2+.12*sin(uT*.6+seed*9.));
        p.y+=t; p.xz+=gust*t*(.35+t)*1.1;
        p.x+=loose*.05*(sin(t*17.-w*2.6)+.6*sin(t*31.-w*3.7+1.)); p.z+=loose*.05*(cos(t*15.-w*2.3)+.6*sin(t*27.-w*4.1+2.));
        return p;
      }
      void main(){
        vec3 p=position, n=vec3(0.); placeMan(p,n);
        float u=aCol.y, seed=own(21.3)+aBone.x*.37;
        vec3 q=along(p,u,aCol.z,seed), up=along(p,u+.02,aCol.z,seed)-q;
        float away=distance(q,cameraPosition), r=mix(.0025,aCol.w,u*u*.6+u*.4);
        // never thinner than a dot of the screen: paler instead
        float dot1=away*.0009/max(.3,projectionMatrix[1][1])*2.4, wide=max(r,dot1);
        vec3 side=normalize(cross(up,q-cameraPosition)+vec3(1e-6));
        vSide=aCol.x; vDense=aThick*(r/wide)*smoothstep(0.,.03,u)*(1.-u)*(1.-u*.5)*(.65+.35*sin(uT*.9+seed*20.+u*5.))*(1.-smoothstep(uFar*.6,uFar,away))/(1.+r*22.);
        gl_Position=projectionMatrix*viewMatrix*vec4(q+side*aCol.x*wide,1.);
      }`,
    fragmentShader: `varying float vSide, vDense;
      void main(){ float a=vDense*pow(max(0.,1.-vSide*vSide),1.5); if(a<.004) discard; gl_FragColor=vec4(.66,.73,.84,a); }`,
  });
  mesh.castShadow = mesh.receiveShadow = false;
  mesh.renderOrder = 5;
  return layer;
}
