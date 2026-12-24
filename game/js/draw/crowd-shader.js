// Poses each man on the graphics card. A mesh is drawn once for every man of its kind; the card reads his bones for this moment
// from a texture of clips (bake.js), and gives him his own build, bearing and shades of dress.
import * as THREE from 'three';
import { TEXH, TEXW } from './bake.js';
import { sides, time } from './light.js';
import { ORIGINS } from './models.js';
import { HAND } from './pose.js';
import { STAIN_FRAGMENT, STAIN_VERTEX } from './stains.js';

export const SKIN_HEAD = `
attribute vec4 aBone; attribute vec4 aCol; attribute vec4 iPos; attribute vec4 iAnim; attribute vec4 iTint; attribute vec4 iMind;
uniform sampler2D uClips; uniform float uT; uniform vec2 uSides; flat varying vec4 vDress; flat varying vec2 vPlain; varying float vLow; varying vec4 vCol; varying vec3 vBind; uniform vec3 uBind[${HAND.bones}];
mat4 boneRow(int b, int f){ int x=b*3+f/${TEXH}*${TEXW}, y=f%${TEXH}; vec4 a=texelFetch(uClips,ivec2(x,y),0),c=texelFetch(uClips,ivec2(x+1,y),0),d=texelFetch(uClips,ivec2(x+2,y),0); return transpose(mat4(a,c,d,vec4(0.,0.,0.,1.))); }
mat4 boneAt(int b, float f){ int i=int(f); float t=f-float(i); mat4 m=boneRow(b,i); return t<.02?m:m*(1.-t)+boneRow(b,i+1)*t; }
// On top of any movement: how he stoops and turns to look (bone() in men.js does the same sums). iMind: head to the left, stoop, body to the left, head down
mat4 about(vec3 o, float yaw, float bend, float drop){ float c=cos(yaw),s=sin(yaw),k=cos(bend),n=sin(bend); mat3 r=mat3(c,0.,-s, s*n,k,c*n, s*k,-n,c*k); mat4 m=mat4(r); m[3]=vec4(o-r*o-vec3(0.,drop,0.),1.); return m; }
#ifdef FOOT
#define UPPER(b) ((b>0&&b<7)||b>10)
#define HIP vec3(0.,.97,0.)
#else
#define UPPER(b) (b>11)
#define HIP vec3(0.,1.62,-.02)
#endif
mat4 poseOf(int b){ mat4 m=boneAt(b,iAnim.x); if(iAnim.z>.01) m=m*(1.-iAnim.z)+boneAt(b,iAnim.y)*iAnim.z;
  #ifdef FOOT
  if(UPPER(b)&&(iMind.y>.01||abs(iMind.z)>.01)) m=about(HIP,iMind.z,iMind.y*.62,iMind.y*.12)*m;
  #else
  if(UPPER(b)&&iMind.y>.01) m=about(HIP,0.,iMind.y*.7,0.)*m;
  else if((b==1||b==2)&&abs(iMind.z)>.01) m=about(vec3(0.,1.4,.62),iMind.z,0.,0.)*m;
  #endif
  return m; }
float own(float k){ return fract(sin(iTint.y*k+k)*43758.5453); }
void turn(inout vec3 v, float a){ float c=cos(a), s=sin(a); v=vec3(c*v.x+s*v.z,v.y,c*v.z-s*v.x); }
#ifdef FOOT
#define HEAD 2
#define HAT ${HAND.hat}
#else
#define HEAD 13
#define HAT 19
#endif
${STAIN_VERTEX}
// a grenadier's cap out of any hat: the brim is rolled up to a band of fur, the crown is a cloth bag that hangs down behind. band: 1 on the fur
void capped(inout vec3 p, inout vec3 n, out float band){ vec2 o=(p.xz-vec2(0.,.012))/vec2(1.,1.14); float r=length(o); vec2 d=r>.001?o/r:vec2(0.,1.); band=step(.116,r);
  if(band>.5){ float k=smoothstep(.116,.215,r); r=.116+.022*sin(3.14*k); p.y=mix(.13,.215+.045*smoothstep(-.4,1.,d.y),k); n=normalize(vec3(d.x,k-.4,d.y)); }
  else { float k=clamp((p.y-.15)/.11,0.,1.)*.45+.55*(1.-smoothstep(0.,.1,r))*step(.22,p.y); r=.114*sqrt(max(0.,1.-k))+.004; p.y=.17+.23*k-.12*k*k*k; n=normalize(vec3(d.x,.3+k,d.y-.4*k)); o=d*r*vec2(1.,1.14); p.xz=o+vec2(0.,.012-.17*k*k); return; }
  p.xz=d*r*vec2(1.,1.14)+vec2(0.,.012); }
void placeMan(inout vec3 p, inout vec3 n){
  int b=int(aBone.x+.5); int part=int(aBone.w+.5); bool hat=b==HEAD&&(part==6||part==7||part==8);
  #ifdef FOOT
  float fur=-1.; if(hat&&(int(iAnim.w+.5)&16)!=0){ if(part==6) capped(p,n,fur); else p=vec3(0.,.1,0.); }
  bleed(p+uBind[b],false,p,b); if(hat&&hatless()) p=vec3(0.,.1,0.);
  #else
  bleed(p+uBind[b],true,p,b); if(b>11) vWound=vec4(0.);
  #endif
  if(b==HEAD){                                     // hat set, hair length and the way he looks are his own
    if(hat){ turn(p,(own(3.1)-.5)*1.1); p.xz*=.94+.14*own(5.7); p.y+=p.x*(own(7.3)-.5)*.22; }
    if(part==5){ p.y=max(p.y,-.17+.2*own(9.1)*own(4.4)); p.xz*=.93+.13*own(8.2); }
    float look=(own(2.3)-.5)*.5; bool minds=iMind.x!=0.; if(!minds) look+=(own(11.9)-.5)*.9*smoothstep(.55,.95,sin(uT*(.13+.16*own(6.1))+own(1.7)*40.)); else look=look*.4+iMind.x; float down=(own(12.7)-.5)*.16+iMind.w+iMind.y*.35;
    float dc=cos(down),ds=sin(down); p.yz=vec2(dc*p.y-ds*p.z,ds*p.y+dc*p.z); n.yz=vec2(dc*n.y-ds*n.z,ds*n.y+dc*n.z); turn(p,look); turn(n,look);
  }
  if(part==19&&(own(13.3)>.62||(int(iAnim.w+.5)&8)!=0)) p=vec3(0.,.1,0.);    // not everyone still has his knapsack; gunners lay theirs off to work
 mat4 m=poseOf(hat?HAT:b); vec4 q=m*vec4(p,1.); vec3 k=mat3(m)*n;
  float w2=aBone.z/255.; vCol=aCol; vBind=position+float(b)*.37;
  if(w2>.004){ int c=int(aBone.y+.5); mat4 m2=poseOf(c); vec4 q2=m2*vec4(p+uBind[b]-uBind[c],1.); q=mix(q,q2,w2); k=mix(k,mat3(m2)*n,w2); }
  #ifdef FOOT
  if(iMind.y>.01&&!UPPER(b)){ float low=1.-smoothstep(.0,1.,abs(q.y-.5)*2.); q.z+=low*.17*iMind.y; q.y-=smoothstep(.05,.9,q.y)*.12*iMind.y; } // his knees give
  #endif
  float slot=aBone.w; int fl=int(iAnim.w+.5); bool charges=slot>199.; if(charges) slot-=200.; bool plug=slot>14.5&&slot<15.5||slot>99.;
  #ifdef FOOT
  if(charges&&(fl&4)!=0) q.xyz=vec3(0.,.9,0.);     // he has powder flasks, no bandolier
  if((plug&&(fl&1)==0)||((fl&2)!=0&&(b==11||b==12))) q.xyz=vec3(0.,.9,0.);
  #else
  if((fl&8)!=0&&b==18) q.xyz=vec3(0.,1.2,0.);      // a rider with something else in his right hand
  #endif
  if(slot>99.) slot-=106.;
  float s=1.+(iTint.y-.5)*.12; q.xyz*=s; float bulk=(own(15.1)-.5)*.13; if(b<11||b>11) q.xz*=1.+bulk*.6;
  q.x+=q.y*(fract(iTint.y*61.7)-.5)*.045; q.z+=q.y*(fract(iTint.y*83.3)-.5)*.05; vLow=q.y;
  // main.js works out the same lean and turn, so that the smoke leaves this man's own muzzle
  float hd=iPos.w+(fract(iTint.y*97.1)-.5)*.16, c=cos(hd), d=sin(hd); float large=max(1.,mod(iTint.w,8.)); vPlain=vec2(max(smoothstep(1.05,1.7,large),.85*smoothstep(uSides.x,uSides.y,distance(iPos.xyz,cameraPosition))),step(8.,mod(iTint.w,16.))+2.*step(16.,iTint.w));  // seen from high up: larger than life, in plain blue or red
  p=vec3(c*q.x+d*q.z,q.y,-d*q.x+c*q.z)*large+iPos.xyz; n=vec3(c*k.x+d*k.z,k.y,-d*k.x+c*k.z);
  if(!(dot(n,n)>1e-6)) n=vec3(0.,1.,0.);
  #ifdef FOOT
  if(fur>=0.) slot=fur>.5?6.:1.;
  #endif
  vDress=vec4(iTint.x,slot==19.?8.:slot,iTint.y,mod(iTint.z,2.));
}`;
/** What SKIN_HEAD needs to know. */
export const crowdUniforms = (clips, dress, foot) => ({
  uClips: { value: clips },
  uT: time,
  uSides: sides,
  uBind: {
    value: Array.from(
      { length: HAND.bones },
      (_, b) => new THREE.Vector3(...((foot && HAND.bind[b]) || ORIGINS(foot)[b] || [0, 0, 0])),
    ),
  },
  uDress: { value: dress },
});
/** Makes a material pose the crowd. depth: only for shadows. near: with the weave of the cloth. */
export function crowdMaterial(mat, clips, dress, foot, depth, near) {
  mat.defines = { ...(mat.defines || {}), ...(foot ? { FOOT: 1 } : {}), ...(near ? { NEAR: 1 } : {}) };
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, crowdUniforms(clips, dress, foot));
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + SKIN_HEAD);
    if (depth)
      sh.vertexShader = sh.vertexShader.replace(
        '#include <begin_vertex>',
        'vec3 transformed=position; vec3 nn=vec3(0.,1.,0.); placeMan(transformed,nn);',
      );
    else {
      sh.vertexShader = sh.vertexShader
        .replace(
          '#include <beginnormal_vertex>',
          'vec3 objectNormal=normal; vec3 posed=position; placeMan(posed,objectNormal);',
        )
        .replace('#include <begin_vertex>', 'vec3 transformed=posed;');
      sh.fragmentShader = sh.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nuniform sampler2D uDress; flat varying vec4 vDress; flat varying vec2 vPlain; varying float vLow; varying vec4 vCol; varying vec3 vBind; varying vec4 vWound; float hs(float n){return fract(sin(n*78.233)*43758.5453);} float h3(vec3 p){p=fract(p*.3183099+vec3(.1,.2,.3));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));} float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}',
        )
        .replace(
          '#include <color_fragment>',
          `int sl=int(vDress.y+.5); vec3 dc=texelFetch(uDress,ivec2(sl,int(vDress.x+.5)),0).rgb; dc*=dc; float sd=vDress.z;
          float q1=hs(sd*91.+float(sl)), q2=hs(sd*29.+7.*float(sl));
          if(sl==0){ dc*=.72+.46*q1; dc=mix(dc,dc*vec3(1.16,1.,.78),q2*.7); }                       // faded, darker or browner cloth
          if(sl==0||sl==16) dc=mix(dc,mix(vec3(.11,.27,.68),vec3(.74,.115,.055),mod(vPlain.y,2.))*(.8+.35*q1),vPlain.x*(sl==0?.9:.5));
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
          ${STAIN_FRAGMENT}
          diffuseColor.rgb=dc;`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          'float roughnessFactor=sl==10||sl==15?.46:sl==17?.38:sl==20?.12:sl==13?.56:sl==4?.62:sl==11?.5:sl==8||sl==9?.6:.96; roughnessFactor=mix(roughnessFactor,.42,soaked);',
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
          #ifdef NEAR
          if(cloth&&fine>.01){ float e=n3(vBind*380.)*.0007+n3(vBind*60.)*.0012; vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition); vec3 r1=cross(dy,normal),r2=cross(normal,dx); float dt=dot(dx,r1); normal=normalize(abs(dt)*normal-fine*.8*sign(dt)*(dFdx(e)*r1+dFdy(e)*r2)); }
          #endif`,
        )
        .replace(
          '#include <aomap_fragment>',
          `float ao=clamp(vCol.a,0.,1.);
          #ifndef NEAR
          ao=mix(1.,ao,.6);
          #endif
 reflectedLight.indirectDiffuse*=ao; reflectedLight.directDiffuse*=mix(1.,ao,.3); reflectedLight.directSpecular=min(reflectedLight.directSpecular*ao,vec3(1.));`,
        )
        .replace(
          '#include <opaque_fragment>',
          'if(vPlain.y>1.5){ float edge=1.-abs(dot(normalize(normal),normalize(vViewPosition))); outgoingLight=outgoingLight*1.15+vec3(1.,.8,.42)*(.025+.6*edge*edge*edge*edge); } // the man pointed at\n outgoingLight=clamp(outgoingLight,vec3(0.),vec3(3.)); if(outgoingLight.r!=outgoingLight.r) outgoingLight=vec3(.05); if(int(vDress.y+.5)==21) outgoingLight=outgoingLight*.6+vec3(1.05,.2,.03); // a live coal\n#include <opaque_fragment>',
        );
    }
  };
  mat.customProgramCacheKey = () => (foot ? 'foot' : 'horse') + (depth ? 'D' : '') + (near ? 'N' : '');
  return mat;
}
