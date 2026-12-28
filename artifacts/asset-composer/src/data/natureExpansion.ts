import type { Entity, EntityVisual, Project, Template } from '@/domain/types';
import { createDocumentFromEntityVisual } from '@/lib/spriteEditor';
import manifest from '../../public/asset-packs/nature-expansion-v1/manifest.json';
import brushManifest from '../../public/asset-packs/nature-brush-v2/manifest.json';
import { tokenEntity, tokenTemplate } from './chibiTokenPack';
import { forestryWindow } from './forestryAtlas';
import { natureWindClips } from './natureAnimations';

export const NATURE_EXPANSION = manifest;
export const NATURE_BRUSH = brushManifest;
export const NATURE_PATH = `${import.meta.env.BASE_URL}asset-packs/nature-expansion-v1/`;
const NATURE_BRUSH_PATH = `${import.meta.env.BASE_URL}asset-packs/nature-brush-v2/`;
export type NatureAsset = Pick<typeof manifest.assets[number], 'id' | 'name' | 'group' | 'file' | 'imageWidth' | 'imageHeight' | 'sourceRect' | 'pivot' | 'composerHeight'>;

/** Add-only: repeated imports retain authored templates, entities and PNGs. */
export function addNatureExpansion(project: Project, images: Record<string, string>) {
  addNatureAssets(project, images, NATURE_EXPANSION.assets);
}

export function addNatureBrush(project: Project, images: Record<string, string>) {
  addNatureAssets(project, images, NATURE_BRUSH.assets, true);
}

/** `section`: what the library may be searched by, for a pack that holds more than nature. */
export function addNatureAssets(project: Project, images: Record<string, string>, assets: readonly NatureAsset[], editable = false,
  section?: (asset: NatureAsset) => string) {
  // Validate everything before mutating even when used without studioCommit.
  for (const asset of assets) {
    if (!images[asset.id]) throw new Error(`Не найден рисунок: ${asset.name}`);
  }
  project.assets ??= {};
  for (const [index, asset] of assets.entries()) {
    const imageId = `${asset.id}_png`;
    project.assets[imageId] ??= { id: imageId, name: asset.file, mimeType: 'image/png',
      width: asset.imageWidth, height: asset.imageHeight, dataUri: images[asset.id] };
    if (project.templates.some(t => t.id === asset.id) || project.entities.some(e => e.id === asset.id)) continue;
    const [, , w, h] = asset.sourceRect;
    const scale = asset.composerHeight / h, width = w * scale, height = h * scale;
    const clips = natureWindClips(asset.id, asset.group, index);
    const template: Template = {
      ...tokenTemplate(), id: asset.id, name: asset.name,
      description: `THE END · ${section?.(asset) ?? 'Природа'}. ${clips.length ? 'Покой и порыв ветра; опора закреплена.' : 'Статичный объект окружения.'}`,
      skeletonFamily: 'custom_2d_v1', rigFamilyId: undefined, entityTypes: ['static_object'], slots: [],
      bones: [{ id: 'root', name: 'Опора', parentId: null, length: 0,
        restPose: { tx: 0, ty: 0, rotation: 0, scaleX: 1, scaleY: 1 } }],
      boneParts: editable ? [] : [{ id: 'nature', boneId: 'root',
        content: forestryWindow(imageId, asset.imageWidth, asset.imageHeight, asset.sourceRect, scale, width, height),
        naturalWidth: width, naturalHeight: height,
        localX: width / 2 - asset.pivot[0] * scale, localY: height / 2 - asset.pivot[1] * scale, zOffset: 0 }],
      previewWidth: Math.ceil(width), previewHeight: Math.ceil(height),
    };
    project.templates.push(template);
    project.animationClips.push(...clips);
    const entity: Entity = { ...tokenEntity(asset.name, 0, {}), id: asset.id, templateId: asset.id,
      entityType: 'static_object', species: section?.(asset) ?? asset.id, appearance: undefined, slots: [], activeAnimationClipId: clips[0]?.id ?? null };
    if (editable) addBrushDrawing(project, entity, asset, imageId, scale);
    project.entities.push(entity);
  }
}

function addBrushDrawing(project: Project, entity: Entity, asset: NatureAsset, imageId: string, scale: number) {
  const [x, y] = asset.sourceRect;
  const { imageWidth: width, imageHeight: height } = asset;
  const visual: EntityVisual = {
    id: 'nature', boneId: 'root', zIndex: 0,
    content: { kind: 'raster', assetId: imageId },
    metrics: { viewBoxX: 0, viewBoxY: 0, viewBoxWidth: width, viewBoxHeight: height,
      visualMinX: 0, visualMinY: 0, visualWidth: width, visualHeight: height },
    pivot: { x: x + asset.pivot[0], y: y + asset.pivot[1], preset: 'custom' },
    localTransform: { x: 0, y: 0, rotation: 0, scaleX: scale, scaleY: scale },
  };
  const drawing = createDocumentFromEntityVisual(entity.id, visual);
  drawing.id = `${entity.id}_art`;
  drawing.name = asset.name;
  drawing.studioArtwork = true;
  drawing.layers[0].name = 'Природа';
  project.editorMeta.spriteEditorDocuments.push(drawing);
  visual.content = { kind: 'document', documentId: drawing.id };
  visual.editorDocumentId = drawing.id;
  entity.visuals = [visual];
}

export async function loadNatureExpansion() {
  if (manifest.assets.length !== 60) throw new Error('Пакет из 60 рисунков ещё готовится. Дождитесь завершения генерации.');
  const images = await loadNatureImages(NATURE_EXPANSION.assets, NATURE_PATH);
  return (project: Project) => addNatureExpansion(project, images);
}

export async function loadNatureBrush() {
  const images = await loadNatureImages(NATURE_BRUSH.assets, NATURE_BRUSH_PATH);
  return (project: Project) => addNatureBrush(project, images);
}

export async function loadNatureImages(assets: readonly NatureAsset[], path: string) {
  const images: Record<string, string> = {};
  for (let offset = 0; offset < assets.length; offset += 4) {
    await Promise.all(assets.slice(offset, offset + 4).map(async asset => {
      const response = await fetch(path + asset.file);
      if (!response.ok) throw new Error(`Не удалось загрузить ${asset.name}`);
      const blob = await response.blob();
      images[asset.id] = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error(`Не удалось прочитать ${asset.name}`));
        reader.readAsDataURL(blob);
      });
    }));
  }
  return images;
}
