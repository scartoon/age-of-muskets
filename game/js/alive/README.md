# What whole units do together when they are not fighting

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
