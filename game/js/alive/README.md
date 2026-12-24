# What makes the field feel alive

The blessing before the battle, the roar with every hat in the air, and the salute of all muskets when it is won. The map decides when (`js/happenings.js`
there) and sets `u.does` = { kind: 'bless' | 'roar' | 'salvo', t, until, way, short }. `alive.js` says what each man makes of it, `clips.js` how he moves. The
battle never reads any of this.

Every hat hangs on a bone of its own (`HAND.hat` in `js/draw/pose.js`, 21 for men on foot, 19 for riders). In every other movement that bone is his head. A
pose takes the hat off with `hatOff`, `hatHand`, `hatAt` and `hatTurn`; it needs no flag and no extra object. `js/draw/bare.js` gives men hair under it.

| What one sees                                                         | Source                                                   | Confidence |
| --------------------------------------------------------------------- | -------------------------------------------------------- | ---------- |
| Every chaplain blesses his regiment before the fight                  | Donneau de Visé, _Relation_ (1690), pp. 147-148          | good       |
| Then "Vive le Roy" again and again, and nothing but hats in the air   | the same                                                 | good       |
| The same when the field is won, with one general discharge of muskets | the same, pp. 187-189; Sourches, _Mémoires_, III, p. 506 | good       |
| Men kneel on one knee, hat before the breast, piece upright           | ours: nobody says how they knelt                         | guess      |
| Riders hold up their swords                                           | ours                                                     | guess      |
| Six in ten throw the hat and catch it, the rest wave it               | ours                                                     | guess      |

## What the fight leaves behind

`loose.js`: horses whose rider was shot bolt, then stand with an empty saddle. `rear.js`: the place behind each army where the wounded lie and surgeons work; it
fills with the army's losses and is given up when the enemy comes near. `minds/hurt.js` (`HURT.led`): wounded who are led back by a comrade. All of it is only
seen; nobody here is counted in the battle.

| What one sees                                                          | Source                                              | Confidence |
| ---------------------------------------------------------------------- | --------------------------------------------------- | ---------- |
| French wounded led back by comrades, who then stay away                | Saint-Hilaire (was there), _Mémoires_, II, p. 133   | good       |
| Among the Dutch nobody helps them                                      | forbidden: Boxel (1673), articles of war, 50 and 51 | fair       |
| French wounded taken back during the fight to houses and coverts       | _Relation_ (1690), p. 209                           | good       |
| The wounded ask for surgeons                                           | the same, pp. 208-209, of the road to Nivelles      | good       |
| Four in ten of the French who limp are led; how the two hold on        | ours                                                | guess      |
| Where the surgeons' place lies, how many lie there, for the Allies too | ours                                                | guess      |
| Riderless horses: how many run, how far, and that they then stand      | ours                                                | guess      |
| Men who are shot lose their hats                                       | ours                                                | guess      |

## Who comes to the fallen

`care.js`, `care-clips.js`. An army of 1690 had surgeons and hospitals, but nobody whose task it was to fetch the wounded from the field. While the line fights,
nearly all lie where they fell; two of his company carry off one Frenchman in eight. Once no enemy in order is near and nobody fights there, people of the army
that holds the ground go among the fallen: friends, a surgeon, the chaplain, bearers, and most of all men who strip the dead. If the enemy comes back they run.
It works from the units alone, for any battle. It marks a man in `troops.bodies.list`: `tended` (somebody is with him), `taken` (carried off), `bare` (stripped).

| What one sees                                                                                                                                        | Source                                                                          | Confidence  |
| ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | ----------- |
| Of the French many went off to plunder; those who took away the wounded stayed away                                                                  | Saint-Hilaire (was there), _Mémoires_, II, p. 133                               | good        |
| Among the Allies nobody leaves his rank before it is over                                                                                            | forbidden: Boxel (1673), articles of war, 50 and 51                             | fair        |
| A soldier strips the fallen while the line waits; officers find a naked man alive, and soldiers carry him to the surgeon-major                       | La Colonie (was there), Denain 1712, English ed. pp. 364-366                    | good, later |
| The dead are stripped                                                                                                                                | the same; Sourches, _Mémoires_, III, siege of Mons 1691                         | good        |
| The victors help wounded enemies too                                                                                                                 | Sourches, the same: a Spaniard who had lain two days is brought in              | fair        |
| Surgeons, and friars with them, care for the wounded after a battle                                                                                  | the intendant Bagnols after Neerwinden 1693, in Saint-Hilaire, II, p. 297, note | good        |
| The chaplain goes to the dying on the field itself                                                                                                   | ours, from his office and from the above; nobody tells it of Fleurus            | guess       |
| All shares, distances and times; how two men carry a third; water; that they sit down in the rear                                                    | ours                                                                            | guess       |
| Left out: wounded men killed for their purses (La Colonie, Schellenberg 1704, pp. 194-195), and carts, which came for them only days later (Bagnols) |                                                                                 |             |

## Men who leave the ranks unhurt

`strays.js`. The battle counts them (`u.strays`, and `u.gone`: how many as bearers, how many to plunder); nobody falls for them. Bearers step
out of the last rank with slung muskets, take up a wounded man and mostly do not come back. Horsemen ride to a fallen man, get down, search
him and ride on.

| What is shown                                           | Source                                                                         | Confidence |
| ------------------------------------------------------- | ------------------------------------------------------------------------------ | ---------- |
| Those who carry the wounded away do not return          | Saint-Hilaire, second in command of the French guns at Fleurus, vol. II p. 133 | good       |
| Many horsemen gone to plunder                           | the same page                                                                  | good       |
| It was forbidden                                        | Boxel 1673, articles 50 and 51 (Dutch)                                         | good       |
| One pair at a time, a third come back, how they plunder |                                                                                | ours       |

## Behind the army, and on the march

`train.js`, `waggon.js`: the baggage. The map says where it stands (`B.train`). `dust.js`: behind whoever moves, thicker behind horse and at speed.

| What one sees                                                    | Source                                                                    | Confidence |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------- | ---------- |
| The Allied army has waggons: 150 to 200 were taken               | Saint-Hilaire, II, p. 134; _Relation_ (1690), pp. 192-193                 | good       |
| Where they stand, 45 and 24 of them drawn, their shape, the rows | ours                                                                      | guess      |
| Drivers and horses leave when the enemy comes near               | ours                                                                      | guess      |
| Dust                                                             | ours: 1 July and thousands of hooves. Nobody mentions it, nor the weather | guess      |
