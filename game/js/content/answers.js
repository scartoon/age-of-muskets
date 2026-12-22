// What an officer answers to each order. By Simon's choice every order is answered aloud, as in Total War; the custom of the time
// was silence in the ranks. The wording is ours.
//   key: the order's id, or 'fast' for a march at the quick step, 'fix' and 'unfix' for bayonets, 'sent' for the aide beside the
//   general as a courier is told off. A key without a list here gets one of 'any'.
//   audio: a path in sounds/replies/. While a line has no recording, one of 'any' that has one is spoken in its place.
const a = (say, means, audio = null) => ({ say, means, audio: audio && `sounds/replies/${audio}.mp3` });

export const ANSWERS = {
  French: {
    any: [
      a('À vos ordres.', 'At your orders.', 'fr_musket_1'),
      a('Nous sommes prêts.', 'We are ready.', 'fr_musket_2'),
    ],
    sent: [a('Au galop, monsieur !', 'At the gallop, sir!'), a('L’ordre part, monsieur.', 'The order is off, sir.')],
    move: [a('Nous marchons.', 'We march.')],
    fast: [a('Pressons le pas !', 'Quicken the pace!')],
    halt: [a('Halte !', 'Halt!')],
    back: [a('Nous nous retirons.', 'We are falling back.')],
    attack: [a('Nous allons à eux.', 'We are going for them.')],
    charge: [a('Chargeons ! Vive le Roi !', 'Charge! Long live the King!')],
    hold: [a('On ne tire pas !', 'No one fires!')],
    volley: [a('Tous ensemble, à mon ordre.', 'All together, on my order.')],
    roll: [a('Feu par rangs !', 'Fire by ranks!')],
    range: [a('Nous les laisserons approcher.', 'We will let them come on.')],
    fix: [a('Bayonnette au canon !', 'Fix bayonets!')],
    unfix: [a('Ôtez la bayonnette !', 'Remove bayonets!')],
    square: [a('Formez le carré !', 'Form square!')],
    line: [a('En bataille !', 'Into line!')],
  },
  Dutch: {
    any: [a('Wij staan gereed.', 'We stand ready.', 'nl_musket_1')],
    sent: [a('Terstond, mijnheer!', 'At once, sir!')],
    move: [a('Wij marcheren.', 'We march.')],
    fast: [a('Vlugger, mannen!', 'Quicker, men!')],
    halt: [a('Halt!', 'Halt!')],
    back: [a('Wij trekken terug.', 'We are falling back.')],
    attack: [a('Wij gaan op hen af.', 'We are going for them.')],
    charge: [a('Val aan!', 'Charge!')],
    hold: [a('Niemand schiet!', 'No one fires!')],
    volley: [a('Allen tegelijk, op mijn woord.', 'All together, on my word.')],
    roll: [a('Vuur bij pelotons!', 'Fire by platoons!')],
    range: [a('Laat ze naderen.', 'Let them come on.')],
    fix: [a('Bajonet in de loop!', 'Fix bayonets!')],
    unfix: [a('Bajonet uit de loop!', 'Remove bayonets!')],
    square: [a('Vormt carré!', 'Form square!')],
    line: [a('In linie!', 'Into line!')],
  },
  German: {
    any: [a('Zu Befehl.', 'At your command.')],
    move: [a('Wir marschieren.', 'We march.')],
    fast: [a('Schneller, Leute!', 'Quicker, men!')],
    halt: [a('Halt!', 'Halt!')],
    back: [a('Wir weichen zurück.', 'We are falling back.')],
    attack: [a('Wir gehen auf sie zu.', 'We are going for them.')],
    charge: [a('Drauf!', 'At them!')],
    hold: [a('Keiner schießt!', 'No one fires!'), a('Wir halten stand!', 'We are standing firm!', 'de_musket_4')],
    volley: [a('Alle zugleich, auf mein Wort.', 'All together, on my word.')],
    roll: [a('Feuer nach Pelotons!', 'Fire by platoons!')],
    range: [a('Lasst sie herankommen.', 'Let them come on.')],
    fix: [a('Bajonett in den Lauf!', 'Fix bayonets!')],
    unfix: [a('Bajonett heraus!', 'Remove bayonets!')],
    square: [a('Ins Karree!', 'Form square!')],
    line: [a('In Linie!', 'Into line!')],
  },
};

/** The key of an order's answers. */
export const answerKey = o =>
  o.id === 'move' && o.pace === 'quick' ? 'fast' : o.id === 'bayonet' ? (o.fix ? 'fix' : 'unfix') : o.id;
