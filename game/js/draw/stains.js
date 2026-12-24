// Blood on a man's or a horse's coat, and a limb that is gone: one number that crowd-shader.js reads together with the dirt on him.
//   men.put(..., dirt + stain(where, seconds since), side)
// And BLOOD, how much of it is shown at all: the player's choice.

import { HAND } from './pose.js';

/** 'full', 'little': no torn limbs and only small stains, or 'none'. */
export const BLOOD = { level: 'full' };
export const LEVELS = ['full', 'little', 'none'];

// where on the body as it was modelled, standing: x to his left, y up, z ahead; then how far it can spread. The numbers are used by the shader
const FOOT = {
  head: [0.045, 1.66, 0.08, 0.13],
  chest: [0.06, 1.3, 0.12, 0.23],
  belly: [-0.03, 1.02, 0.12, 0.23],
  leg: [-0.1, 0.72, 0.05, 0.2],
  arm: [0.2, 1.24, 0.02, 0.17],
  spatter: [0, 1.25, 0.1, 1], // another man's
  legGone: [-0.1, 0.5, 0.0, 0.2], // below the right knee
  armGone: [0.19, 1.14, 0.0, 0.2], // below the left elbow
  torn: [0.02, 1.16, 0.1, 0.29], // a cannonball through the body
};
const HORSE = {
  flank: [0.2, 1.15, -0.1, 0.36],
  breast: [0.05, 1.2, 0.75, 0.36], // not 'chest': a name stands for one place only
  neck: [0.06, 1.62, 0.85, 0.3],
  quarters: [0.18, 1.25, -0.75, 0.42],
};
const PLACES = [...Object.keys(FOOT), ...Object.keys(HORSE)],
  NUMBER = Object.fromEntries(PLACES.map((k, i) => [k, i + 1]));
export const HORSE_PLACES = Object.keys(HORSE);

/** Wool and linen take it up quickly at first: "a sudden flow at the moment of injury, and nothing more" (Longmore, 1861, on primary hemorrhage). */
export function stain(where, age, most = 1) {
  if (BLOOD.level === 'none' || !(where in NUMBER)) return 0;
  const little = BLOOD.level === 'little',
    at = !little
      ? where
      : where === 'legGone'
        ? 'leg'
        : where === 'armGone'
          ? 'arm'
          : where === 'torn'
            ? 'chest'
            : where,
    size = where === 'spatter' ? 1 : 0.22 + 0.78 * (1 - Math.exp(-Math.max(0, age) / 45));
  if (little && where === 'spatter') return 0;
  return 2 * (NUMBER[at] + 16 * Math.round(15 * size * most * (little ? 0.5 : 1)));
}

const vec = q => `vec4(${q.map(v => v.toFixed(3)).join(',')})`;
/** For the vertex shader. vWound: how far from the middle of the stain, as a share of its size; w: how strong, or 0. -1 less: spatter. */
export const STAIN_VERTEX = `varying vec4 vWound;
const vec4 STAINS[${PLACES.length}]=vec4[](${[...Object.values(FOOT), ...Object.values(HORSE)].map(vec).join(',')});
void bleed(vec3 p, bool horse, inout vec3 cut, int b){ float code=floor(iTint.z*.5+.01); vWound=vec4(0.); if(code<.5) return;
  int k=int(mod(code,16.)+.5); float n=floor(code/16.)/15.;
  if(horse!=(k>${Object.keys(FOOT).length})) return;
  vec4 s=STAINS[k-1]; vWound=vec4(p,-n); if(k!=${NUMBER.spatter}) vWound=vec4((p-s.xyz)/(s.w*max(.2,n)),1.);
  if(k==${NUMBER.legGone}){ if(b==10) cut.y=max(cut.y,-.07); }
  else if(k==${NUMBER.armGone}){ if(b==4) cut.y=max(cut.y,-.05); else if(b==${HAND.fist[0]}||b==${HAND.fingers[0]}) cut=vec3(0.); } }
bool hatless(){ int k=int(mod(floor(iTint.z*.5+.01),16.)+.5); return k>=${NUMBER.legGone}&&k<=${NUMBER.torn}; }`;

/** For the fragment shader, after the colour of the cloth is known: 'dc'; needs n3(), and the slot 'sl'. soaked: used for the shine. */
export const STAIN_FRAGMENT = `float soaked=0.;
  if(vWound.w>.5){ float d=length(vWound.xyz*vec3(1.,.72,.8))+(n3(vBind*23.+sd*40.)-.5)*.75; soaked=smoothstep(1.,.62,d); }
  else if(vWound.w<-.01){ // drops, one in some of the cells of a fine net, thicker on some parts of him than on others
    vec3 q=vWound.xyz*vec3(46.,34.,46.), c=floor(q); float some=n3(c*1.71+sd*70.+.4), wide=.1+.55*fract(some*37.);
    soaked=.8*smoothstep(wide,wide*.55,length(q-c-.35-.3*vec3(fract(some*91.),fract(some*173.),.5)))*step(.5,some)*smoothstep(.34,.6,n3(vWound.xyz*7.+sd*90.)-.3*(1.+vWound.w))*smoothstep(.4,.9,vWound.y); }
  if(soaked>0.&&sl!=20&&sl!=21) dc=mix(dc,mix(vec3(.13,.009,.007),vec3(.036,.0042,.0036),soaked*(.55+.45*n3(vBind*9.+sd*12.))),soaked*.93);`;
