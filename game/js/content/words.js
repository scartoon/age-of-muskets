// Words of command. Units call these at the moment they act on them. 'src' says whether the words are period or rebuilt by us.
// audio: put a sound file path here (mp3 or wav) and it plays at the unit, with distance and delay, in place of the caption alone.
const RB = 'Rebuilt by us, in modern spelling: no Dutch drill book of the 1690s found yet';
const G97 = "L'Art Militaire François (Giffart, 1697)";
const voice = n => `voices/${n}.mp3`;
const w = (say, means, src, audio = null) => ({ say, means, src, audio });
export const WORDS = {
  French: {
    ready: w('Mousquetaires, aprestez-vous !', 'Musketeers, make ready', `${G97}, fig. 57`, voice('fr_ready')),
    present: w('En joüe !', 'Present', `${G97}, fig. 59`, voice('fr_aim')),
    fire: w('Tirez !', 'Fire', `${G97}, fig. 60`, voice('fr_fire')),
    carry: w('Portez bien vos armes !', 'Carry your arms', `${G97}, fig. 65`),
    bayonet: w('Mettez la bayonnette au canon !', 'Fix bayonets', `${G97}, fig. 55`, voice('fr_bayonet')),
    pikes: w('En avant, présentez la pique !', 'To the front, level pikes', `${G97}, fig. 76`),
    pikesHorse: w(
      'Présentez la pique à la Cavalerie !',
      'Pikes against horse',
      `${G97}, fig. 79`,
      voice('fr_pike_cavalry'),
    ),
    march: w('Marche !', 'March', 'Rebuilt by us'),
  },
  German: {
    ready: w(
      'Musquetirer, machet euch fertig !',
      'Musketeers, make ready',
      `${G97}, fig. 57, German caption`,
      voice('de_ready'),
    ),
    present: w('Schlaget an !', 'Present', `${G97}, fig. 59, German caption`, voice('de_aim')),
    fire: w('Gebet Feuer !', 'Fire', `${G97}, fig. 60, German caption`, voice('de_fire')),
    bayonet: w('Das Bajonet in den Lauff !', 'Fix bayonets', `${G97}, fig. 55, German caption`, voice('de_bayonet')),
    march: w('Marsch !', 'March', 'Rebuilt by us'),
  },
  Dutch: {
    ready: w('Musketiers, maakt u gereed !', 'Musketeers, make ready', RB, voice('nl_ready')),
    present: w('Legt aan !', 'Present', RB, voice('nl_aim')),
    fire: w('Geeft vuur !', 'Fire', RB, voice('nl_fire')),
    bayonet: w('De bajonet in de loop !', 'Fix bayonets', RB, voice('nl_bayonet')),
    pikes: w('Velt de piek !', 'Level pikes', RB),
    pikesHorse: w('Velt de piek tegen de ruiterij !', 'Pikes against horse', RB, voice('nl_pike_cavalry')),
    march: w('Marcheert !', 'March', RB),
  },
};

/** The words this unit's officers use. */
export const wordsOf = u => WORDS[u.language];
