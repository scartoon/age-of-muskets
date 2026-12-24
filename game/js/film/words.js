// What the slip says about one man: who he is, what he carries and what his work was, what he is doing at this moment, and how he feels.
// Nobody gets a name that we do not know: of common soldiers at Fleurus no names are on record. Brigades were called after the
// brigadier who led them. Where the facts come from is in README.md in this folder.
import { C, CLIPS } from '../content/clips.js';
import { fusil } from '../draw/kit.js';
import { LOADING } from '../draw/load-poses.js';
import { floor } from '../core/maths.js';
import { isGrenadier } from '../grenadiers/grenadiers.js';
import { VOLLEY } from '../field/volleys.js';
import { PEOPLE } from '../regiment/people.js';

const FIRST = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
const LOADS = new Map(Object.entries(LOADING).map(([name, l]) => [C[name], l.steps]));
const named = (...names) => new Set(names.map(n => C[n]));
const LEVELS = named('present', 'kneelPresent', 'stoopPresent'),
  FIRES = named('fire', 'kneelFire', 'stoopFire');

// ---------- who he is and what his work was ----------
// Several sentences: each man always has the same one, and the man beside him perhaps another.
const ABOUT = {
  musket: {
    0: [
      'He carries a matchlock musket, a sword, a flask of powder and a bayonet that plugs into the barrel. One shot a minute is good work.',
      'His musket is fired by a burning cord, the match. He must keep it alight all day, at both ends, and away from his powder.',
      'He earns five sols a day, a good part of it held back for his bread and clothing. A company has fifty like him.',
      'He holds fire until he is told. As many as half the shots of a matchlock may fail, and past sixty yards he hits very little.',
    ],
    1: [
      'He carries a matchlock musket, a sword, and a belt hung with small wooden bottles, each with the powder for one shot.',
      'His battalion fires by platoons, small groups one after the other, so that some muskets are always loaded.',
      'He keeps a few lead balls in his mouth to load the faster, as his drill book teaches.',
      'His musket is fired by a burning cord, the match. He must keep it alight all day, at both ends, and away from his powder.',
    ],
  },
  fusil: [
    'One of those in his company with a fusil: a flint strikes the spark, so he needs no burning match and loads a little faster.',
    'His fusil fires with a flint instead of a burning match. In ten years or so the whole army will have them.',
  ],
  grenadier:
    'One of the picked men of the battalion, the tallest and steadiest, one company in thirteen. They stand at its right end. He has a fusil, a hatchet, and three grenades in a pouch.',
  pike: [
    'His pike is about fourteen feet long. He cannot shoot: he is there to keep cavalry away from the musketeers.',
    'About one man in five still carries the pike. Against horse he sets its heel against his foot and draws his sword as well.',
    'He wears a breastplate, one of the last on a foot soldier. Pikes are going out of use: in some fifteen years they will be gone.',
  ],
  ensign:
    'The lowest rank of officer. He carries the colour, which shows the men where their battalion is. To lose it is a disgrace, so he may not leave it while he lives.',
  cornet:
    'The lowest rank of officer in the horse. He carries its standard, a small square flag on a lance, in the front rank.',
  officer:
    'A company officer. His half-pike, the esponton, is for giving signals and keeping the ranks straight more than for fighting. The gorget at his throat and the sash show his rank.',
  sergeant: [
    'An old hand: the sergeants are in their forties, most of the men in their twenties. He keeps the ranks straight and pushes back anyone who gives way.',
    'He carries a halberd, more to push men into line and to be seen by than to fight with. Two sergeants to a company.',
  ],
  drummer:
    'His drum gives the orders that no voice can carry over the noise: march, attack, retreat. He is not there to fight, and has only a sword.',
  fifer: 'One fife to a regiment. He plays along with the drums on the march.',
  priest:
    'The chaplain. He hears confession before the battle and stays with the dying after it. His pay is the same as the surgeon’s.',
  surgeon:
    'The regiment’s surgeon or his mate. He waits behind the ranks with his instruments. A smashed arm or leg he will most likely have to cut off.',
  captain: 'An officer of horse. He leads from the front, sword in hand, and the troopers ride where he rides.',
  trumpeter:
    'His trumpet gives the squadron its orders: mount, march, charge. A trumpeter is also sent to speak with the enemy, to call on a town to surrender for example.',
  kettledrummer:
    'He plays a pair of copper drums hung across his horse. Most regiments of horse have only one like him.',
  dragoonDrummer:
    'Dragoons have drums where other horsemen have trumpets, for they began as foot soldiers on horseback.',
  horse: {
    0: [
      'He fights with the sword. His squadron stands three ranks deep.',
      'He is paid seven sols a day, two more than a man on foot.',
      'His boots are heavy leather up to the thigh, against sword cuts and the crush of horses in the ranks.',
    ],
    1: [
      'He fights with the sword. His squadron stands three ranks deep.',
      'His boots are heavy leather up to the thigh, against sword cuts and the crush of horses in the ranks.',
    ],
  },
  dragoon: [
    'A dragoon rides to the battle but can also fight on foot, with a musket. Here he fights in the saddle, like the cavalry.',
    'He is paid less than the cavalry and more than the foot, for he is something between the two.',
  ],
  dragoonAfoot: [
    'A dragoon rides to the battle but can also fight on foot, with a musket. Now he does: where he stands, a man on a horse can do nothing.',
    'His horse stands behind, tied to the others by the bridle, and a few men of the squadron hold them all.',
  ],
  holder:
    'He holds the horses of his troop while the others fight on foot. Two or three men of each troop stay behind for this.',
  major:
    'The battalion’s major. He rides because he must be everywhere: he draws up the ranks, gives out the orders and sees that they are carried out.',
  messenger:
    'An aide-de-camp, a young officer who carries orders by word of mouth. If he is hit on the way, the order is lost with him.',
  carter:
    'He leads a cart with powder and ball from the park behind the lines to the battalions. Drivers are often hired men, not soldiers.',
  waggoner:
    'He drives a baggage waggon with the officers’ things, tents and bread. After the battle the French counted 150 to 200 waggons taken from the Allies.',
  comrade:
    'He is looking for men he knows among the fallen. The army has nobody whose task this is: whoever is helped is mostly helped by a friend.',
  bearer:
    'A soldier of the wounded man’s company. An officer who was at Fleurus wrote that many who took the wounded away did not come back to the fight.',
  rests: 'A soldier who helped a wounded friend to the rear. Many of these were not seen in the fight again that day.',
  plunderer:
    'Coats, shoes and purses of the fallen went to whoever took them. Many left the ranks for it as soon as the enemy gave way.',
  astray:
    'Many who left the ranks with a wounded friend did not come back, “as always happens”, says a general who was there.',
  tended:
    'He was hit in the fighting and has been brought back here, behind the line. There are many more wounded than surgeons.',
  aide: 'An officer of the brigadier’s small staff. He rides with orders and brings back word of what he has seen.',
};

/** What each man of a gun's crew is there for, by his number in cannon/duties.js. */
const GUNNERS = [
  [
    'First gunner',
    'He keeps his thumb on the vent while the gun is loaded, so that no spark is left alive inside, then pricks the charge and primes it.',
  ],
  [
    'Second gunner',
    'He brings the powder in a leather sack, and later puts the burning match to the vent. Then he must leap clear of the recoil.',
  ],
  [
    'Gunner at the muzzle',
    'He sponges out the barrel and helps to ram, and afterwards heaves at the gun with a handspike.',
  ],
  ['Gunner with the rammer', 'Eight strokes on the powder and four on the ball: that is the rule.'],
  [
    'Gunner at the trail',
    'He levers the end of the carriage to left or right as the officer signs, then sets the wedge under the breech.',
  ],
  [
    'Gunner at the trail',
    'He keeps the match alight and well away from the powder while the gun is loaded, then takes a lever.',
  ],
  [
    'Helper with the wads',
    'He twists wads of straw. One goes in on top of the powder, one on top of the ball, or it would roll out again.',
  ],
  [
    'Helper with the balls',
    'He puts the ball in the muzzle. When the gun has jumped back, he helps to push it up again by the wheel.',
  ],
  [
    'Powder carrier',
    'For every shot he fetches a ball and a sack of powder from the stores behind. They lie well apart from the gun, for safety.',
  ],
  [
    'Officer at the gun',
    'An officer or master gunner. He looks along the barrel, has the gun turned by signs, gives the word, and watches where the ball falls.',
  ],
  ['Gunner in reserve', 'He takes the place of the next man who falls. A gun of this size has about a dozen men.'],
];

const TITLES = {
  priest: 'Chaplain',
  kettledrummer: 'Kettledrummer',
  dragoonDrummer: 'Dragoon drummer',
  dragoonAfoot: 'Dragoon, on foot',
  captain: 'Captain of horse',
  major: 'Major',
  messenger: 'Aide-de-camp with an order',
};
const cap = t => t[0].toUpperCase() + t.slice(1);
const one = (list, seed) => (Array.isArray(list) ? list[floor(((seed * 449) % 1) * list.length)] : list);
const dragoons = u => /dragon/i.test(u?.name ?? '');

/** Which side and which body of troops: 'French. Navarre, first battalion'. */
export function belongs(u, side = u.side) {
  const army = side ? 'Allied' : 'French';
  if (!u) return `${army} army`;
  const [, name, kind, n] = /^(.*?)(?:, (battalion|squadron|battery) (\d+))?$/i.exec(u.name) ?? [],
    unit = n ? `${FIRST[n] ?? n + 'th'} ${kind.toLowerCase()}` : '';
  if (u.type === 'gun') return `${army} artillery`;
  // which regiment stood where is not known of the Allies
  if (/^(battalion|squadron)$/i.test(name))
    return `${army} ${u.type === 'horse' ? 'cavalry' : 'infantry'}, regiment not known`;
  return `${army}. ${name}${unit ? ', ' + unit : ''}`;
}

/** 'musket', 'pike', 'ensign' and so on: the key into ABOUT. */
function kind(w) {
  const { is, u, s, i, p, seed } = w;
  if (is === 'gunner' || p?.kind === 'gunner') return 'gunner';
  if (is === 'people' || is === 'rider') return p.kind;
  if (is === 'carter') return 'carter';
  if (is === 'behind') return p.kind;
  if (is === 'fallen' && p.kind) return p.kind;
  if (dragoons(u)) return u.afoot ? 'dragoonAfoot' : 'dragoon';
  if (u?.type === 'horse' || p?.figure === 'horse') return 'horse';
  if (s?.pike?.[i] || p?.figure === 'pike') return 'pike';
  if (isGrenadier(w)) return 'grenadier';
  return fusil(seed, u?.side ?? w.side) ? 'fusil' : 'musket';
}

function title(w, k) {
  const { p } = w;
  if (k === 'gunner') return w.is === 'fallen' ? 'Gunner' : GUNNERS[Math.min(p.r, 10)][0];
  if (k === 'suite') return p.k ? 'Aide of the duke' : 'The Duke of Luxembourg';
  if (k === 'staff') return p.k ? 'Aide of the brigadier' : 'Brigadier';
  if (k === 'ensign') return p.flag || w.is === 'fallen' ? 'Ensign with the colour' : 'Ensign';
  if (k === 'cornet') return 'Cornet with the standard';
  if (k === 'surgeon') return (p.seed * 53) % 1 < 0.5 ? 'Surgeon' : 'Surgeon’s mate';
  if (k === 'musket' || k === 'fusil') return 'Musketeer';
  if (k === 'pike') return 'Pikeman';
  if (k === 'horse') return 'Trooper';
  if (k === 'officer') return 'Company officer';
  if (k === 'carter') return 'Carter';
  if (k === 'waggoner') return 'Waggon driver';
  if (k === 'holder') return 'Dragoon with the horses';
  if (k === 'tended') return 'Wounded man';
  if (k === 'comrade') return 'Soldier helping the wounded';
  if (k === 'bearer') return 'Soldier carrying a wounded man';
  if (k === 'rests') return 'Soldier resting in the rear';
  if (k === 'plunderer') return p.horse ? 'Trooper gone to plunder' : 'Soldier stripping the dead';
  if (k === 'astray') return p.horse ? 'Trooper who has left his squadron' : 'Soldier who has left the ranks';
  return TITLES[k] ?? cap(k);
}

function about(w, k) {
  const { p, seed } = w,
    side = w.u?.side ?? w.side;
  if (k === 'gunner') return w.is === 'fallen' ? 'He served one of the guns.' : GUNNERS[Math.min(p.r, 10)][1];
  if (k === 'suite')
    return p.k
      ? one(ABOUT.messenger, seed)
      : 'François-Henri de Montmorency, marshal of France, 62 years old. He commands the French army: here, that is you.';
  if (k === 'staff') {
    if (p.k) return ABOUT.aide;
    const name = side ? '' : p.s.b.name;
    return `He leads ${name ? 'the brigade that bears the name ' + name : 'a brigade'}, several ${p.s.b.type === 'horse' ? 'squadrons' : 'battalions'} together, and stays behind the middle of it where he can be found.`; // prettier-ignore
  }
  if (k === 'priest' && side)
    return 'The chaplain. He prays with the men before the battle and stays with the dying after it.';
  const t = ABOUT[k];
  return one(t.length ? t : t[side], seed);
}

// ---------- what he is doing ----------
/** The step of a longer movement, from LOADING. */
function step(clip, t) {
  const steps = LOADS.get(clip);
  if (!steps) return '';
  const f = t / CLIPS.foot[clip].dur;
  let now = steps[0]?.[1] ?? '';
  for (const [from, what] of steps) if (f >= from) now = what;
  return now;
}

// before and after the battle, all together: js/alive/
const CRY = ['shouts “Vive le Roy”', 'cheers'];
const MOMENTS = [
  [named('prayDown', 'pray', 'pikeDown', 'pikePray'), () => 'He kneels on one knee, his hat off, and prays'],
  [named('prayUp', 'pikeUp'), () => 'He gets to his feet again after the blessing'],
  [named('hatUp', 'pikeHatUp'), () => 'He pulls off his hat to cheer'],
  [named('hatThrow'), side => `He throws his hat in the air and ${CRY[side]}`],
  [named('hatWave', 'pikeHatWave'), side => `He waves his hat and ${CRY[side]}`],
  [named('hatOn', 'pikeHatOn'), () => 'He puts his hat back on'],
  [named('salute'), () => 'He fires his musket into the air. There is no ball in it'],
  [named('bless'), () => 'He holds up his hand and blesses the regiment'],
  [named('bare'), () => 'He has taken off his hat for the blessing'],
  [named('colWave'), side => `He waves the colour high while the regiment ${CRY[side]}`],
];
// what he feels then, one sees
const SHARED = /blessing|and prays|to cheer|and (cheers|shouts)|back on|into the air/;
const moment = (clip, side) => MOMENTS.find(([clips]) => clips.has(clip))?.[1](side);

function ranks(w, k, { minds, t }) {
  const { s, i, u } = w,
    m = s.mind,
    clip = s.clip[i],
    v = s.v[i],
    now = t - m.t0;
  if (u.state === 'broken') {
    if (!minds.runs(s, i)) return 'The others are breaking away around him. He still stands';
    const bare = s.foot && s.bears2;
    return `He runs for his life${bare ? ', and has thrown away his weapon to run faster' : ''}`;
  }
  if (u.does) {
    const does = s.foot ? moment(clip, u.side) : clip === C.hHuzza && `He holds up his sword and ${CRY[u.side]}`;
    if (does) return does;
  }
  const a = now - m.met[i];
  if (a > 0 && a < 2.2 && m.ducks[i] > 0.12)
    return s.foot
      ? m.ducks[i] > 0.5
        ? 'A cannonball has just gone past, and he ducks'
        : 'Musket balls hiss by, and he pulls in his head'
      : 'Something has frightened his horse, and he holds it in';
  if (!s.foot) {
    if (clip === C.hRear) return 'His horse rears, and he fights to stay in the saddle';
    if (u.state === 'melee')
      return v > 1 ? 'He rides at the enemy with his sword drawn' : 'He cuts and parries, hand to hand';
    if (u.state === 'charging')
      return v > 4 ? 'He charges, sword in hand' : 'He rides to the attack, still at a trot to keep the ranks together';
    return v > 4.6
      ? 'He gallops'
      : v > 2
        ? 'He trots with his squadron'
        : v > 0.3
          ? 'He rides at a walk'
          : 'He sits his horse and waits';
  }
  if (u.state === 'melee') {
    if (v > 1.5) return 'He runs at the enemy';
    if (s.rank[i] > 1) return 'He presses up behind the men who are fighting';
    if (k === 'pike') return 'He thrusts with his pike';
    return m.rival[i] >= 0
      ? `He fights one man, with ${s.bay[i] ? 'the bayonet' : 'the butt of his musket'}`
      : 'He looks for an enemy within reach';
  }
  const back = m.back[i] > 0.5;
  if (back && m.held[i] > now) return 'The sergeant is holding him in his place';
  if (back) return 'He is edging backwards out of his rank';
  if (k === 'pike') {
    if (s.low[i] > 0.5)
      return s.how[i] === C.pikeBrace
        ? 'He braces his pike against the horsemen, his sword drawn as well'
        : 'His pike is levelled at the enemy';
    if (v > 0.3) return 'He marches with his battalion';
    return u.state === 'firing'
      ? 'He stands with his pike upright while the musketeers fire'
      : 'He stands and leans on his pike';
  }
  const { guns } = s;
  if (FIRES.has(clip)) return guns.failed[i] ? 'His musket has not gone off' : 'He fires';
  if (LEVELS.has(clip))
    return guns.pull[i] > 0 && guns.pull[i] - t < VOLLEY.aim * 0.6
      ? 'He takes aim and waits for the word'
      : 'He levels his musket';
  if (clip === C.kneel) return 'He kneels so that the men behind can fire over him';
  if (v > 2.1) return 'He runs forward with his battalion';
  if (v > 0.3)
    return s.off[i] > 0.7 && u.state !== 'moving'
      ? 'He steps up to close a gap in the ranks'
      : 'He marches with his battalion';
  const loads = step(clip, s.ct[i]);
  if (loads) return 'He ' + loads;
  if (u.state === 'firing') return 'His musket is loaded, and he waits for his turn to fire';
  return s.bay[i] ? 'He stands with his bayonet fixed' : 'He stands in the ranks and waits';
}

function people(w, k, { people }) {
  const { s, p, u } = w,
    go = p.v > 0.3,
    e = p.mind,
    beats = s.foot && people.beats().get(u.b ?? u);
  if (u.state === 'broken')
    return p.flag ? 'He tries to bring the colour away safely' : 'He is carried along in the rout';
  const does = u.does && s.foot && moment(p.clip, u.side);
  if (does) return does;
  if (p.after) return 'He runs to pick up the fallen colour';
  if (p.task >= 0 && p.push)
    return k === 'sergeant'
      ? 'He shoves a man back into the ranks'
      : 'He is talking a frightened man back into his place';
  if (p.task >= 0) return 'He has seen a man give way, and goes to him';
  if (e && people.troops.t - e.met < 2 && e.ducks > 0.25) return 'A shot has just gone past, and he ducks';
  if (k === 'drummer' && beats && u.state === 'moving')
    return beats === 'attack' ? 'He beats the attack' : 'He beats the march';
  if (k === 'fifer' && beats && u.state === 'moving') return 'He plays the march';
  if (k === 'kettledrummer' && PEOPLE.kettles(u)) return 'He beats his kettledrums';
  if (u.state === 'melee')
    return p.flag ? 'He guards the colour in the middle of the fight' : 'He keeps close behind the fighting';
  if (go) return s.foot ? 'He goes forward with the battalion' : 'He rides with his squadron';
  if (k === 'surgeon') return 'He waits for the wounded';
  if (k === 'priest') return 'He watches the men from behind the ranks';
  if (k === 'sergeant' || k === 'officer')
    return p.role.back > 0 ? 'He watches the ranks from behind' : 'He stands before his men';
  if (k === 'drummer' || k === 'fifer') return 'He waits for the next order to play';
  return p.flag ? 'He holds the colour up for all to see' : 'He waits with the others';
}

const WORK = {
  tend: 'The gun has just fired and is hot. It is cleaned and left to cool while balls, powder and wads are made ready',
  aim: 'The gun is loaded. They lay it on its mark',
  wait: 'The gun is loaded. There is nobody to fire at',
  clear: 'The gun has just fired and jumped back',
  stop: 'The vent is being closed before the barrel is cleaned',
  sponge: 'The barrel is being sponged out, for a spark in it would kill them',
  powder: 'The powder is going in',
  ram: 'The powder is being rammed down',
  ball: 'The ball is going in',
  wad: 'The ball is being rammed down on its wad',
  prime: 'The touch-hole is being primed',
  up: 'They are heaving the gun back to its place',
  lay: 'The gun is being aimed',
  ready: 'The gun is loaded and aimed. They wait for the word',
  fire: 'The match goes to the vent',
};
const HOLDS = {
  ladle: 'the powder ladle', sponge: 'the sponge', rammer: 'the rammer', linstock: 'the burning match on its staff', lever: 'a handspike', spike: 'a handspike',
  sack: 'a sack of powder', empty: 'the empty powder sack', fresh: 'a fresh sack of powder', ball: 'a cannonball', shot: 'a cannonball', wad: 'a wad of straw',
}; // prettier-ignore
function gunner({ u, p }, t) {
  if (p.fled) return u.state === 'broken' ? 'He has left the gun and runs' : 'He keeps away from the gun';
  if (p.g.moving)
    return u.b?.hauled && t - u.b.hauled < 5
      ? 'He walks beside the gun while the horses pull it'
      : 'They are dragging the gun along by hand';
  const has = HOLDS[p.hand?.replace(/T?[RL]$/, '')] ?? HOLDS[p.hand];
  return WORK[p.g.stage] + (has ? `. He has ${has} in his hands` : '');
}

function rider({ p }, k) {
  const go = p.v > 4.6 ? 'gallops' : p.v > 2 ? 'trots' : p.v > 0.3 ? 'rides at a walk' : '';
  if (k === 'messenger')
    return go ? `He ${go} to a brigadier` : 'He has handed over his message and waits for an answer';
  if (k === 'major') return go ? 'He rides along behind his battalion' : 'He watches his battalion from behind';
  if (k === 'suite' && !p.k) return go ? `He ${go}, with his aides behind him` : 'He watches the battle';
  return go ? `He ${go}` : 'He waits for orders';
}

const BY = {
  ball: 'A cannonball hit him',
  case: 'Case shot hit him: a tin of musket balls fired from a cannon',
  stone: 'A stone thrown up by a cannonball hit him',
  bone: 'A cannonball struck the man beside him, and a splinter of bone or of his musket hit this one',
  steel: 'He was struck down hand to hand',
  shot: 'A musket ball hit him',
};
const DOES = {
  [C.lieStill]: 'He lies still, but he is alive',
  [C.lieFront]: 'He lies still, but he is alive',
  [C.sitUp]: 'He raises himself and looks round for help',
  [C.writheBelly]: 'He is in great pain, and holds the wound with both hands',
  [C.writheChest]: 'He is in great pain, and fights for breath',
  [C.writheLeg]: 'He is in great pain, and holds the leg with both hands',
  [C.writheArm]: 'He is in great pain, and holds the arm against him',
};
function fallen({ p }, k) {
  const how = BY[p.by] ?? (p.walked ? 'He was wounded, and could walk no farther' : 'He fell earlier in the battle'),
    { hurt, lives } = p,
    where = hurt && (hurt.off ? `. It took off his ${hurt.where}` : ` in the ${hurt.where}`);
  if (k === 'horse' || k === 'dragoon' || p.figure === 'horse')
    return `${how.replace(/\bhim\b/, 'him or his horse')}. He lies with his horse`;
  if (p.bare) return `${how}. He is dead, and has been stripped to his shirt`;
  if (lives) {
    if (p.tended) return `${how}${where ?? ''}. He is alive, and somebody has come to him`;
    const does = p.crawls ? 'He crawls away from the fighting' : DOES[p.lie?.clip] ?? 'He is alive'; // prettier-ignore
    return `${how}${where ?? ''}. ${does}. ${p.side ? 'Nobody may leave the ranks to help him, on pain of death' : 'Unless a friend carries him off, he must lie here until the fighting has moved on'}`;
  }
  return hurt ? `${how}${where}. He has died of it` : `${how}. He is dead`;
}

// ---------- how he feels ----------
function mood(w, k) {
  const { is, s, i, u } = w;
  if (is === 'hurt') return 'He is in pain.';
  if (is !== 'ranks' || u.state === 'broken') return is === 'ranks' ? 'He is terrified.' : '';
  const f = s.mind.fear[i],
    brave = s.mind.brave[i];
  if (u.state === 'melee')
    return brave > 0.62
      ? 'He is wild with anger.'
      : f > 0.5
        ? 'He is badly frightened, and fights because he must.'
        : '';
  if (f > 0.72) return 'He is close to running.';
  if (f > 0.45) return brave > 0.6 ? 'He is afraid, but he will not show it.' : 'He is badly frightened.';
  if (f > 0.2) return brave > 0.6 ? 'He is uneasy, and keeps steady.' : 'He is uneasy.';
  return s.mind.near > 0.05
    ? brave > 0.6
      ? 'He is calm; he takes things as they come.'
      : 'He is still calm.'
    : k
      ? 'He is calm.'
      : '';
}

/** Everything about him: { title, of, side, about, now }. view: the Film. */
export function tell(view, w) {
  const { troops } = view,
    { is, u } = w,
    side = u?.side ?? w.side,
    k = kind(w),
    at = { minds: troops.minds, people: troops.people, t: troops.t };
  if (is === 'ranks') w.s.bears2 = troops.bears(w.s, w.i) & 2;
  const does =
      is === 'ranks'
        ? ranks(w, k, at)
        : is === 'people'
          ? people(w, k, at)
          : is === 'gunner'
            ? gunner(w, troops.t)
            : is === 'rider'
              ? rider(w, k)
              : is === 'behind'
                ? w.p.now
                : is === 'carter'
                  ? w.p.v > 0.3
                    ? 'He walks beside his horses'
                    : 'He waits with his cart'
                  : is === 'hurt'
                    ? w.p.led
                      ? 'He was hit in the leg, and a comrade leads him to the rear'
                      : w.p.fate === 2
                        ? 'He was hit in the leg and limps to the rear by himself'
                        : 'He holds his wounded arm and makes for the rear by himself'
                    : fallen(w, k),
    feels = SHARED.test(does) ? '' : mood(w, k);
  return {
    title:
      is === 'fallen' && !w.p.lives
        ? `${title(w, k)}, fallen`
        : is === 'hurt' || is === 'fallen'
          ? `${title(w, k)}, wounded`
          : title(w, k),
    of: belongs(u, side),
    side,
    about: is === 'fallen' && !w.p.lives ? '' : about(w, k), // of the dead one does not say what they earn
    now: `${does}.${feels ? ' ' + feels : ''}`,
  };
}
