import type { Item, Project, VisualContent } from '@/domain/types';
import equipment from '../../public/asset-packs/settlement-buildings-v1/equipment.json';
import upgrades from '../../public/asset-packs/settlement-buildings-v1/upgrades.json';
import { TOKEN_LICENSE } from './chibiTokenPack';

export const SETTLEMENT_EQUIPMENT = equipment.items;

/** Rotate around the measured grip, never around the bounding-box centre. */
export function addSettlementEquipment(p: Project) {
  for (const binding of SETTLEMENT_EQUIPMENT) {
    const source = upgrades.items.find(i => i.id === binding.assetId)!;
    const [x, y, w, h] = source.sourceRect;
    const [aw, ah] = (upgrades.atlasSizes as Record<string, number[]>)[source.atlas];
    const s = binding.length / Math.max(w, h), width = w * s, height = h * s;
    const content: VisualContent = { kind: 'composite', width, height, children: [{
      content: { kind: 'raster', assetId: `settlement_props_${source.atlas}` },
      matrix: [aw / w, 0, 0, ah / h, -x * s, -y * s], opacity: 1,
    }] };
    const angle = binding.rotation * Math.PI / 180;
    const gx = binding.grip[0] * s, gy = binding.grip[1] * s;
    const item: Item = {
      id: `settlement_item_${binding.id}`, name: `${source.name} · чиби`,
      description: 'Сменное орудие на плавающем креплении token_weapon. Надевается явно; анимация не выдаёт предмет.',
      category: 'weapon_main', compatibility: { skeletonFamilies: ['chibi_token_v1'], species: [], viewProfiles: ['side_view'] },
      allowedSlots: ['token_main'], fitProfile: 'standard', paletteChannels: [], hasOwnAnimation: false, animationClipId: null,
      anchorRules: {}, svgLayers: [], coordinateMode: 'bone_local',
      parts: [{ id: binding.id, boneId: 'token_weapon', content,
        metrics: { viewBoxX: 0, viewBoxY: 0, viewBoxWidth: width, viewBoxHeight: height, visualMinX: 0, visualMinY: 0, visualWidth: width, visualHeight: height },
        pivot: { x: 0, y: 0, preset: 'custom' },
        localTransform: { x: -gx * Math.cos(angle) + gy * Math.sin(angle), y: -gx * Math.sin(angle) - gy * Math.cos(angle), rotation: binding.rotation, scaleX: 1, scaleY: 1 },
        coordinateMode: 'bone_local', zOffset: 0 }], licenseMeta: { ...TOKEN_LICENSE }, tags: ['чиби', 'земледелие', 'инструменты'],
    };
    if (!p.items.some(i => i.id === item.id)) p.items.push(item);
  }
}
