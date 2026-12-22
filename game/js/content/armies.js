// Armies and regiments. An army says how its men are armed and drilled; a regiment who they are and what they look like.
import { F } from './facts.js';
import { GUNS } from './weapons.js';

export const ARMIES = {
  french: {
    name: 'French',
    general: 'The French general',
    guns: GUNS.french, // [matchlock, flintlock]
    rounds: F.roundsFrench,
    reload: [F.reloadMatch, F.reloadFlintFrench],
    ball: F.frenchBall,
    drill: 'ranks', // see js/sim/drills.js
  },
  allied: {
    name: 'Allied',
    general: 'The Allied general',
    guns: GUNS.allied,
    rounds: F.roundsAllied,
    reload: [F.reloadMatch, F.reloadFlintAllied],
    ball: 1,
    drill: 'platoon',
  },
};

// language: whose words of command and answers they use (words.js, replies.js)
// look: dress, from looks.js      march: the drum march their drummers beat (js/sound/music.js), if they have one
export const REGIMENTS = {
  navarre: { language: 'French', look: 'navarre', march: 'french_march' },
  etranger: { language: 'French', look: 'etranger' },
  dutchFoot: { language: 'Dutch', look: 'dutch', march: 'dutch_march' },
  germanFoot: { language: 'German', look: 'german' },
  dutchHorse: { language: 'Dutch', look: 'dhorse' },
};
