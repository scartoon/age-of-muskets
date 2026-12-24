# Credits

CC BY and CC BY-SA names must stay visible in the game as well ("Sources and controls").

## Code, models and lettering
- three.js, MIT: `game/lib/three-LICENSE.txt`
- Soldiers' heads: MakeHuman base mesh and shape targets, CC0. Clothes, kit, horses and weapons were made for this game.
- IM Fell, EB Garamond and Alegreya Sans, SIL Open Font License, loaded from Google Fonts

## Pictures
- Engravings, paper and ornaments in `game/img/`: cut from a scan of Giffart, *L'Art Militaire François* (1697). The engravings are out of copyright. The terms of the library that scanned the book have not been checked: do so before any public release. `specks.webp` is ours.

## Sounds
- Muskets: [game/sounds/CREDITS.md](game/sounds/CREDITS.md)
- Marching, horses and countryside: [game/sounds/ambient/CREDITS.md](game/sounds/ambient/CREDITS.md)
- Hand-to-hand fighting and cries: [game/sounds/melee/CREDITS.md](game/sounds/melee/CREDITS.md)
- Loading and handling muskets: [game/sounds/drill/CREDITS.md](game/sounds/drill/CREDITS.md)
- The shock of a charge: [game/sounds/impact/CREDITS.md](game/sounds/impact/CREDITS.md)

## Voices
Computer-made with Piper, then reshaped by `sources/voices/shout.py`.
- French: voice trained on the UPMC Pierre recordings, CC BY-SA 4.0
- Dutch and German: voices from public domain (CC0) recordings
- Officers' answers: Chatterbox voice model (MIT), with French voices from the Oréau database, CC BY 4.0

## Music
- Marin Marais, Prélude, Allemande and Sarabande from *Pièces à une viole, Premier livre* (1686): New Comma Baroque (Matthew C. Cataldi, Baroque violin; Phillip W. Serna, viola da gamba; Emily J. Morlan, historical keyboards), 2012. CC BY-SA 3.0. https://commons.wikimedia.org/wiki/File:Marin_Marais_-_Pi%C3%A8ces_a_Une_Viole_du_Premier_Livre_(1686).ogg
- Marin Marais, Chaconne no. 82 (1689): New Comma Baroque (Cataldi; Leighann Daihl, Baroque flute; Serna; Morlan) with Melanie Bookout, viola da gamba, and Russell Bookout, viola da gamba and lute, 2012. CC BY-SA 3.0. https://commons.wikimedia.org/wiki/File:Marin_Marais_(1656-1728)_-_Chaconne,_No._82_from_Premier_livre_de_pi%C3%A8ces_%C3%A0_une_et_%C3%A0_deux_violes_(1689).ogg
- Marin Marais, Tombeau de Mr. Meliton (1689): Viols of Fort Wayne (Melanie Bookout, Anne Martin, viola da gamba; Russell Bookout, viola da gamba and lute) with Phillip W. Serna, 2012. CC BY-SA 3.0. https://commons.wikimedia.org/wiki/File:Marin_Marais_(1656-1728)_-_Tombeau_de_Mr._Meliton,_No._83_from_Premier_livre_de_pi%C3%A8ces_%C3%A0_une_et_%C3%A0_deux_violes_(1689).ogg
- Louis Couperin, Chaconne in D: Richard Siegel, 2019. CC BY-SA 4.0. https://commons.wikimedia.org/wiki/File:Louis_Couperin_Chaconne_en_r%C3%A9.ogg
- Changes made to all of the above: trimmed, faded, volume set, converted to MP3. The MP3s stay under the same CC BY-SA licence as their originals.
- Drum marches: built by us from strokes by The US Army Old Guard Fife and Drum Corps, *Celebrating 50 Years* (public domain). La Marche françoise and Marche des Mousquetaires follow Ryoichi Kazumi's editions (IMSLP, CC BY 4.0, changed: played as drum sound). Marche hollandaise read from Source gallica.bnf.fr / Bibliothèque nationale de France.
- The two source recordings in `sources/music/` (06.mp3, 16.mp3) are tracks 6 and 16 of *Celebrating 50 Years*, public domain: https://archive.org/details/Celebrating_50_Years-9015

### During the fighting
All Magnatune recordings are CC BY-NC-SA 1.0 (https://creativecommons.org/licenses/by-nc-sa/1.0/): non-commercial use only. Changes: spoken announcement after the music cut off, levelled, converted. The MP3s stay under the same licence.
- Georg Muffat, "Grave, forte e allegro, grave" from Sonata II, *Armonico tributo* (1682): The Bach Players, from *Italy versus France*. Magnatune. https://magnatune.com/artists/albums/bachplay-itvfrance/
- Antonio Vivaldi, *Summer*, Presto (published 1725): American Baroque, from *The Four Seasons by Vivaldi*. Magnatune. https://magnatune.com/artists/albums/abaroque-seasons/
- Jean-Philippe Rameau, "Pour le génie de Mars" and "La Victoire" from *Les fêtes d'Hébé* (1739): American Baroque, from *Dances and Suites of Rameau and Couperin*. Magnatune. https://magnatune.com/artists/albums/abaroque-rameau/
- Antoine Forqueray, "Jupiter" (published 1747): Maryse Carlin, harpsichord, from *Rameau - Pièces de clavecin en concerts - Forqueray Suites 4 and 5*. Magnatune. https://magnatune.com/artists/albums/mcarlin-rameau/
- Jean-Philippe Rameau, Gavotte in A minor, last two variations (about 1727): John Gibbons, harpsichord, live at Jordan Hall, Boston, 12 November 2009. Marked CC0 by its uploader. https://archive.org/details/J_Gibbons_11_12_2009_

## Ground (in `sources/ground/`, not yet in the game)
- Heights: produced using Copernicus data and information funded by the European Union; Mapzen terrain tiles
- Positions of villages, roads, woods and streams read from the Ferraris map (1770s); battle lines from the 1692 plan published by De Fer (Source gallica.bnf.fr / Bibliothèque nationale de France)

## Books consulted for facts
Chandler, *The Art of Warfare in the Age of Marlborough*; Lynn, *Giant of the Grand Siècle*; Giffart, *L'Art Militaire François* (1697). Page references are in `game/js/content/facts.js`. For fighting hand to hand: Sir William Hope, *The Compleat Fencing-Master* (2nd edition, 1692; text of the Text Creation Partnership, public domain), and La Colonie, *The Chronicles of an Old Campaigner*; see `game/js/steel/README.md`.
