import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { addTheEndGame, THEEND_GAME, THEEND_GAME_SECTIONS } from '../src/data/theEndGame';
import { buildAssetCatalog } from '../src/lib/assetCatalog';
import { useStore } from '../src/store';

const folder = join(__dirname, '../public/asset-packs/theend-game-v1');

it('every sprite of the pack is on disk, whole and of the size it says', () => {
  expect(new Set(THEEND_GAME.assets.map(a => a.id)).size).toBe(THEEND_GAME.assets.length);
  for (const asset of THEEND_GAME.assets) {
    const file = readFileSync(join(folder, asset.file));
    expect(createHash('sha256').update(file).digest('hex'), asset.id).toBe(asset.sha256);
    expect([file.readUInt32BE(16), file.readUInt32BE(20)], asset.id).toEqual([asset.imageWidth, asset.imageHeight]);
    const [x, y, w, h] = asset.sourceRect;
    expect(x + w <= asset.imageWidth && y + h <= asset.imageHeight && asset.composerHeight > 0, asset.id).toBe(true);
  }
});
it('rooms have their door, window, walls and furniture', () => {
  const ids = THEEND_GAME.assets.map(a => a.id);
  for (const name of ['door_in', 'window_in', 'wall_in_plaster', 'wall_in_stone', 'floor_wood', 'bed', 'table', 'hearth', 'cave_entrance'])
    expect(ids).toContain(`interiors_v1_${name}`);
});
it('a sprite is found by its section, opens as a drawing, and a second import changes nothing', () => {
  useStore.getState().newProject();
  const project = structuredClone(useStore.getState().project);
  const images = Object.fromEntries(THEEND_GAME.assets.map(a => [a.id, 'data:image/png;base64,dGVzdA==']));
  addTheEndGame(project, images);
  for (const { name, count } of THEEND_GAME_SECTIONS)
    expect(buildAssetCatalog(project).filter(e => e.tags.includes(name))).toHaveLength(count);
  const door = project.entities.find(e => e.id === 'interiors_v1_door_in')!;
  expect(project.editorMeta.spriteEditorDocuments.find(d => d.id === door.visuals![0].editorDocumentId)?.layers[0]).toMatchObject({ kind: 'raster', assetId: 'interiors_v1_door_in_png' });
  door.name = 'Моя дверь';
  const before = JSON.stringify(project);
  addTheEndGame(project, images);
  expect(JSON.stringify(project)).toBe(before);
});
