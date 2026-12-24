# What goes on in each man near the eye

The map's battle decides what a unit does and who falls. This folder decides how each single man takes it. The rules are the same for every
man in every battle; there are no scenes. Nothing here is ever read by the battle, so it cannot change who wins.

- `minds.js`: happenings (`happen(kind, x, z)`), and for every man his courage, fear, where he looks, how he ducks, whether he edges back.
- `way.js`: how a man finds his way round units in order, houses and trees; the running of a broken unit.
- `hurt.js`: the wounded who walk to the rear.
- `lying.js`: the wounded who cannot walk: they writhe, hold the wound, sit up, crawl away, grow quiet, and some die. `lying-clips.js`, `lying-poses.js`: their movements.
- `struck.js`: how a man or horse goes down, by what hit him, where, and from which side.
- Drawn by `Men.bear()` on top of any movement: turn of the head, stoop, turn of the body. No movement had to be made twice.

What a unit tells its men, all optional but the first three: `morale` (breaks at 24), `state`, `foe`; `alarm`, `fear` { x, z, kind }, `stung`.

## Evidence

| What one sees                                                                                            | Source                                                                                  | Confidence                                 |
| -------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------ |
| Men dip their heads and look about for cannonballs, old soldiers most of all, "they are so used to them" | Davies at Dettingen, 1743, in Chandler p. 208                                           | good, though later                         |
| A gap made by a ball is filled at once, and the line goes on                                             | La Colonie on Malplaquet, 1709 (_Chronicles of an Old Campaigner_)                      | good                                       |
| Nobody leaves his rank without need and leave, on pain of death: no comrade helps a wounded man away     | Boxel 1673, articles of war, 50                                                         | good for the Dutch, assumed for the French |
| The first to run may be killed by anyone                                                                 | the same, 51                                                                            | known, not shown                           |
| Officers and sergeants stand behind the ranks and see to them                                            | Boxel; Chandler                                                                         | good for the place; how they push is ours  |
| Men who break run each as hard as he can, "without ever looking back", to form again farther on          | La Colonie at the Schellenberg, 1704                                                    | good                                       |
| Fear and flight begin in the rear ranks                                                                  | Ardant du Picq, _Battle Studies_, about 1870, of battles in general                     | later writer                               |
| The soldier must hold back his fear and wait; control is the officers' work                              | Lynn, _Giant of the Grand Siècle_                                                       | good                                       |
| A ball goes through the ranks and the men fall side by side; the rest stand                              | La Colonie at the Schellenberg, 1704: an officer and twelve grenadiers at one discharge | good                                       |
| One struck in the head falls where he stands, in the middle of a word                                    | La Colonie at Belgrade, 1717                                                            | good                                       |
| A ball takes the quarters off a horse, and the rider is not hurt                                         | the same                                                                                | good; our rider still goes down with him   |

A cannonball gives a man little of its speed, since it goes on through him: at most about 2.6 m/s (`BLOW`), which carries him less than a
metre. Struck in the legs he falls against the ball's way, in the body along it. Musket balls and case shot carry nobody. A horse shot at the
gallop goes down head first and slides on.

Hand to hand (`pick`, `closes`, `blow`) each man turns to the enemy nearest to him, the first two ranks come within a bayonet's reach, and a man
strikes only when he can reach; the other starts back. How long and how close such fights were is not in our sources: ours.

Ours, by estimate: every number in `HAPPENS`, `MIND`, `WAY` and `HURT`; how courage is spread among men; that one in three hit in the leg can
limp; how often a horse rears; that some of the running look over their shoulders, although La Colonie's men did not.

## The wounded on the ground

Each man hit has a place (`body.where`) and, if he lives, `body.lives` and `body.hurt`. What he does follows from that place, from his own luck
and from the time gone by; his strength runs out and the pauses grow longer. `js/alive/care.js` sends people to him: it sets `tended` (he lies still)
and `taken` (he is no longer drawn; the blood stays). A man who fell while nobody looked has the same chances.

| What one sees                                                                            | Source                                          | Confidence            |
| ---------------------------------------------------------------------------------------- | ----------------------------------------------- | --------------------- |
| Head, chest or belly struck by a cannonball: dead at once. A limb struck is carried away | Longmore, _A Treatise on Gunshot Wounds_ (1861) | good, though later    |
| He who loses a limb trembles and is pale: his strength goes sooner                       | the same, on shock                              | good; how much: ours  |
| Some of the wounded are found dead on the field from loss of blood                       | the same, after Baudens                         | good; the share: ours |
| Writhing, holding the wound, crawling, sitting up; how many do, how far and how long     | ours                                            | guess                 |
