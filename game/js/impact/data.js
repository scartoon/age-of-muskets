// What happens when a charge arrives: every number, with where it came from and how far to trust it.
// confidence: 'good', 'fair' or 'guess', as in js/data.js.
const P = 'Ardant du Picq, Battle Studies';

export const IMPACT_FACTS = {
  manMass: {
    v: 78,
    unit: 'kg',
    label: 'A soldier with his kit',
    src: 'About 63 kg of man and 15 kg of clothes, musket, sword and pouches. No period figure found.',
    confidence: 'guess',
  },
  horseMass: {
    v: 560,
    unit: 'kg',
    label: 'A troop horse with rider and saddle',
    src: 'Modern weight of a horse about 15 hands high, some 450 kg, with a rider and saddle of 110 kg. Later French rules asked for about that height; none found for 1690.',
    confidence: 'fair',
  },
  fallAt: {
    v: 2.1,
    unit: 'm/s',
    label: 'Sudden push that knocks a man off his feet',
    src: 'No source found. About a brisk walking pace gained in an instant.',
    confidence: 'guess',
  },
  staggerAt: {
    v: 0.6,
    unit: 'm/s',
    label: 'Sudden push that makes a man stagger',
    src: 'As above.',
    confidence: 'guess',
  },
  horseFallAt: {
    v: 4.8,
    unit: 'm/s',
    label: 'Sudden check that brings a horse down',
    src: 'No source found.',
    confidence: 'guess',
  },
  dodge: {
    v: 0.35,
    unit: '',
    label: 'Men who spring aside from a horse',
    src: 'No figure found.',
    confidence: 'guess',
  },
  dread: {
    v: 0.3,
    unit: '',
    label: 'Heart lost by a unit for each man ridden down, as a share of what a man lost costs',
    src: 'No figure found. Once horse was among foot the fight was usually over, more from fear than from wounds.',
    confidence: 'guess',
  },
  slide: {
    v: 6,
    unit: 'm/s²',
    label: 'How fast the ground stops a falling man',
    src: 'Ordinary friction of cloth and leather on earth, about 0.6 of his weight.',
    confidence: 'fair',
  },
  horseStops: {
    v: 2.4,
    unit: 'm/s',
    label: 'Speed below which a horse will push no further into standing men',
    src: `${P}: cavalry that does meet resistance is soon brought to a stand. The speed is ours.`,
    confidence: 'guess',
  },
  checks: {
    v: 0.8,
    unit: '',
    label: 'Horses reined back before meeting other horse head on',
    src: `${P}: in a charge at the gallop about three in four try to avoid the shock; hands, rearing and swinging heads take the force out of it. He wrote in the 1860s, from many earlier wars.`,
    confidence: 'fair',
  },
  brake: {
    v: 4.2,
    unit: 'm/s²',
    label: 'How hard a horse can pull up',
    src: 'No source found. Stops from a gallop in five or six metres.',
    confidence: 'guess',
  },
  footChecks: {
    v: 0.85,
    unit: '',
    label: 'Men on foot who slow down before running onto the enemy',
    src: `${P} calls a true collision of infantry almost unknown: one side goes, or both halt face to face. Lynn, Giant of the Grand Siècle, pp. 488 to 489, suspects bayonet charges often cleared a position before the troops met.`,
    confidence: 'fair',
  },
  pikeStop: {
    v: 0.1,
    unit: '',
    label: 'Horse brought down when it runs onto a standing pikeman',
    src: 'Only after the horses have failed to refuse, so the pikes are already in disorder. No figure found.',
    confidence: 'guess',
  },
  bayonetStop: { v: 0.03, unit: '', label: 'The same for a fixed bayonet', src: 'As above.', confidence: 'guess' },
  deadHorse: {
    v: true,
    unit: '',
    label: 'A horse shot at the gallop still ploughs on',
    src: 'At García Hernández in 1812 a dying horse crashed into a French square, knocked down at least six men and opened the gap by which it was broken (Wikipedia, Battle of García Hernández).',
    confidence: 'fair',
  },
};
export const I = Object.fromEntries(Object.entries(IMPACT_FACTS).map(([k, f]) => [k, f.v]));
