// Dress: the colours of every part of a man, by regiment. A regiment names its look in js/content/armies.js.
import * as THREE from 'three';

// Numbers for the parts, stored in the models and used by crowd-shader.js.
export const S = {
  coat: 0,
  facing: 1,
  breeches: 2,
  stocking: 3,
  skin: 4,
  hair: 5,
  hat: 6,
  lace: 7,
  leather: 8,
  wood: 9,
  steel: 10,
  shoe: 11,
  linen: 12,
  horse: 13,
  mane: 14,
  bayonet: 15,
  cloth: 16,
  brass: 17,
  mouth: 18,
  pack: 19,
  eye: 20,
  ember: 21,
  match: 22,
  powder: 23,
};

// Dress. Coat cloth and facings are the least certain part of the whole prototype: see the notes in the game.
const base = {
  breeches: '#8d8574',
  stocking: '#a99f8c',
  skin: '#d6a585',
  hair: '#4a3626',
  hat: '#1d1a18',
  lace: '#d9d2bd',
  leather: '#977447',
  wood: '#5a3a22',
  steel: '#80858a',
  shoe: '#231c17',
  linen: '#e3ddcd',
  horse: '#4b3020',
  mane: '#17110d',
  bayonet: '#a4a9ad',
  cloth: '#2f4a86',
  brass: '#b8924a',
  mouth: '#5b3326',
  pack: '#977447',
  eye: '#ffffff',
  ember: '#7a2a12',
  match: '#c3b083',
  powder: '#26231f',
};
export const LOOKS = {
  navarre: { coat: '#b9b3a4', facing: '#8f2b22', breeches: '#a49d8d' },
  navarreG: { coat: '#b9b3a4', facing: '#8f2b22', hat: '#5a3a28', lace: '#8f2b22' },
  etranger: { coat: '#3a4868', facing: '#8f2b22', cloth: '#3a4868', leather: '#c2a878' },
  dutch: { coat: '#43598a', facing: '#b98a4c', stocking: '#a98f68' },
  german: { coat: '#8a2f26', facing: '#d3c9ae', breeches: '#8a2f26' },
  dhorse: { coat: '#6b5a45', facing: '#a34a2a', cloth: '#a34a2a' },
  staffF: { coat: '#28427f', facing: '#a32b22', lace: '#d8b65a', cloth: '#a32b22', hat: '#1d1a18' },
  gunF: { coat: '#6f7f96', facing: '#8f2b22' },
  gunD: { coat: '#5b5a52', facing: '#a34a2a' },
  // the people of js/regiment/. Drummers and trumpeters wore a livery: the king's in royal regiments, else the colonel's (Chartrand,
  // Les drapeaux militaires en Nouvelle-France). The shades, and all of the Allies', are ours. cloth: the sash, and banners.
  offF: { coat: '#6f6658', facing: '#8f2b22', lace: '#d8b65a', cloth: '#e6dfcc', stocking: '#8f2b22' },
  offA: { coat: '#5a3a2c', facing: '#2d4a78', lace: '#d8b65a', cloth: '#c9702a', stocking: '#77706a' },
  capF: { coat: '#6f6658', facing: '#8f2b22', lace: '#d8b65a', cloth: '#8f2b22' },
  capA: { coat: '#5a3a2c', facing: '#2d4a78', lace: '#d8b65a', cloth: '#2d4a78' },
  drumKing: {
    coat: '#28427f',
    facing: '#a32b22',
    lace: '#e6dfcc',
    breeches: '#28427f',
    stocking: '#a32b22',
    cloth: '#28427f',
  },
  drumBuff: { coat: '#a8843f', facing: '#7c2a22', lace: '#e6dfcc', stocking: '#7c2a22', cloth: '#7c2a22' },
  drumGreen: { coat: '#3f5c3c', facing: '#b8923f', lace: '#d8c27a', cloth: '#3f5c3c' },
  drumDutch: { coat: '#a8602c', facing: '#2d4a78', lace: '#e6dfcc', stocking: '#2d4a78', cloth: '#a8602c' },
  priest: { coat: '#1b1917', facing: '#1b1917', breeches: '#1b1917', stocking: '#1b1917', lace: '#1d1a18' },
  surgeon: { coat: '#4d4133', facing: '#4d4133', lace: '#1d1a18' },
  staffA: { coat: '#8e2f25', facing: '#2d4a78', lace: '#d8b65a', cloth: '#2d4a78' },
  // a dead man who has been stripped to his shirt: js/alive/care.js
  stripped: {
    coat: '#d5cdba',
    facing: '#d5cdba',
    breeches: '#cfc6b2',
    stocking: '#c9a287',
    lace: '#d5cdba',
    shoe: '#c9a287',
    leather: '#d5cdba',
  },
  // staffF, the look of the French dragoons, on foot: "heavy boots" (Chandler, p. 35)
  dragoonF: {
    coat: '#28427f',
    facing: '#a32b22',
    lace: '#d8b65a',
    cloth: '#a32b22',
    hat: '#1d1a18',
    stocking: '#33251a',
  },
};
export const LOOKROW = Object.fromEntries(Object.keys(LOOKS).map((k, i) => [k, i]));
export function palette() {
  const names = Object.keys(LOOKS),
    W = 24,
    d = new Uint8Array(W * names.length * 4),
    c = new THREE.Color();
  names.forEach((n, r) => {
    const o = { coat: '#999', facing: '#555', ...base, ...LOOKS[n] };
    for (const [k, s] of Object.entries(S)) {
      c.set(o[k]);
      const [x, y, z] = [c.r, c.g, c.b].map(v => Math.round(Math.sqrt(v) * 255));
      d.set([x, y, z, 255], (r * W + s) * 4);
    }
  });
  const t = new THREE.DataTexture(d, W, names.length, THREE.RGBAFormat);
  t.needsUpdate = true;
  return t;
}
