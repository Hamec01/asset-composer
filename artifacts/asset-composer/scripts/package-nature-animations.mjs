import { readFileSync, writeFileSync } from 'node:fs';
import { natureWindClips } from '../src/data/natureAnimations.ts';

const root = new URL('../public/asset-packs/nature-expansion-v1/', import.meta.url);
const specs = JSON.parse(readFileSync(new URL('specs.json', root), 'utf8'));
const clips = specs.flatMap(([key,,group], index) => natureWindClips(`nature_v1_${key}`, group, index));
writeFileSync(new URL('animations.json', root), JSON.stringify({schemaVersion:1,
  format:'composer-bone-clips', pivot:'ground-origin', clips}, null, 2)+'\n');
console.log(`Packaged ${clips.length} editable wind clips for ${clips.length/2} plants.`);
