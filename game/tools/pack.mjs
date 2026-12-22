// Puts the many small files of a sound folder into one, sounds/<name>.pack.json, which js/sound/packs.js reads.   node tools/pack.mjs
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

for (const name of ['melee', 'drill', 'replies', 'impact']) {
  const dir = new URL(`../sounds/${name}/`, import.meta.url),
    files = readdirSync(dir).filter(f => /\.(mp3|json)$/.test(f)),
    pack = Object.fromEntries(files.map(f => [f, readFileSync(new URL(f, dir)).toString('base64')]));
  writeFileSync(new URL(`../sounds/${name}.pack.json`, import.meta.url), JSON.stringify(pack));
  console.log(name, files.length, 'files');
}
