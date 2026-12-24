# Hand to hand, seen close

The battle on the map decides how many fall and who gives way. This directory only shows it: `steel.js` chooses who fights whom, where the
two place themselves, who strikes, how the other wards it off, and who falls by it. Nothing here can win or lose a fight. `clips.js` holds
the movements, `touch.js` which place on a weapon touches which part of a man, `pistol.js` the horseman's pistol.

Losses during a fight are not shown at once. They are owed (`owes`) and paid when a blow that can be seen goes home, within `STEEL.late`
seconds at the latest. What is still owed when the fight ends is paid then, and when the unit goes out of view.

## A blow

A man makes up his mind to a blow (`plan`), steps in to the distance that this blow needs, and strikes. That distance is not a number written
down here: `touch.js` reads from the movement as it is drawn where the point, edge or butt will be when it arrives, and from the other man
where his head, chest or belly is. So a movement in `clips.js` can be changed without changing anything else; only the moment when it lands
(`LANDS`) must fit. When it arrives, `touches()` looks whether the weapon is really on him. If it is not, nobody is hurt, and the loss waits
for the next blow. A thrust or cut that goes home stays there for `STEEL.holds`, and a cut stops on him. The man struck reacts by where he was
struck (`hitHead`, `hitBody`, `hitArm`), and one who is killed falls by what struck him (`falls()`). After a ward the striker's weapon is
thrown off, and the other may answer at once.

Nobody strikes past a comrade (`covered()`). Whoever has no room for his point holds it up. Horses keep clear of pikes (`wary()`).

## Evidence

| What is shown                                                                                                                        | Source                                                                                | Confidence                                                                                                                               |
| ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Rider's guard: sword hand high, point sloping forward, leaning ahead in the stirrups                                                 | Sir William Hope, The Compleat Fencing-Master, 2nd ed. 1692, on fighting on horseback | good, a teacher's advice for single combat                                                                                               |
| Each keeps the other on his sword hand; "gaining of the crouper", the enemy's left rear, is the great advantage                      | Hope                                                                                  | good                                                                                                                                     |
| Strokes at head and wrist, a thrust beneath the sword; no feints; parry and strike at once ("Redouble upon the back of your parade") | Hope                                                                                  | good                                                                                                                                     |
| Pistol fired almost touching the enemy                                                                                               | Hope                                                                                  | good                                                                                                                                     |
| Blows at the horse's head and at the bridle; horses die of sword cuts to the head                                                    | Hope; La Colonie, Chronicles of an Old Campaigner; Chandler, pp. 48-53                | good                                                                                                                                     |
| Foot: bayonet thrusts, clubbed muskets, swords, wrestling breast to breast                                                           | La Colonie on the Schellenberg, 1704 (pp. 185 ff.); Chandler, pp. 81, 111             | good for 1704, taken over for 1690                                                                                                       |
| Nearly every foot soldier has a sword; few battalions really crossed bayonets                                                        | Chandler, pp. 81, 111; Lynn, p. 489 (3 % of wounds by bayonet, 16 % by sword)         | good                                                                                                                                     |
| Musket with bayonet levelled breast high, butt in the palm of the right hand, left elbow under it, right foot back, left knee bent   | "Charge" for the pike in An Abridgement of the English Military Discipline (c. 1690)  | good for the pike, an inference for the bayonet: the book uses the same word for the musket with the dagger in it, without describing it |
| The push is made with both hands and the weight of the body over the bent left knee; no drill for wards or for the push itself       | English militia drill of 1747; Windham 1759 ("the motion being so natural")           | fair, later                                                                                                                              |
| Those without bayonets club their muskets and fall on                                                                                | An Abridgement of the English Military Discipline: "Club your Muskets"                | good                                                                                                                                     |
| Horses will not ride on to steady points                                                                                             | as the battle already decides it: see js/field and the map's SOURCES-engage           | fair                                                                                                                                     |

## Ours

Every number in `STEEL`: distances, seconds, shares of thrusts, wards, answers, pistols and wrestling. That riders pair off one against one
and the rear rank waits for an enemy to come free. The movements of foot against horsemen, of officers with esponton and halberd, and of the
rider falling from the saddle. Wards with the bayonet, the half thrust that only threatens, how a clubbed musket is swung, how a man who is
struck recoils, and the steps between two blows. No source gives the rhythm of a real fight.

## For others

`troops.set.onBlow(kind, x, z, unit)`: 'clash' of blades, 'knock' of wood, 'thud' of a blow that goes home, each at its moment.
New movements go at the very end of the lists in js/content/clips.js. Foot and horse are counted separately from 0: never compare a
movement's number without knowing which of the two it belongs to.
