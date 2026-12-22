// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { Resvg } from '@resvg/resvg-js';
import { useStore } from '../src/store';
import { ProjectSchema } from '../src/domain/schema';
import { addTerrainPack, TERRAIN_PACK } from '../src/data/terrainPack';
import { evaluateExportScene, composeFrameSvg } from '../src/lib/exportFrames';
import { createSvgAssetRegistry } from '../src/lib/visualRenderer';

it('imports all terrain with portable atlas references, preserves edits and round trips', () => {
  useStore.getState().newProject();
  const p = structuredClone(useStore.getState().project);
  const images = Object.fromEntries(Object.entries(TERRAIN_PACK.atlases).map(([key, a]) => [key, 'data:image/png;base64,' + readFileSync('public/asset-packs/terrain-pack-v1/' + a.file).toString('base64')]));
  addTerrainPack(p, images);
  expect(TERRAIN_PACK.assets).toHaveLength(56);
  const first = p.templates.find(t => t.id === TERRAIN_PACK.assets[0].id)!;
  first.name = 'Мой луг';
  const counts = [p.templates.length, p.entities.length, p.editorMeta.spriteEditorDocuments.length];
  addTerrainPack(p, images);
  expect([p.templates.length, p.entities.length, p.editorMeta.spriteEditorDocuments.length]).toEqual(counts);
  const restored = ProjectSchema.parse(JSON.parse(JSON.stringify(p)));
  expect(restored.templates.find(t => t.id === first.id)?.name).toBe('Мой луг');
  for (const a of TERRAIN_PACK.assets) {
    const e = restored.entities.find(e => e.id === a.id)!, t = restored.templates.find(t => t.id === a.id)!;
    const scene = evaluateExportScene(e, t, [], [], [], { key: a.id, clip: null, frame: 0, timeMs: 0 }, undefined, { assets: restored.assets!, documents: restored.editorMeta.spriteEditorDocuments });
    const svg = composeFrameSvg(scene, { x: -300, y: -300, size: 600 }, 256);
    expect(svg).toContain('data:image/png;base64,');
    expect(svg).not.toContain('undefined');
  }
});

it('source windows fit the real PNG dimensions and avoid atlas cell borders', () => {
  for (const [key, a] of Object.entries(TERRAIN_PACK.atlases)) {
    const png = readFileSync('public/asset-packs/terrain-pack-v1/' + a.file);
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([a.width, a.height]);
    for (const asset of TERRAIN_PACK.assets.filter(entry => entry.atlas === key)) {
      const [x, y, w, h] = asset.sourceRect;
      expect(x).toBeGreaterThanOrEqual(0); expect(y).toBeGreaterThanOrEqual(0);
      expect(x + w).toBeLessThanOrEqual(a.width); expect(y + h).toBeLessThanOrEqual(a.height);
      expect(w).toBeGreaterThan(0); expect(h).toBeGreaterThan(0);
    }
  }
});

it.skipIf(!process.env.TERRAIN_REVIEW)('renders the real imported art beside the existing painted references', () => {
  useStore.getState().newProject();
  const p = structuredClone(useStore.getState().project);
  const images = Object.fromEntries(Object.entries(TERRAIN_PACK.atlases).map(([key, a]) => [key, 'data:image/png;base64,' + readFileSync('public/asset-packs/terrain-pack-v1/' + a.file).toString('base64')]));
  addTerrainPack(p, images);
  const registry = createSvgAssetRegistry('terrain-review');
  const chosen = [0, 1, 4, 5, 8, 10, 12, 16, 24, 28, 30, 38, 44, 45, 47, 49, 52, 54];
  const cells = chosen.map((index, i) => {
    const a = TERRAIN_PACK.assets[index], e = p.entities.find(e => e.id === a.id)!, t = p.templates.find(t => t.id === a.id)!;
    const scene = evaluateExportScene(e, t, [], [], [], { key: a.id, clip: null, frame: 0, timeMs: 0 }, undefined, { assets: p.assets!, documents: [] });
    const bounds = scene.visuals[0].worldBounds;
    const size = Math.max(bounds.maxX - bounds.minX, bounds.maxY - bounds.minY);
    return `<g transform="translate(${(i % 6) * 200} ${Math.floor(i / 6) * 225 + 50})">${composeFrameSvg(scene, { x: bounds.minX, y: bounds.minY, size }, 192, registry)}<text y="210" x="4" fill="#e7e9d1" font-size="12">${a.name}</text></g>`;
  });
  const chibi = readFileSync('public/asset-packs/chibi-tokens-v1/fantasy-heroes-preview.png').toString('base64');
  const tannery = readFileSync('public/asset-packs/settlement-buildings-v1/tannery.png').toString('base64');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="960">${registry.definitions()}<rect width="1200" height="960" fill="#27352e"/><text x="14" y="28" fill="#e7e9d1" font-size="20">THE END / CHIBI TERRAIN — editor export review</text>${cells.join('')}<text x="14" y="755" fill="#e7e9d1" font-size="16">Existing style references — not new assets</text><image href="data:image/png;base64,${chibi}" x="10" y="770" width="450" height="180"/><image href="data:image/png;base64,${tannery}" x="500" y="750" width="300" height="200"/></svg>`;
  const output = process.env.TERRAIN_REVIEW!;
  mkdirSync(output, { recursive: true });
  writeFileSync(output + '/terrain-editor-review.png', new Resvg(svg).render().asPng());
}, 60000);
