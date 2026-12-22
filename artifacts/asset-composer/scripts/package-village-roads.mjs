import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { Resvg } from '@resvg/resvg-js';
import { VILLAGE_ROADS, villageRoadSvg } from '../src/data/villageRoads.ts';

const root = new URL('../public/asset-packs/fantasy-village-v1/', import.meta.url);
const texture = 'data:image/png;base64,' + readFileSync(new URL('cobble_material.png', root)).toString('base64');
mkdirSync(new URL('roads/', root), { recursive: true });
for (const [key] of VILLAGE_ROADS) {
  for (const iso of [false,true]) {
    const png = new Resvg(villageRoadSvg(key, texture, iso)).render().asPng();
    writeFileSync(new URL(`roads/${key}${iso ? '-iso' : ''}.png`, root), png);
  }
}
writeFileSync(new URL('roads.json', root), JSON.stringify({ schemaVersion:1, tileSize:256, portWidth:112,
  material:'cobble_material.png', tiles:VILLAGE_ROADS.map(([key,name,path])=>({key,name,path})) }, null, 2)+'\n');
console.log('Rendered 16 connected road modules in top-down and isometric projections.');
