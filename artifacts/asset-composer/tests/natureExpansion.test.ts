// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { Resvg } from '@resvg/resvg-js';
import { useStore } from '../src/store';
import { parseProjectSnapshot } from '../src/lib/projectValidation';
import { addNatureExpansion, NATURE_EXPANSION } from '../src/data/natureExpansion';
import { natureHasWind } from '../src/data/natureAnimations';
import { buildAssetCatalog } from '../src/lib/assetCatalog';
import { evaluateExportScene, composeFrameSvg } from '../src/lib/exportFrames';
import { createSvgAssetRegistry } from '../src/lib/visualRenderer';

const root = 'public/asset-packs/nature-expansion-v1/';
function importedProject() {
  useStore.getState().newProject();
  const project = structuredClone(useStore.getState().project);
  const images = Object.fromEntries(NATURE_EXPANSION.assets.map(a => [a.id,
    'data:image/png;base64,' + readFileSync(root + a.file).toString('base64')]));
  addNatureExpansion(project, images);
  return { project, images };
}

it('contains 60 distinct original PNGs with valid source windows, pivots and hashes', () => {
  const assets = NATURE_EXPANSION.assets;
  expect(assets).toHaveLength(60);
  expect(new Set(assets.map(a => a.id)).size).toBe(60);
  expect(new Set(assets.map(a => a.sha256)).size).toBe(60);
  expect(Object.fromEntries(['trees','bushes','props','mountains'].map(g => [g, assets.filter(a => a.group === g).length])))
    .toEqual({trees:18,bushes:12,props:20,mountains:10});
  for (const a of assets) {
    const png = readFileSync(root + a.file);
    expect(createHash('sha256').update(png).digest('hex')).toBe(a.sha256);
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([a.imageWidth, a.imageHeight]);
    expect(png[25]).toBe(6); // PNG RGBA color type
    const [x,y,w,h] = a.sourceRect;
    expect(x).toBeGreaterThanOrEqual(0); expect(y).toBeGreaterThanOrEqual(0);
    expect(w).toBeGreaterThan(0); expect(h).toBeGreaterThan(0);
    expect(x+w).toBeLessThanOrEqual(a.imageWidth); expect(y+h).toBeLessThanOrEqual(a.imageHeight);
    expect(a.pivot).toEqual([w/2,h]);
  }
});

it('survives save/load, preserves edits on reimport, and exports every object with embedded art', () => {
  const {project, images} = importedProject();
  const first = project.templates.find(t => t.id === NATURE_EXPANSION.assets[0].id)!;
  first.name = 'Моё дерево';
  const counts = [project.templates.length, project.entities.length, Object.keys(project.assets!).length, project.animationClips.length];
  addNatureExpansion(project, images);
  expect([project.templates.length, project.entities.length, Object.keys(project.assets!).length, project.animationClips.length]).toEqual(counts);
  const restored = parseProjectSnapshot(JSON.parse(JSON.stringify(project)));
  expect(restored.templates.find(t => t.id === first.id)?.name).toBe('Моё дерево');
  const catalog = buildAssetCatalog(restored);
  for (const a of NATURE_EXPANSION.assets) {
    expect(catalog.find(entry => entry.ref.kind === 'entity' && entry.ref.id === a.id)?.category).toBe('environment');
    const entity = restored.entities.find(e => e.id === a.id)!, template = restored.templates.find(t => t.id === a.id)!;
    expect(entity.activeAnimationClipId).toBe(natureHasWind(a.id, a.group) ? `${a.id}__idle` : null);
    const scene = evaluateExportScene(entity, template, [], [], [], {key:a.id,clip:null,frame:0,timeMs:0},
      undefined, {assets:restored.assets!,documents:[]});
    const svg = composeFrameSvg(scene, {x:-600,y:-1000,size:1200}, 256);
    expect(svg).toContain('data:image/png;base64,');
    expect(svg).not.toContain('undefined');
    expect(template.boneParts![0].localY).toBeCloseTo(-a.composerHeight/2);
  }
}, 60000);

it('rejects an incomplete import before changing the project', () => {
  useStore.getState().newProject();
  const project = structuredClone(useStore.getState().project);
  const before = JSON.stringify(project);
  expect(() => addNatureExpansion(project, {})).toThrow('Не найден рисунок');
  expect(JSON.stringify(project)).toBe(before);
});

it.skipIf(!process.env.NATURE_REVIEW)('renders all imported sprites beside existing painted art', () => {
  const {project} = importedProject();
  const registry = createSvgAssetRegistry('nature-review');
  const cells = NATURE_EXPANSION.assets.map((a, index) => {
    const entity = project.entities.find(e => e.id === a.id)!, template = project.templates.find(t => t.id === a.id)!;
    const scene = evaluateExportScene(entity, template, [], [], [], {key:a.id,clip:null,frame:0,timeMs:0},
      undefined, {assets:project.assets!,documents:[]});
    const b = scene.visuals[0].worldBounds;
    const size = Math.max(b.maxX-b.minX,b.maxY-b.minY)*1.08;
    return `<g transform="translate(${index%6*240} ${Math.floor(index/6)*250+50})">${composeFrameSvg(scene,
      {x:(b.minX+b.maxX-size)/2,y:(b.minY+b.maxY-size)/2,size}, 230, registry)}<text x="6" y="244" fill="#eee4ca" font-size="14">${index+1}. ${a.name}</text></g>`;
  });
  const reference = (file:string,x:number) => `<image href="data:image/png;base64,${readFileSync('public/asset-packs/'+file).toString('base64')}" x="${x}" y="2590" width="450" height="280"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="2900">${registry.definitions()}<rect width="1440" height="2900" fill="#29382f"/><text x="14" y="28" fill="#eee4ca" font-size="22">THE END · Природа · 60 · экспорт Composer</text>${cells.join('')}<text x="14" y="2580" fill="#eee4ca" font-size="18">Существующие эталоны стиля</text>${reference('settlement-buildings-v1/tannery.png',0)}${reference('forestry-buildings-v1/oak-lifecycle.png',480)}${reference('chibi-tokens-v1/fantasy-heroes-preview.png',960)}</svg>`;
  mkdirSync(process.env.NATURE_REVIEW!, {recursive:true});
  writeFileSync(process.env.NATURE_REVIEW!+'/asset-composer-project.json', JSON.stringify(parseProjectSnapshot({...project,name:'THE END · Природа · 60', templates:project.templates.filter(t=>t.id.startsWith('nature_v1_')), items:[], animationClips:project.animationClips.filter(c=>c.id.startsWith('nature_v1_')), stateMachines:[], activeEntityId:NATURE_EXPANSION.assets[0].id})));
  writeFileSync(process.env.NATURE_REVIEW!+'/nature-editor-review.png',new Resvg(svg).render().asPng());
},120000);
