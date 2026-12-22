// Copies js/field/ and every file it needs, with the models, to a folder: node tools/field.mjs <folder>
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url)),
  out = process.argv[2],
  files = new Set();
if (!out) throw Error('Which folder?');
(function follow(file) {
  if (files.has(file)) return;
  files.add(file);
  for (const [, from] of readFileSync(join(root, file), 'utf8').matchAll(/from '(\.[^']+)'/g))
    follow(normalize(join(dirname(file), from)));
})('js/field/index.js');
for (const f of [...files, 'models/men.json']) {
  mkdirSync(dirname(join(out, f)), { recursive: true });
  writeFileSync(join(out, f), readFileSync(join(root, f)));
}
cpSync(join(root, 'js/field/README.md'), join(out, 'README.md'));
console.log([...files].join('\n'));
