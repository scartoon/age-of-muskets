// Every number that claims to be history lives here, with where it came from and how far to trust it.
// confidence: 'good' = stated for c.1690 by the source; 'fair' = nearby date, other army, or worked out from a source; 'guess' = our estimate.
const Ch = 'Chandler, The Art of Warfare in the Age of Marlborough', Ly = 'Lynn, Giant of the Grand Siècle';
export const FACTS = {
  reloadMatch: { v: 60, unit: 's', label: 'Reloading a matchlock', src: `${Ch}, p. 76: one shot a minute was considered good. ${Ly}, pp. 458 and 462: Vauban's trials gave 30 shots in half an hour.`, confidence: 'good' },
  reloadFlintFrench: { v: 60, unit: 's', label: 'Reloading a French flintlock (fusil)', src: `${Ly}, p. 460: French soldiers took about a minute with either weapon.`, confidence: 'good' },
  reloadFlintAllied: { v: 36, unit: 's', label: 'Reloading a Dutch or German flintlock', src: `${Ch}, p. 77: 26 movements instead of 44, and the rate of fire doubled. Set a little slower than double for battle conditions.`, confidence: 'fair' },
  fouling: { v: .012, unit: 'per shot', label: 'Slower loading as the barrel fouls', src: `${Ch}, p. 76 says fouling made one shot a minute hard to keep up, but gives no figure.`, confidence: 'guess' },
  misfireMatch: { v: .42, unit: '', label: 'Matchlock misfires', src: `${Ch}, p. 75: up to one shot in two, much of it from damp and inexperienced men. Set a little lower for a dry July day.`, confidence: 'fair' },
  misfireFlint: { v: .33, unit: '', label: 'Flintlock misfires', src: `${Ch}, p. 77: four shots in twelve. ${Ly}, p. 460, agrees.`, confidence: 'good' },
  accuracy: { v: .6, unit: '', label: 'Chance that a ball fired from very close hits a man', src: `Worked back from Captain Parker's account of Malplaquet (${Ch}, p. 120): about 600 balls at under 100 paces for some 40 casualties, roughly 1 in 15. Set so that shots in the thick of the smoke average out near that.`, confidence: 'fair' },
  hitHead: { v: .1, unit: '', label: 'Hits that strike the head', src: 'Rough share of a standing man, seen from in front.', confidence: 'guess' },
  hitBody: { v: .4, unit: '', label: 'Hits that strike the body', src: 'As above. The rest strike the legs.', confidence: 'guess' },
  hitArm: { v: .18, unit: '', label: 'Hits that strike the arms', src: 'As above.', confidence: 'guess' },
  swordWound: { v: .06, unit: '', label: "Share of a horseman's telling blows that put a man out of action", src: `Set so that wounds divide roughly as Lynn's hospital figures do (p. 489: 71% firearms, 16% swords, 3% bayonets, 10% cannon). Hand-to-hand fights are settled by nerve far more than by killing.`, confidence: 'fair' },
  pointWound: { v: .035, unit: '', label: 'The same for bayonet, pike and musket butt', src: 'As above.', confidence: 'fair' },
  accuracyFall: { v: 34, unit: 'm', label: 'Distance over which that chance falls to a third', src: `Fitted to the same account. ${Ch}, p. 76: accuracy beyond 60 yards was exceptional. ${Ly}, p. 458: aimed fire worked to about 80 yards.`, confidence: 'fair' },
  frenchBall: { v: .9, unit: '×', label: 'Lighter French ball', src: `${Ly}, p. 460: the smaller French ball was less likely to put a man out of action. The size of the effect is ours.`, confidence: 'guess' },
  roundsFrench: { v: 15, unit: 'rounds', label: 'Rounds carried, French', src: `Belhomme on 1690, cited in ${Ly}, p. 461, note 35.`, confidence: 'good' },
  roundsAllied: { v: 24, unit: 'rounds', label: 'Rounds carried, Allied', src: `${Ch}, p. 89: 24 rounds issued at the start of a campaign. Not specific to the Dutch in 1690.`, confidence: 'fair' },
  ranksFrench: { v: 5, unit: 'ranks', label: 'French infantry depth', src: `${Ly}, pp. 476-479: five deep from about 1680.`, confidence: 'good' },
  ranksDutch: { v: 3, unit: 'ranks', label: 'Dutch musketeers formed to fire', src: `${Ly}, p. 486, on Dutch platoon fire in three ranks. The Dutch probably marched deeper and closed up to fire.`, confidence: 'fair' },
  volleyRanks: { v: 3, unit: 'ranks', label: 'Ranks that can fire one volley together', src: `${Ch}, pp. 114 and 119: kneeling, stooping and standing. The rest stood idle.`, confidence: 'good' },
  pikeShare: { v: .2, unit: '', label: 'Pikemen in a French battalion', src: `${Ch}, p. 110: ten pikemen in a company of 50 in 1690.`, confidence: 'good' },
  fusilShare: { v: .15, unit: '', label: 'Flintlocks among French musketeers', src: `${Ly}: six flintlocks to 34 matchlocks in a 1690 company.`, confidence: 'good' },
  fusilShareDutch: { v: .3, unit: '', label: 'Flintlocks among Dutch musketeers', src: `${Ly}, p. 463: the Dutch changed over fully in 1692. The share two years earlier is our estimate.`, confidence: 'guess' },
  pikeLength: { v: 4.4, unit: 'm', label: 'Length of a French pike', src: `${Ly}, p. 457: 14 feet 6 inches in the pattern of 1666.`, confidence: 'good' },
  plug: { v: true, unit: '', label: 'Plug bayonets', src: `${Ly}, p. 464, and ${Ch}, p. 137: they go into the barrel, so a unit with bayonets fixed cannot load or fire. Lynn, p. 465, adds that Louis ordered bayonets that allow firing in late 1689 and had to repeat the order in 1692, so a few companies may have had them by July 1690.`, confidence: 'fair' },
  fixTime: { v: 6, unit: 's', label: 'Fixing bayonets', src: `${Ch}, p. 83, says the plug bayonet took time to fix properly. He gives no figure.`, confidence: 'guess' },
  drawTime: { v: 10, unit: 's', label: 'Removing bayonets', src: `${Ch}, p. 83, says it took even longer to unfix. He gives no figure.`, confidence: 'guess' },
  battalionGap: { v: 12, unit: 'm', label: 'Gap between battalions in line', src: `Pikes and musketeers of one battalion stood as one line, pikes in the centre (${Ch}, pp. 110 to 111), so there is no gap inside it. ${Ly}, about p. 532, says the gaps between battalions shrank through the century but had not gone by 1715. The distance is ours.`, confidence: 'guess' },
  trample: { v: .06, unit: '', label: 'Men badly hurt when a horse knocks them down', src: 'No source found. Most get up again after a few seconds.', confidence: 'guess' },
  square: { v: true, unit: '', label: 'Squares against horse', src: `${Ch}, pp. 122 to 123: a complex evolution by the whole battalion, each face firing in turn, with the grenadiers often sheltered inside. The Dutch foot left the field at Fleurus in one great square of 16 battalions. The sizes and how far it steadies the men are ours.`, confidence: 'fair' },
  march: { v: .85, unit: 'm/s', label: 'Infantry line advancing', src: `${Ly}, p. 479, says battalions advanced at the "petit pas"; ${Ch}, p. 110, that few armies marched in step. The only pace figure found, 75 a minute, is Prussian and from the 1740s. This speed is ours.`, confidence: 'guess' },
  charge: { v: 3.8, unit: 'm/s', label: 'Infantry running in to a charge', src: 'No source found. A loaded man can hold this pace for a few hundred metres, but it tires him and loosens the ranks.', confidence: 'guess' },
  chargeFrom: { v: 60, unit: 'm', label: 'Distance at which charging infantry start to run', src: `No source gives a distance. ${Ly} only has the French going on slowly to half musket range, so running from this far may be generous.`, confidence: 'guess' },
  trot: { v: 3.6, unit: 'm/s', label: 'Horse at the trot', src: `${Ly}, p. 498: French horse advanced at the trot. The speed is a modern figure for a horse's trot.`, confidence: 'fair' },
  gallop: { v: 8.5, unit: 'm/s', label: 'Horse at the gallop', src: 'Modern figure for a gallop with a loaded rider, held back a little to keep the squadron together.', confidence: 'guess' },
  gallopFrom: { v: 46, unit: 'm', label: 'Distance at which horse break into a gallop', src: `${Ly}, p. 498: no more than the last fifty yards.`, confidence: 'good' },
  courier: { v: 6.5, unit: 'm/s', label: 'A courier riding', src: 'Modern figure for a hand gallop over open ground.', confidence: 'guess' },
  ballFrench: { v: 23, unit: 'g', label: 'French musket ball', src: `${Ch}, p. 137: 20 to 22 balls to the pound.`, confidence: 'good' },
  ballAllied: { v: 28, unit: 'g', label: 'Dutch and German musket ball', src: `${Ch}: most matchlocks fired 16 balls to the pound. Applied to the Dutch and Germans by us.`, confidence: 'fair' },
  chargeShare: { v: .5, unit: '', label: "Main charge, as a share of the ball's weight", src: `${Ch}: at most half to two thirds was safe. We take the lower end.`, confidence: 'fair' },
  clearMatch: { v: 14, unit: 's', label: 'Clearing a matchlock misfire', src: 'Blow on the match, prick the touch-hole, prime again. The charge stays in the barrel. The movements borrow from Giffart; the time is ours.', confidence: 'guess' },
  clearFlint: { v: 9, unit: 's', label: 'Clearing a flintlock misfire', src: 'Prick the touch-hole, prime and cock again. The time is ours.', confidence: 'guess' },
  drawCharge: { v: 150, unit: 's', label: 'Drawing a charge that will not fire', src: 'After three failures the man falls out of the firing to draw the ball and load afresh. The time is ours.', confidence: 'guess' },
  priming_g: { v: 1, unit: 'g', label: 'Priming powder burnt in the pan', src: 'No source found for the weight. It makes the small puff at the lock, separate from the muzzle.', confidence: 'guess' },
  lockDelay: { v: .16, unit: 's', label: 'From flash in the pan to the shot', src: 'No period figure found. A US National Park Service film of a flintlock being fired shows about 0.2 s. Varies from man to man, longer for a matchlock.', confidence: 'fair' },
  jet: { v: 3.9, unit: 'm', label: 'How far the muzzle smoke has shot forward after one second', src: 'Worked out: 11.5 g of powder leaving at some 600 m/s gives the smoke a push that it shares with all the air it drags in, so its reach grows with the fourth root of time: about 1.6 m in the first thirtieth of a second and 2.2 m in the first tenth. The shape was checked against the same film and high-speed film of a 17th-century matchlock.', confidence: 'fair' },
  panFlash: { v: .4, unit: '', label: 'Misfires where the pan flashes but the charge does not', src: 'No source gives the split. The rest never light at all and make no smoke.', confidence: 'guess' },
  solids: { v: .56, unit: '', label: 'Share of black powder that turns to smoke and soot', src: 'Published analysis of combustion products: 55.9% solid, 43% gas (Wikipedia, Gunpowder).', confidence: 'fair' },
  airborne: { v: .75, unit: '', label: 'Share of that which leaves the barrel', src: 'No source found.', confidence: 'guess' },
  extinction: { v: 3.5, unit: 'm² per g', label: 'How much light a gram of smoke blocks', src: 'Typical value for fine salt smokes in visible light. Not measured for musket smoke.', confidence: 'guess' },
  thinning: { v: 45, unit: 's', label: 'Time for smoke near the ground to thin to a third', src: 'Rough daytime mixing in a light breeze. The weather on the day is not in our sources.', confidence: 'guess' },
};
export const F = Object.fromEntries(Object.entries(FACTS).map(([k, f]) => [k, f.v]));
// Smoke is worked out from the powder burnt, never set by hand: grams burnt x share that turns to smoke x share that gets out
// of the barrel x light blocked per gram = square metres of light blocked. The troops' sight and the drawn puffs use the same figure.
// A new weapon or calibre only needs its ball, charge and priming here.
const gun = (name, ball, flint, charge = ball * F.chargeShare, priming = F.priming_g) => ({ name, ball, flint, charge, priming, muzzle: charge * F.solids * F.airborne * F.extinction, pan: priming * F.solids * F.extinction, jet: F.jet * (charge / 11.5) ** .25 });
export const GUNS = {
  french: [gun('matchlock musket', F.ballFrench, 0), gun('fusil', F.ballFrench, 1)],
  allied: [gun('matchlock musket', F.ballAllied, 0), gun('flintlock musket', F.ballAllied, 1)],
};

export const TYPES = {
  musket: { fileW: 1.12, rankD: 1.5, walk: F.march, quick: 1.45, run: F.charge, label: 'Musketeers' },
  pike:   { fileW: .95, rankD: 1.3, walk: F.march, quick: 1.4, run: 3.2, label: 'Pikemen' },
  horse:  { fileW: 1.25, rankD: 3.6, walk: 1.7, quick: F.trot, run: F.gallop, label: 'Horse' },
};
// drill: how the unit keeps up a continuous fire. The French by ranks from the rear, the Dutch by platoons.
export const SCENARIO = {
  name: 'Fleurus, 1 July 1690', gap: 250,
  sides: [
    { name: 'French', guns: GUNS.french, rounds: F.roundsFrench, reload: [F.reloadMatch, F.reloadFlintFrench], ball: F.frenchBall, drill: 'ranks', units: [
      { name: 'Navarre, right wing', short: 'Right wing', type: 'musket', men: 250, ranks: 5, fusils: F.fusilShare, steady: 69, look: 'navarre', at: -42.8 },
      { name: 'Navarre, pikes', short: 'Pikes', type: 'pike', men: 150, ranks: 5, steady: 74, look: 'navarre', at: 0, colours: 'navarre' },
      { name: 'Navarre, left wing', short: 'Left wing', type: 'musket', men: 250, ranks: 5, fusils: F.fusilShare, steady: 69, look: 'navarre', at: 42.8 },
      { name: 'Navarre, grenadiers', short: 'Grenadiers', type: 'musket', men: 50, ranks: 5, fusils: 1, steady: 80, look: 'navarreG', at: -82 },
      { name: 'Royal-Étranger, 1st squadron', short: '1st squadron', type: 'horse', men: 140, ranks: 3, steady: 82, look: 'etranger', at: -160 },
      { name: 'Royal-Étranger, 2nd squadron', short: '2nd squadron', type: 'horse', men: 140, ranks: 3, steady: 82, look: 'etranger', at: 130 } ] },
    { name: 'Allied', guns: GUNS.allied, rounds: F.roundsAllied, reload: [F.reloadMatch, F.reloadFlintAllied], ball: 1, drill: 'platoon', units: [
      { name: 'Dutch foot, right wing', short: 'Right wing', type: 'musket', men: 200, ranks: 3, fusils: F.fusilShareDutch, steady: 80, look: 'dutch', at: -49.5 },
      { name: 'Dutch foot, pikes', short: 'Pikes', type: 'pike', men: 120, ranks: 5, steady: 82, look: 'dutch', at: 0, colours: 'dutch' },
      { name: 'Dutch foot, left wing', short: 'Left wing', type: 'musket', men: 200, ranks: 3, fusils: F.fusilShareDutch, steady: 80, look: 'dutch', at: 49.5 },
      { name: 'German foot, no pikes', short: 'German foot', type: 'musket', men: 220, ranks: 4, fusils: 1, steady: 78, look: 'german', at: 130, colours: 'german' },
      { name: 'Dutch horse, 1st squadron', short: '1st squadron', type: 'horse', men: 130, ranks: 3, steady: 66, look: 'dhorse', at: -150 },
      { name: 'Dutch horse, 2nd squadron', short: '2nd squadron', type: 'horse', men: 130, ranks: 3, steady: 66, look: 'dhorse', at: 215 } ] },
  ],
};
export const RANGES = [30, 60, 100];

// Words of command. Units call these at the moment they act on them. 'src' says whether the words are period or rebuilt by us.
// audio: put a sound file path here (mp3 or wav) and it plays at the unit, with distance and delay, in place of the caption alone.
const RB = 'Rebuilt by us, in modern spelling: no Dutch drill book of the 1690s found yet';
const G97 = "L'Art Militaire François (Giffart, 1697)";
const voice = n => `voices/${n}.mp3`;
const w = (say, means, src, audio = null) => ({ say, means, src, audio });
export const WORDS = {
  French: {
    ready: w('Mousquetaires, aprestez-vous !', 'Musketeers, make ready', `${G97}, fig. 57`, voice('fr_ready')), present: w('En joüe !', 'Present', `${G97}, fig. 59`, voice('fr_aim')), fire: w('Tirez !', 'Fire', `${G97}, fig. 60`, voice('fr_fire')),
    carry: w('Portez bien vos armes !', 'Carry your arms', `${G97}, fig. 65`), bayonet: w('Mettez la bayonnette au canon !', 'Fix bayonets', `${G97}, fig. 55`, voice('fr_bayonet')),
    pikes: w('En avant, présentez la pique !', 'To the front, level pikes', `${G97}, fig. 76`), pikesHorse: w('Présentez la pique à la Cavalerie !', 'Pikes against horse', `${G97}, fig. 79`, voice('fr_pike_cavalry')), march: w('Marche !', 'March', 'Rebuilt by us') },
  German: {
    ready: w('Musquetirer, machet euch fertig !', 'Musketeers, make ready', `${G97}, fig. 57, German caption`, voice('de_ready')), present: w('Schlaget an !', 'Present', `${G97}, fig. 59, German caption`, voice('de_aim')), fire: w('Gebet Feuer !', 'Fire', `${G97}, fig. 60, German caption`, voice('de_fire')),
    bayonet: w('Das Bajonet in den Lauff !', 'Fix bayonets', `${G97}, fig. 55, German caption`, voice('de_bayonet')), march: w('Marsch !', 'March', 'Rebuilt by us') },
  Dutch: {
    ready: w('Musketiers, maakt u gereed !', 'Musketeers, make ready', RB, voice('nl_ready')), present: w('Legt aan !', 'Present', RB, voice('nl_aim')), fire: w('Geeft vuur !', 'Fire', RB, voice('nl_fire')), bayonet: w('De bajonet in de loop !', 'Fix bayonets', RB, voice('nl_bayonet')),
    pikes: w('Velt de piek !', 'Level pikes', RB), pikesHorse: w('Velt de piek tegen de ruiterij !', 'Pikes against horse', RB, voice('nl_pike_cavalry')), march: w('Marcheert !', 'March', RB) },
};
export const tongue = u => u.side === 0 ? 'French' : u.look === 'german' ? 'German' : 'Dutch';
