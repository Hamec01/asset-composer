import type { Project, Template } from '@/domain/types';
import { tokenEntity, tokenTemplate } from './chibiTokenPack';
import { forestryWindow } from './forestryAtlas';
import manifest from '../../public/asset-packs/settlement-buildings-v1/upgrades.json';
import { addSettlementEquipment } from './settlementEquipment';

export const SETTLEMENT_UPGRADES = manifest.items;

/** Compound IDs distinguish the lodge nursery from the forestry nursery. */
export function addSettlementUpgrades(p: Project, images: Record<string, string>) {
  for (const item of SETTLEMENT_UPGRADES) {
    if (!images[item.atlas]) throw new Error(`Нет изображения: ${item.name}`);
    const id = `settlement_${item.id}`;
    const assetId = `settlement_props_${item.atlas}`;
    const atlasSizes: Record<string, number[]> = manifest.atlasSizes;
    const [aw, ah] = atlasSizes[item.atlas] ?? manifest.atlasSize;
    p.assets ??= {};
    p.assets[assetId] ??= { id: assetId, name: item.atlas, mimeType: 'image/png', width: aw, height: ah, dataUri: images[item.atlas] };
    const scale = item.worldWidth / item.sourceRect[2];
    const width = item.worldWidth, height = item.sourceRect[3] * scale;
    const content = forestryWindow(assetId, aw, ah, item.sourceRect, scale, width, height);
    const description = item.placement === 'interior'
      ? 'Интерьерный модуль. Для размещения внутри дома требуется скрываемая крыша; автоматическое крепление ещё не подготовлено.'
      : item.placement === 'prop'
        ? 'Отдельный предмет раннего земледелия. Привязка к экипировке и рабочему действию токена ещё не подготовлена.'
        : 'Отдельное улучшение двора. Размещается независимо; взаимодействия NPC и игровую логику задаёт игра.';
    const template: Template = {
      ...tokenTemplate(), id, name: item.name, description,
      skeletonFamily: 'custom_2d_v1', rigFamilyId: undefined, entityTypes: ['static_object'], slots: [],
      bones: [{ id: 'root', name: 'Предмет', parentId: null, length: 0, restPose: { tx: 0, ty: 0, rotation: 0, scaleX: 1, scaleY: 1 } }],
      boneParts: [{ id: 'body', boneId: 'root', content, attachments: { complete: content }, attachmentFrameMode: 'preserve', naturalWidth: width, naturalHeight: height, localX: 0, localY: -height / 2, zOffset: 0 }],
      previewWidth: width, previewHeight: height,
    };
    if (!p.templates.some(t => t.id === id)) p.templates.push(template);
    const clipId = `${id}__complete`;
    if (!p.animationClips.some(c => c.id === clipId)) p.animationClips.push({
      id: clipId, templateId: id, name: 'complete', label: 'Готово', skeletonFamily: 'custom_2d_v1',
      durationMs: 1000, fps: 24, loops: true, layers: [{ mask: 'full_body', tracks: [] }],
      attachments: [{ boneId: 'root', keyframes: [{ timeMs: 0, name: 'complete' }] }],
    });
    if (!p.entities.some(e => e.id === id)) p.entities.push({
      ...tokenEntity(item.name, 0, {}), id, templateId: id, entityType: 'static_object', species: item.id,
      appearance: undefined, slots: [], activeAnimationClipId: clipId,
    });
  }
  addSettlementEquipment(p);
}

export async function loadSettlementUpgrades() {
  const atlases = [...new Set(SETTLEMENT_UPGRADES.map(i => i.atlas))];
  const pairs = await Promise.all(atlases.map(async atlas => {
    const response = await fetch(`${import.meta.env.BASE_URL}asset-packs/settlement-buildings-v1/${atlas}.png`);
    if (!response.ok) throw new Error(`Не удалось загрузить набор: ${atlas}`);
    const blob = await response.blob();
    const uri = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error(`Не удалось прочитать набор: ${atlas}`));
      reader.readAsDataURL(blob);
    });
    return [atlas, uri] as const;
  }));
  return (p: Project) => addSettlementUpgrades(p, Object.fromEntries(pairs));
}
