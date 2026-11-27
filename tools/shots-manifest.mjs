// Write shots.json from the scenes the game itself declares, so the manifest
// the smoke test reads and the scenes the game stages cannot drift apart.
//
//   node tools/shots-manifest.mjs [out-file]
import { writeFileSync } from 'node:fs';
import { SCENES } from '../game/src/shots.js';

const OUT = process.argv[2] ?? 'shots.json';
const items = SCENES.map((scene) => ({
  name: scene.file,
  query: `?shot=${scene.shot}&seed=${scene.seed}&steps=${scene.steps}`,
}));
writeFileSync(OUT, `${JSON.stringify(items, null, 2)}\n`);
console.log(`wrote ${OUT}: ${items.length} shot(s)`);
for (const item of items) console.log(`  ${item.name} ${item.query}`);
