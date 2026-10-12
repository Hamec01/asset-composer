// @vitest-environment jsdom
import { it, expect } from 'vitest';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { Resvg } from '@resvg/resvg-js';
import { useStore } from '../src/store';
import { ProjectSchema } from '../src/domain/schema';
import { addSettlementUpgrades, SETTLEMENT_UPGRADES } from '../src/data/settlementUpgrades';
import manifest from '../public/asset-packs/settlement-buildings-v1/upgrades.json';
import { tokenTemplate, tokenEntity, tokenPreviewAssets, tokenItems } from '../src/data/chibiTokenPack';
import { evaluateExportScene, composeFrameSvg } from '../src/lib/exportFrames';
import { createSvgAssetRegistry } from '../src/lib/visualRenderer';

it('preserves authored props through repeat import and save; exports every independent module', () => {
  useStore.getState().newProject();
  const p = structuredClone(useStore.getState().project);
  const images = Object.fromEntries(SETTLEMENT_UPGRADES.map(i => [i.atlas, 'data:image/png;base64,AA==']));
  addSettlementUpgrades(p, images);
  const firstId = `settlement_${SETTLEMENT_UPGRADES[0].id}`;
  const authored = p.templates.find(t => t.id === firstId)!;
  authored.name = 'Мой очаг';
  authored.boneParts![0].localX = 73;
  const counts = [p.entities.length, p.templates.length, p.animationClips.length, Object.keys(p.assets!).length];
  const restored = ProjectSchema.parse(JSON.parse(JSON.stringify(p)));
  addSettlementUpgrades(restored, images);
  expect([restored.entities.length, restored.templates.length, restored.animationClips.length, Object.keys(restored.assets!).length]).toEqual(counts);
  expect(restored.templates.find(t => t.id === firstId)!.name).toBe('Мой очаг');
  expect(restored.templates.find(t => t.id === firstId)!.boneParts![0].localX).toBe(73);
  for (const item of SETTLEMENT_UPGRADES) {
    const entity = restored.entities.find(e => e.id === `settlement_${item.id}`)!;
    const template = restored.templates.find(t => t.id === entity.templateId)!;
    const clip = restored.animationClips.find(c => c.id === entity.activeAnimationClipId)!;
    const scene = evaluateExportScene(entity, template, restored.animationClips, [], [], { key: item.id, clip, frame: 0, timeMs: 0 }, undefined, { assets: restored.assets!, documents: [] });
    expect(scene.visuals).toHaveLength(1);
    expect(scene.visuals[0].worldBounds.maxY).toBeCloseTo(0);
    expect(scene.visuals[0].worldBounds.maxX - scene.visuals[0].worldBounds.minX).toBeCloseTo(item.worldWidth);
    const [x, y, w, h] = item.sourceRect;
    expect(x).toBeGreaterThanOrEqual(0); expect(y).toBeGreaterThanOrEqual(0);
    const atlasSizes: Record<string, number[]> = manifest.atlasSizes;
    const [aw, ah] = atlasSizes[item.atlas];
    expect(x + w).toBeLessThanOrEqual(aw); expect(y + h).toBeLessThanOrEqual(ah);
  }
});

it.skipIf(!process.env.SETTLEMENT_REVIEW)('renders the exported props with adult tokens', () => {
  useStore.getState().newProject();
  const p = structuredClone(useStore.getState().project);
  const png = (file: string) => 'data:image/png;base64,' + readFileSync(file).toString('base64');
  addSettlementUpgrades(p, Object.fromEntries([...new Set(SETTLEMENT_UPGRADES.map(i => i.atlas))].map(atlas => [atlas, png(`public/asset-packs/settlement-buildings-v1/${atlas}.png`)])));
  const assets = tokenPreviewAssets();
  for (const a of Object.values(assets)) a.dataUri = png('public/' + a.dataUri.replace(/^\//, ''));
  const reg = createSvgAssetRegistry('settlement-props'), cells: string[] = [];
  SETTLEMENT_UPGRADES.forEach((item, index) => {
    const e = p.entities.find(e => e.id === `settlement_${item.id}`)!;
    const t = p.templates.find(t => t.id === e.templateId)!;
    const clip = p.animationClips.find(c => c.id === e.activeAnimationClipId)!;
    const scene = evaluateExportScene(e, t, p.animationClips, [], [], { key: item.id, clip, frame: 0, timeMs: 0 }, undefined, { assets: p.assets!, documents: [] });
    const actor = evaluateExportScene(tokenEntity('Взрослый', 0, {}), tokenTemplate(), [], tokenItems(), [], { key: 'adult', clip: null, frame: 0, timeMs: 0 }, undefined, { assets, documents: [] });
    actor.visuals.forEach(v => { v.worldMatrix[4] -= item.worldWidth / 2 + 90; });
    scene.visuals.push(...actor.visuals);
    const height = t.previewHeight!, size = Math.max(item.worldWidth + 350, height + 150, 500);
    const camera = { x: -size / 2 - 65, y: -size + 50, size };
    cells.push(`<g transform="translate(${index % 4 * 400} ${Math.floor(index / 4) * 340})"><g transform="translate(45 0)">${composeFrameSvg(scene, camera, 310, reg)}</g><text x="10" y="327" fill="white" font-size="15">${item.name}</text></g>`);
  });
  const height = Math.ceil(SETTLEMENT_UPGRADES.length / 4) * 340;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="${height}">${reg.definitions()}<rect width="1600" height="${height}" fill="#30383b"/>${cells.join('')}</svg>`;
  mkdirSync(process.env.SETTLEMENT_REVIEW!, { recursive: true });
  writeFileSync(process.env.SETTLEMENT_REVIEW + '/upgrades-review.png', new Resvg(svg).render().asPng());
}, 60000);
