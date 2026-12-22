// Fleurus, 1 July 1690: one corner of the field.
// Navarre and Royal-Etranger stood on the French left wing. The sources do not name the units that faced them here.
import { F } from '../facts.js';

export const FLEURUS = {
  name: 'Fleurus, 1 July 1690',
  gap: 250, // metres between the two lines
  sides: [
    {
      army: 'french',
      // at: metres along the line, negative to the unit's own right. back: metres behind the front line, horse 18 if left out.
      // prettier-ignore
      units: [
        { name: 'Navarre, right wing', short: 'Right wing', regiment: 'navarre', type: 'musket', men: 250, ranks: F.ranksFrench, fusils: F.fusilShare, steady: 69, at: -42.8 },
        { name: 'Navarre, pikes', short: 'Pikes', regiment: 'navarre', type: 'pike', men: 150, ranks: F.ranksFrench, steady: 74, at: 0, colours: 'navarre' },
        { name: 'Navarre, left wing', short: 'Left wing', regiment: 'navarre', type: 'musket', men: 250, ranks: F.ranksFrench, fusils: F.fusilShare, steady: 69, at: 42.8 },
        { name: 'Navarre, grenadiers', short: 'Grenadiers', regiment: 'navarre', grenadiers: true, look: 'navarreG', type: 'musket', men: 50, ranks: F.ranksFrench, fusils: 1, steady: 80, at: -82 },
        { name: 'Royal-Étranger, 1st squadron', short: '1st squadron', regiment: 'etranger', type: 'horse', men: 140, ranks: 3, steady: 82, at: -160 },
        { name: 'Royal-Étranger, 2nd squadron', short: '2nd squadron', regiment: 'etranger', type: 'horse', men: 140, ranks: 3, steady: 82, at: 130 },
      ],
    },
    {
      army: 'allied',
      // prettier-ignore
      units: [
        { name: 'Dutch foot, right wing', short: 'Right wing', regiment: 'dutchFoot', type: 'musket', men: 200, ranks: F.ranksDutch, fusils: F.fusilShareDutch, steady: 80, at: -49.5 },
        { name: 'Dutch foot, pikes', short: 'Pikes', regiment: 'dutchFoot', type: 'pike', men: 120, ranks: 5, steady: 82, at: 0, colours: 'dutch' },
        { name: 'Dutch foot, left wing', short: 'Left wing', regiment: 'dutchFoot', type: 'musket', men: 200, ranks: F.ranksDutch, fusils: F.fusilShareDutch, steady: 80, at: 49.5 },
        { name: 'German foot, no pikes', short: 'German foot', regiment: 'germanFoot', type: 'musket', men: 220, ranks: 4, fusils: 1, steady: 78, at: 130, colours: 'german' },
        { name: 'Dutch horse, 1st squadron', short: '1st squadron', regiment: 'dutchHorse', type: 'horse', men: 130, ranks: 3, steady: 66, at: -150 },
        { name: 'Dutch horse, 2nd squadron', short: '2nd squadron', regiment: 'dutchHorse', type: 'horse', men: 130, ranks: 3, steady: 66, at: 215 },
      ],
    },
  ],
};
