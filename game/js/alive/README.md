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

## Behind the army, and on the march

`train.js`, `waggon.js`: the baggage. The map says where it stands (`B.train`). `dust.js`: behind whoever moves, thicker behind horse and at speed.

| What one sees                                                    | Source                                                                    | Confidence |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------- | ---------- |
| The Allied army has waggons: 150 to 200 were taken               | Saint-Hilaire, II, p. 134; _Relation_ (1690), pp. 192-193                 | good       |
| Where they stand, 45 and 24 of them drawn, their shape, the rows | ours                                                                      | guess      |
| Drivers and horses leave when the enemy comes near               | ours                                                                      | guess      |
| Dust                                                             | ours: 1 July and thousands of hooves. Nobody mentions it, nor the weather | guess      |
