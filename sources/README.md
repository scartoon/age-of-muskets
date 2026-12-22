# Sources

What makes the files in `game/`. The game runs without any of this. The Python scripts need numpy and scipy, and the sound scripts need ffmpeg.

| Folder | Makes | How |
|---|---|---|
| `models/` | `game/models/men.json` | `MAKEHUMAN=<folder> python3 make.py`. The folder holds MakeHuman's `base.obj`, and its shape targets in `t/`. Also needs scikit-image and fast_simplification |
| `sounds-muskets/` | `game/sounds/*.mp3` | `python3 build.py <downloads>`, then copy `set/heavy/`. Numbers of the recordings are in `game/sounds/CREDITS.md` |
| `sounds-country/` | `game/sounds/ambient/*.mp3` | `python3 build.py <downloads> <output>`. `ids.txt` lists the recordings considered, each with its Freesound user number. `pulse.py` checks that marching men do not fall into step |
| `sound-travel/` | nothing | `node test.mjs` tests `game/js/carry.js`, how distance, wind, crops and hills change a sound |
| `voices/` | `game/voices/*.mp3` | `shout.py` with the words in `lines.json`; needs Piper and its voices |
| `music/` | `game/music/*.mp3` | `python3 drums.py <output>` for the marches. `menu.sh` cuts the menu music from the original recordings, linked in `CREDITS.md` and not kept here |
| `ground/` | nothing yet | The real Fleurus ground, with its own viewer: see its README. It goes into the game next |

The downloads are the preview files from Freesound, saved as `<number>.mp3`.

These scripts were written in scratch folders. Paths were changed when they were brought here, and only `sound-travel/test.mjs` has been run since, so expect to adjust a path, above all in `voices/` and `ground/tools/`.
