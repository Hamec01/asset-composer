import type { Project, Template } from '@/domain/types';
import manifest from '../../public/asset-packs/terrain-pack-v1/manifest.json';
import { tokenEntity, tokenTemplate } from './chibiTokenPack';
import { forestryWindow } from './forestryAtlas';

export const TERRAIN_PACK = manifest;
export const TERRAIN_PATH = `${import.meta.env.BASE_URL}asset-packs/terrain-pack-v1/`;
type AtlasKey = keyof typeof manifest.atlases;

/** Add-only import: authored documents and stable IDs survive repeated imports. */
export function addTerrainPack(project: Project, images: Record<string, string>) {
  for (const [key, atlas] of Object.entries(manifest.atlases)) {
    if (!images[key]) throw new Error(`Не найден атлас ландшафта: ${key}`);
    project.assets ??= {};
    const id = `terrain_v1_atlas_${key}`;
    project.assets[id] ??= { id, name: atlas.file, mimeType: 'image/png', width: atlas.width, height: atlas.height, dataUri: images[key] };
  }
  for (const asset of manifest.assets) {
    if (project.entities.some(e => e.id === asset.id) || project.templates.some(t => t.id === asset.id)) continue;
    const atlas = manifest.atlases[asset.atlas as AtlasKey];
    const [, , w, h] = asset.sourceRect;
    const scale = 256 / w, width = w * scale, height = h * scale;
    const pivot = { x: asset.pivot[0] * scale, y: asset.pivot[1] * scale, preset: 'custom' as const };
    const content = forestryWindow(`terrain_v1_atlas_${asset.atlas}`, atlas.width, atlas.height, asset.sourceRect, scale, width, height);
    const template: Template = {
      ...tokenTemplate(), id: asset.id, name: asset.name,
      description: `Чиби-ландшафт · ${asset.group}. ${asset.group === 'relief' ? 'Отдельный спрайт рельефа.' : 'Плоская поверхность для проекции на землю.'} Первая художественная партия, швы требуют приёмки.`,
      skeletonFamily: 'custom_2d_v1', rigFamilyId: undefined, entityTypes: ['static_object'], slots: [],
      bones: [{ id: 'root', name: 'Опора', parentId: null, length: 0, restPose: { tx: 0, ty: 0, rotation: 0, scaleX: 1, scaleY: 1 } }],
      boneParts: [{ id: 'terrain', boneId: 'root', content, naturalWidth: width, naturalHeight: height, localX: width / 2 - pivot.x, localY: height / 2 - pivot.y, zOffset: 0 }],
      previewWidth: Math.ceil(width), previewHeight: Math.ceil(height),
    };
    project.templates.push(template);
    project.entities.push({ ...tokenEntity(asset.name, 0, {}), id: asset.id, templateId: asset.id, entityType: 'static_object', species: asset.id, appearance: undefined, slots: [], activeAnimationClipId: null });
  }
}

export async function loadTerrainPack() {
  const pairs = await Promise.all(Object.entries(manifest.atlases).map(async ([key, atlas]) => {
    const response = await fetch(TERRAIN_PATH + atlas.file);
    if (!response.ok) throw new Error(`Не удалось загрузить ${atlas.file}`);
    const blob = await response.blob();
    const uri = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = () => reject(new Error(`Не удалось прочитать ${atlas.file}`)); reader.readAsDataURL(blob);
    });
    return [key, uri] as const;
  }));
  const images = Object.fromEntries(pairs);
  return (project: Project) => addTerrainPack(project, images);
}
