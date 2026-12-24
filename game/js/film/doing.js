// What a battalion, a squadron or a battery is doing at this moment, and why: for the slip of paper beside it, close by and on the map.
// It only reads the battle. The reasons come from what the battle itself goes by: u.state, u.does (js/happenings.js), and u.why, in which
// each commander keeps his own reason (js/wits.js). Of the enemy only what can be seen is told; what he means to do one has to guess.
// Imports nothing, so that the map can use it as well.

const NOUN = { foot: 'battalion', horse: 'squadron', gun: 'battery' };

/** u.why: [what they do, why; true if it also shows with the enemy]. #: battalion, squadron or battery. */
const REASONS = {
  // foot
  'in square against cavalry': [
    'They stand in a hollow square, with bayonets and pikes on every side',
    'Enemy horsemen are near and nobody guards their flanks. A square has no flank or back that can be ridden into',
    true,
  ],
  'going in with the bayonet': [
    'They go straight at the enemy with the bayonet',
    'A line that keeps coming often makes the other side give way before the two touch',
    true,
  ],
  'stepping up to fire': ['They step closer to the enemy', 'Beyond some eighty yards a musket hits very little'],
  'closing with the enemy': [
    'They advance on the enemy',
    'They have orders to attack, and must be close for their fire to tell',
  ],
  'wheeling to face them': [
    'The whole line is wheeling round',
    'The enemy they fire at is no longer straight in front of them',
  ],
  'turning on the enemy beside it': [
    'They turn to face the nearest enemy',
    'He has come up beside them, where they cannot fire at him',
  ],
  'friends are in its line of fire': ['They hold their fire', 'Their own side stands between them and the enemy'],
  'keeping their cavalry off': [
    'They stand facing the enemy horsemen, muskets loaded',
    'Horses will hardly ride into steady infantry, but they will into men who turn their backs',
  ],
  'others are before it: it stands ready behind them': [
    'They stand ready behind the troops in front',
    'There is no room for them at the front yet. They take over when those in front tire or fall back',
  ],
  'holding its ground, as ordered': [
    'They stand and hold their ground',
    'Those are their orders. Leaving would open a hole in the line',
  ],
  // js/judge.js
  'firing from the square': [
    'They fire from their square',
    'A square cannot follow the enemy, but it can shoot at whoever comes near',
    true,
  ],
  'turning on those who shoot into the square': [
    'One side of the square turns towards the enemy infantry',
    'It is being shot at and wants to shoot back',
    true,
  ],
  'held up on its way: it fires at those before it': [
    'They have stopped on their way and fire',
    'The enemy in front of them bars the way',
  ],
  'answering them from far off': [
    'They shoot back from far off',
    'Few balls hit at this distance, but it is better than being shot at without an answer',
  ],
  'firing from far off, slowly': [
    'They fire slowly at an enemy far off',
    'Few balls hit at this distance. It keeps the enemy careful',
  ],
  'falling back in order behind those who still stand firm': [
    'They fall back in good order, behind troops who stand firm',
    'They have suffered too much here. If they stayed, they would soon run',
  ],
  'falling back in order out of their fire': [
    'They fall back in good order, out of the enemy’s fire',
    'They have suffered too much here. If they stayed, they would soon run',
  ],
  'getting its breath behind the others': [
    'They stand behind the others and get their breath back',
    'They were close to running. Out of the fire their courage slowly returns',
  ],
  'holding its fire until they are at sixty paces': [
    'They stand with loaded muskets and do not fire',
    'They were told to wait until the enemy is close, for the first volley is the best one',
  ],
  'no room beside the others: it stands ready behind them': [
    'They stand ready behind the troops in front',
    'There is no room for them in the front line yet',
  ],
  // js/purpose.js
  'loading again, the enemy before it': [
    'They stand and load their muskets again',
    'The enemy is close in front of them. They keep firing at him until one side gives way',
  ],
  'going up to them with the bayonet': [
    'They go forward with the bayonet, to come to close quarters',
    'The enemy in front of them wavers, or they were ordered to go in without firing',
  ],
  'staying back to cover the flank of the brigade': [
    'They stand still while the others of their brigade go in',
    'Enemy cavalry is near. Somebody has to guard the open end of the line',
  ],
  'coming up to take the place of a worn-out battalion': [
    'They come up from the second line to take the place of a tired battalion',
    'They are fresh. The others have lost too many men, or too much courage, to hold much longer',
  ],
  'relieved by a fresh battalion, and going back to rest': [
    'They go back to rest behind the line',
    'A fresh battalion has taken their place',
  ],
  'turning on those who shoot at it': [
    'They turn to face those who shoot at them',
    'A line can only fire straight ahead',
  ],
  'turning to bring its fire on them': [
    'They turn towards an enemy within range',
    'A line can only fire straight ahead',
  ],
  'closing up, so as to answer their fire': [
    'They step closer to the enemy who is shooting at them',
    'From here their own fire would hit very little',
  ],
  'going up to where its fire tells': [
    'They step closer to the enemy',
    'Beyond some eighty yards a musket hits very little',
  ],
  'going up with the battalion beside it': [
    'They go forward together with the battalion beside them',
    'If one went alone, a hole would open in the line',
  ],
  'drawing back a little, out of the shots over its friends': [
    'They step back a little',
    'Shots meant for the troops in front of them were hitting them too',
  ],
  'friends are in its line of fire: it stands ready behind them': [
    'They stand ready behind the troops in front',
    'Their own side stands between them and the enemy, so they cannot fire',
  ],
  // horse
  'shaken: it stays back and gets its breath': [
    'They hang back behind the others',
    'They have been badly shaken. In this state they would not ride home, so they wait until they have their nerve back',
  ],
  'shaken, and getting its breath': [
    'They stand and get their breath back',
    'The last fight has shaken them, and the horses are blown',
  ],
  'shaken, and riding off to form again': [
    'They ride out of reach of the enemy',
    'They are shaken, and can only put their ranks in order where nobody can charge them',
  ],
  'wheeling to charge': [
    'They wheel to face an enemy',
    'He is within reach, and a squadron can only charge straight ahead',
  ],
  'another squadron has him: ready to help': [
    'They stand ready with their swords drawn',
    'Another squadron is already riding at that enemy. They will help if it is thrown back',
  ],
  'friends are before it: waiting for room to charge': [
    'They wait to charge',
    'Their own side is in the way, and would be ridden down',
  ],
  'moving out to find room to charge': [
    'They ride out to the side',
    'Their own side stands in front. They need clear ground to charge',
  ],
  'riding round to their open end': [
    'They ride round the end of the enemy line',
    'Steady infantry is too strong in front. From the side only a few muskets can fire at them',
  ],
  'riding round to shut them in': [
    'They ride round to the far side of the enemy',
    'Surrounded infantry cannot get away',
  ],
  'out of musket shot, waiting for your order': [
    'They wait just out of musket shot',
    'Nearer they would lose men for nothing. They need your order to attack',
  ],
  'out of musket shot, waiting until their foot wavers': [
    'They wait just out of musket shot',
    'Riding at steady infantry seldom succeeds. They charge when it begins to waver',
  ],
  'getting off their horses to fight on foot': [
    'They get off their horses to fight on foot',
    'Horsemen can do nothing against steady infantry, but dragoons carry muskets. A few men stay behind to hold the horses',
  ],
  'mounting again': ['They get back on their horses', 'They have done what they could on foot'],
  'the brigade goes on: back to their horses': [
    'They go back to their horses',
    'Their brigade moves on, and they ride with it',
  ],
  'enemy horse is near: back to their horses': [
    'They go back to their horses',
    'Enemy horsemen are near, and so few men on foot could be ridden down',
  ],
  'nobody left to fire at: back to their horses': [
    'They go back to their horses',
    'There is nobody left here to fire at',
  ],
  'shaken: back to their horses': [
    'They go back to their horses',
    'They have lost too many men to go on fighting here',
  ],
  'its nerve is gone: it stays behind the others until it has it again': [
    'They have dropped out and stay behind the others',
    'Their nerve is gone. They will rejoin when they are steady again',
  ],
  'riding back out of musket shot': [
    'They ride back out of musket shot',
    'Enemy infantry has come too near. Standing here they would lose men for nothing',
  ],
  'watching their cavalry': [
    'They stand and watch the enemy cavalry',
    'Whoever is caught standing still or from the side loses, so they keep facing it',
  ],
  'charging their outpost': [
    'They charge a single enemy squadron',
    'It is alone out there, and they think they can beat it',
  ],
  'out in front, watching the enemy': [
    'They keep watch out in front of the army',
    'Somebody must see in time what the enemy does',
  ],
  // js/parties.js
  'riding out to look for the enemy': [
    'They ride out alone, past the end of their own line',
    'Their general cannot see behind the woods and hollows, so he sends a squadron to look',
    true,
  ],
  'looking about for the enemy': [
    'They keep watch over the country round about',
    'If they see marching troops, a rider will gallop to their general',
    true,
  ],
  'has found the enemy, and rides back': [
    'They ride back to their own army',
    'They have found troops where nobody expected any, and a rider has gone ahead with the news',
    true,
  ],
  'riding home from looking about': [
    'They ride back to their own army',
    'They have looked about long enough, or the enemy came too near',
    true,
  ],
  'riding out to watch the enemy': [
    'They ride out in front of the army',
    'Somebody must see in time what the enemy does',
  ],
  'riding back out of cannon shot': [
    'They ride back',
    'Cannon have found their range, and out here they can do nothing about it',
  ],
  'riding back before the enemy': [
    'They ride back to their own line',
    'More of the enemy are coming than one squadron can meet',
  ],
  // guns
  'its gunners have gone back to the foot': [
    'The guns stand silent, and the gunners have run back to the infantry',
    'The enemy came too close, and gunners have nothing to fight hand to hand with. They come back when it is safe',
    true,
  ],
  'no mark within range': ['The gunners wait', 'No enemy is in range, and powder and ball have to last all day'],
  'friends are before the muzzles': ['They have stopped firing', 'Their own side stands in front of the muzzles'],
  'turning the guns': ['They turn the guns round by hand', 'The enemy is no longer in front of them'],
  // everybody
  'moved a little, out of the line of their cannon': [
    'They have moved a little to the side',
    'Cannon had found their range. Standing somewhere else costs nothing here, and saves lives',
  ],
  'in the second line, ready to go up': [
    'They wait in the second line',
    'They are kept fresh, to relieve the first line or to stop the enemy if he breaks through',
  ],
  'no enemy within reach': ['They stand and wait', 'No enemy is near enough to fight yet'],
  'putting its ranks in order': [
    'They are putting their ranks in order',
    'The last fight has mixed them up. In a crowd they can neither fire together nor hold off a charge',
  ],
  'beaten, and going back to form again': [
    'They fall back, but they still hold together',
    'They have lost this fight. Farther back they mean to form their ranks and stand again',
  ],
  'going up to the enemy': [
    'They advance to attack',
    'They keep to a slow, even step, for a line that hurries falls apart',
  ],
  'going to its place': ['They march to a new place in the line', 'That is where they are needed'],
  'on the march': [
    'They march to their place in a long column',
    'A column keeps to the road and turns easily. They spread out into a line only when they are there',
  ],
};

/** Said of men who stand where they are. */
const STILL = /^(They (stand|wait|hold|hang back|keep watch|have moved|have stopped|are putting)|The gun)/;

const ago = (q, t, s) => t >= q && t - q < s;

/** What they all do together at a great moment: u.does. */
function moment(u, t, B) {
  const { kind, short } = u.does,
    won = B?.scenes?.some(s => s.key === 'salvo'),
    cry = u.side
      ? 'They cheer and wave their hats'
      : 'They shout “Vive le Roy”, long live the King, and wave their hats';
  if (kind === 'bless')
    return u.type === 'horse'
      ? ['They sit still on their horses', 'The chaplains are blessing the regiments before the battle']
      : [
          'They kneel with their hats off while the chaplain blesses them',
          'This is done all along the French line before the fighting starts. Some of them will not live to see the evening',
        ];
  if (kind === 'salvo') return ['They all fire into the air at once', 'It is a salute: the battle is won'];
  if (short)
    return B?.colours?.some(q => q.by === u.id && ago(q.t, t, 14))
      ? ['They cheer', 'They have just taken an enemy flag, a great honour for a regiment']
      : ['They cheer', 'The enemy in front of them has just broken and run'];
  if (u.type === 'horse')
    return [
      u.side
        ? 'They cheer and hold up their swords'
        : 'They shout “Vive le Roy”, long live the King, and hold up their swords',
      won ? 'The battle is won' : 'The battle is about to begin, and they show that they are ready for it',
    ];
  return won
    ? [`${cry}. Many throw them in the air`, 'The battle is won, and they are alive']
    : [`${cry}. Many throw them in the air`, 'They have been blessed, and the battle is about to begin. It is their way of showing that they are eager to fight']; // prettier-ignore
}

/** Foot with cavalry at its side or back: u.brace (js/brace.js). */
function braced(u, t) {
  const { kind, side, whole, column, ready, tail } = u.brace,
    now = t < ready,
    end = side > 0 ? 'left' : 'right';
  if (kind === 'fold')
    return [
      now ? `They are bending back the ${end} end of their line` : `They stand in an L, with the ${end} end of the line bent back`,
      `Enemy horsemen are on that side, and from there they could roll up the whole line. ${now ? 'If they charge before it is done, it will go badly' : 'Now they would ride into muskets and pikes'}`,
    ]; // prettier-ignore
  if (kind === 'about')
    return whole
      ? ['They have turned about to face the enemy horsemen behind them', 'Nobody is in front of them, so the whole battalion can turn']
      : [
          `The rear ranks ${now ? 'are turning' : 'have turned'} about, back to back with the front ranks`,
          'Enemy horsemen are behind them. One half keeps them off while the other holds the front',
        ]; // prettier-ignore
  if (column)
    return [
      now ? 'They are closing up their column' : 'They stand closed up in column, with the outer men facing outward',
      'Enemy horsemen are near. In a deep, tight body there is no open end to ride into',
    ];
  if (kind === 'both')
    return [
      `The rear ranks ${now ? 'are turning' : 'have turned'} about, and grenadiers guard both ends`,
      'Enemy horsemen are on several sides, and there is no time or room for a square',
    ];
  if (tail)
    return [
      now ? 'Their grenadiers are going to the rear while the rest march on' : 'They march on, with their grenadiers close behind them',
      'Enemy horsemen are behind them. The grenadiers can keep a few off, but they will not stop a determined charge',
    ]; // prettier-ignore
  return [
    `Grenadiers and pikemen ${now ? 'run' : 'stand'} at both ends of the line, facing outward`,
    'Enemy horsemen are near, and the end of a line is where it is weakest. This helps, but it will not stop a determined charge',
  ];
}

function find(u, t, B) {
  const { state, type, side, does } = u,
    foot = type === 'foot',
    gun = type === 'gun',
    own = !side;
  if (state === 'broken' || state === 'gone')
    return gun
      ? ['The gunners have left their guns and run', 'The enemy was upon them']
      : [
          `They ${foot ? 'run' : 'gallop away'} for their lives, each man for himself`,
          'They have lost more men, and seen more fear around them, than they could bear. Some may gather again farther back',
        ];
  // he goes before them some time earlier, and not all are on their knees at once
  if (does?.kind === 'bless' && foot && t > does.t - 16 && t < does.t + 4)
    return [
      'The chaplain stands before them to give his blessing',
      'This is done all along the French line before the fighting starts',
    ];
  // js/mistake.js
  if (foot && ago(u.slipped?.t, t, 9))
    return [
      'They fire at shapes in the smoke, and it is their own side',
      'The smoke is so thick that nobody can see the flags. It will stop when somebody recognises them',
    ];
  if (ago(u.shotby?.t, t, 25) && state !== 'melee')
    return ['Their own side has fired on them', 'In the thick smoke they were taken for the enemy'];
  if (foot && ago(u.slipped?.t, t, 40) && state !== 'melee')
    return ['They have stopped firing', 'They had fired on their own side in the smoke'];
  if (does && t >= does.t && t < does.until + 2 && state !== 'melee') return moment(u, t, B);
  if (state === 'melee' && !foot && u.foe?.type === 'foot')
    return [
      'They cut at the infantry from the saddle',
      'They have broken into the ranks. Now they must finish it before their horses are brought down',
    ];
  if (state === 'melee')
    return foot
      ? [
          'They fight hand to hand',
          'Neither side gave way when they came together. It seldom lasts long, for one side soon breaks',
        ]
      : [
          'They fight sword in hand, horse against horse',
          'The two sides have ridden into each other. The one that keeps its ranks longer will win',
        ];
  if (state === 'charging')
    return foot
      ? REASONS['going in with the bayonet']
      : [
          'They charge, sword in hand',
          'They start slowly to stay knee to knee, and gallop only at the end, so that they hit all together',
        ];
  if (u.box && !u.box.back) return REASONS['in square against cavalry'];
  if (u.brace && !u.brace.back) return braced(u, t);
  if (foot && ago(u.frozen, t, 5))
    return [
      'They see enemy horsemen beside them, and do not turn to meet them',
      'They are too shaken to turn in good order. Officers and sergeants have trouble enough keeping them in the ranks',
    ];
  if (u.afoot && u.afoot.on !== 'foot' && REASONS[u.why]) return REASONS[u.why];
  if (u.post?.drop && !u.fall && u.post.until > t)
    return REASONS['its nerve is gone: it stays behind the others until it has it again'];
  // js/rally.js
  if (u.rests && !u.fled)
    return [
      u.fall
        ? 'They go back with the rest of their brigade'
        : 'They wait behind the lines with the rest of their brigade',
      'They were not beaten themselves, but most of the others were. They will go up again together',
    ];
  if (u.rests)
    return u.fall
      ? ['They are going back behind the lines', 'They have been beaten. Out of reach of the enemy their officers will form them again']
      : u.rested < u.need
        ? ['They are forming again behind the lines', 'The officers call the men back to their colours and put the ranks in order. It takes a quarter of an hour or more']
        : ['They are in order again', 'They have fewer men than before, and less courage, but they will go up again when the way is free']; // prettier-ignore
  if (state === 'reforming')
    return u.fall ? REASONS['beaten, and going back to form again'] : REASONS['putting its ranks in order'];
  // js/battle.js, bank(): what a brook costs
  if (u.b?.ford > t && u.b.goal && state !== 'firing')
    return gun
      ? ['They are getting the guns over the brook', 'The banks are steep, and every gun has to be let down and hauled up again']
      : [
          'They halt at the brook to put their ranks in order',
          'Climbing down one bank and up the other has mixed them up, and in disorder they would be easy to beat',
        ]; // prettier-ignore
  if (gun && u.b?.goal && u.b.order !== 'march') {
    const { hauled, goal } = u.b;
    if (t - (hauled ?? -1e9) < 5)
      return t < goal.off
        ? ['They are hitching the guns to their horses', 'They have far to go, too far to push the guns by hand']
        : ['Horses pull the guns to a new place', own ? 'They are needed there more than here' : ''];
    return ['They push the guns along by hand', 'It is not far enough to be worth fetching the horses'];
  }
  if (state === 'firing') {
    if (gun)
      return [
        'They fire at the enemy as fast as they can load and aim',
        'Every ball that goes through a line shakes the men around the gap',
      ];
    return side
      ? ['They fire by platoons, one small group after another', 'In this way some of their muskets are always loaded']
      : ['They fire by ranks, one row of men after another', 'In this way some of their muskets are always loaded'];
  }
  const reason = REASONS[u.why],
    moves = state === 'moving',
    go = foot || gun ? 'march' : 'ride';
  if (reason && (own || reason[2] || (u.why === 'on the march' && u.trail))) {
    const [what, why] = reason;
    // the reason holds for some seconds, but one sees at once whether they walk or stand
    if (u.why === 'in square against cavalry')
      // u.fix: Waldeck's last battalions, which drew up in one great square
      return u.fix && !u.box
        ? [
            `They ${moves ? 'march as' : 'form'} one side of a great square of several battalions`,
            'Enemy horsemen are near. A square has no flank or back that can be ridden into',
          ]
        : [moves ? 'They march in a hollow square' : what, why];
    if (moves && STILL.test(what))
      return u.why === 'no enemy within reach'
        ? [`They ${go} to their place in the line`, '']
        : [`They ${go} a little way, to stand where they should`, why];
    if (!moves && !STILL.test(what)) return ['They have halted for a moment', ''];
    return [foot || gun ? what : what.replace('They march', 'They ride'), why];
  }
  if (moves) return [own ? 'They are on the move' : `They ${go} towards a new place`, ''];
  return gun ? ['The gunners stand by their guns', ''] : ['They stand in their ranks and wait', ''];
}

/** { what, why }: two plain sentences, the second one empty if there is nothing to explain. t: battle time. B: the Battle. */
/** What the ground does to one who crosses it: js/tread.js */
function slow(u, B) {
  const k = B?.tread?.of.get(u)?.k ?? 1;
  if (k > 0.85 || !(u.speed > 0.4) || /broken|gone|melee|charging/.test(u.state)) return null;
  if (B.tread.at(u.x, u.z) >= 0.85) return 'Uneven or rising ground slows them';
  const on = B.nav.kinds[B.nav.kind(u.x, u.z)];
  return on === 'wood' || on === 'orchard and garden' ? 'The trees slow them' : 'High corn slows them';
}

export function doing(u, t, B) {
  const [what, why] = find(u, t, B),
    // what one sees them suffer, whatever else they do
    hard =
      u.stung > 0.012 && !/broken|gone|melee/.test(u.state) && u.type !== 'gun' && !/^They (cheer|shout)/.test(what);
  return {
    what: what + '.',
    why: [
      why,
      hard &&
        (u.fear?.kind === 'cannon'
          ? `Cannonballs are tearing gaps in the ${u.afoot ? 'ranks' : NOUN[u.type]}, and men step up to fill them`
          : 'They are losing men fast'),
      slow(u, B),
    ]
      .filter(Boolean)
      .map(q => q + '.')
      .join(' '),
  };
}
