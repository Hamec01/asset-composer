import raw from '../../public/asset-packs/horse-strips-v1/manifest.json';
import type {AnimationClip,Entity,Project,Template,VisualAsset,VisualContent} from '@/domain/types';
import {tokenEntity,tokenTemplate} from './chibiTokenPack';
import {BEAST_ACTION_LABELS} from './chibiBeasts';

interface Species {id:string;name:string;pixelsPerMetre:number;actions:string[];bones:string}
interface RegFrame {saddle?:[number,number];bit?:[number,number];saddleTiltDeg?:number}
interface Motion {id:string;beast:string;action:string;frames:number;frameWidth:number;frameHeight:number;fps:number;durationMs:number;loop:boolean;pixelsPerMetre:number;registration?:RegFrame[]}

export const CHIBI_HORSES = raw as unknown as {species:Species[];animations:Motion[]};
export const HORSE_ACTION_LABELS: Record<string,string> = {
  ...BEAST_ACTION_LABELS,
  trot: 'Рысь',
  charge: 'Натиск',
  stop: 'Осаживает',
  jump: 'Прыжок',
  rear: 'На дыбы',
  attack: 'Удар копытами',
  kneel: 'Поклон на колено',
};

const PATH = `${import.meta.env.BASE_URL}asset-packs/horse-strips-v1/`;
const frameId = (beast:string,action:string,i:number) => `${beast}_${action}_${i}`;
const frame = (beast:string,action:string,i:number): VisualContent => ({kind:'raster',assetId:frameId(beast,action,i)});

export function horsePreviewAssets(beast?:string): Record<string,VisualAsset> {
  return Object.fromEntries(
    CHIBI_HORSES.animations
      .filter(a => !beast || a.beast === beast)
      .flatMap(a => Array.from({length: a.frames}, (_, i) => {
        const id = frameId(a.beast, a.action, i);
        return [id, {id, name: `${a.id} · ${i + 1}`, mimeType: 'image/png', width: a.frameWidth, height: a.frameHeight, dataUri: `${PATH}frames/${a.id}-right-${i}.png`}];
      }))
  );
}

export function horseTemplate(beast:string): Template {
  const species = CHIBI_HORSES.species.find(s => s.id === beast);
  if (!species) throw new Error('Неизвестная лошадь: ' + beast);
  const unit = 100 / species.pixelsPerMetre, base = tokenTemplate();
  return {
    ...base,
    id: 'chibi_horse_' + beast,
    name: species.name,
    description: 'Боевой конь: цельные рисованные ленты RIGHT/LEFT без швов + покадровые кости saddle и bit для посадки всадника.',
    skeletonFamily: 'custom_2d_v1',
    rigFamilyId: undefined,
    viewProfile: 'side_view',
    defaultFacing: 'east',
    views: {east: {key: 'east', viewProfile: 'side_view'}, west: {key: 'west', viewProfile: 'side_view', mirrorOf: 'east'}},
    entityTypes: ['animal'],
    slots: [],
    anchors: {},
    baseBodyLayers: [],
    bones: [
      {id: 'root', name: 'Опора копыт', parentId: null, length: 0, restPose: {tx: 0, ty: 0, rotation: 0, scaleX: 1, scaleY: 1}},
      {id: 'saddle', name: 'Седло (посадка чиби)', parentId: 'root', length: 0, restPose: {tx: 0, ty: -145 * unit, rotation: 0, scaleX: 1, scaleY: 1}},
      {id: 'bit', name: 'Удила (повод)', parentId: 'root', length: 0, restPose: {tx: 130 * unit, ty: -185 * unit, rotation: 0, scaleX: 1, scaleY: 1}},
    ],
    boneParts: [{
      id: 'horse',
      boneId: 'root',
      content: frame(beast, 'idle', 0),
      naturalWidth: 512 * unit,
      naturalHeight: 384 * unit,
      localX: 0,
      localY: -144 * unit,
      zOffset: 0,
      attachmentFrameMode: 'preserve',
      attachments: Object.fromEntries(
        CHIBI_HORSES.animations
          .filter(a => a.beast === beast)
          .flatMap(a => Array.from({length: a.frames}, (_, i) => [`${a.action}_${i}`, frame(beast, a.action, i)]))
      ),
    }],
    previewWidth: Math.ceil(512 * unit),
    previewHeight: Math.ceil(384 * unit),
    thumbnailSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 384"><image href="${PATH}frames/${beast}_idle-right-0.png" width="512" height="384"/></svg>`,
  };
}

export function horseClips(beast:string): AnimationClip[] {
  const species = CHIBI_HORSES.species.find(s => s.id === beast)!;
  const unit = 100 / species.pixelsPerMetre;
  return CHIBI_HORSES.animations
    .filter(a => a.beast === beast)
    .map(a => {
      const reg = a.registration ?? [];
      const saddleKeys = Array.from({length: a.frames}, (_, i) => {
        const s = reg[i]?.saddle ?? [256, 190];
        const tilt = reg[i]?.saddleTiltDeg ?? 0;
        return {timeMs: i * 1000 / a.fps, easing: 'linear' as const, transform: {tx: (s[0] - 256) * unit, ty: (s[1] - 336) * unit, rotation: tilt, scaleX: 1, scaleY: 1}};
      });
      const bitKeys = Array.from({length: a.frames}, (_, i) => {
        const b = reg[i]?.bit ?? [380, 150];
        return {timeMs: i * 1000 / a.fps, easing: 'linear' as const, transform: {tx: (b[0] - 256) * unit, ty: (b[1] - 336) * unit, rotation: 0, scaleX: 1, scaleY: 1}};
      });
      return {
        id: `chibi_horse_${beast}__${a.action}`,
        templateId: 'chibi_horse_' + beast,
        name: 'horse_' + a.action,
        label: HORSE_ACTION_LABELS[a.action] ?? a.action,
        skeletonFamily: 'custom_2d_v1',
        durationMs: a.durationMs,
        fps: a.fps,
        loops: a.loop,
        layers: [{
          mask: 'full_body',
          tracks: [
            {boneId: 'root', keyframes: [0, a.durationMs].map(timeMs => ({timeMs, easing: 'linear' as const, transform: {tx: 0, ty: 0, rotation: 0, scaleX: 1, scaleY: 1}}))},
            {boneId: 'saddle', keyframes: saddleKeys},
            {boneId: 'bit', keyframes: bitKeys},
          ],
        }],
        attachments: [{boneId: 'root', keyframes: Array.from({length: a.frames}, (_, i) => ({timeMs: i * 1000 / a.fps, name: `${a.action}_${i}`}))}],
        reviewMarkers: Array.from({length: a.frames}, (_, i) => ({timeMs: i * 1000 / a.fps, label: `${HORSE_ACTION_LABELS[a.action] ?? a.action} · ${i + 1}`})),
      };
    });
}

export function horseEntity(beast:string, action = 'idle', view: 'right'|'left' = 'right'): Entity {
  const species = CHIBI_HORSES.species.find(s => s.id === beast)!;
  const e = tokenEntity(`${species.name} · ${HORSE_ACTION_LABELS[action] ?? action}`, 0, {});
  return {
    ...e,
    id: `chibi_horse_${beast}__${action}__${view}`,
    templateId: 'chibi_horse_' + beast,
    entityType: 'animal',
    species: species.name,
    slots: [],
    activeAnimationClipId: `chibi_horse_${beast}__${action}`,
    appearance: {...e.appearance!, view, projection: 'authored'},
  };
}

export function addChibiHorses(project:Project, assets:Record<string,VisualAsset>, beast?:string) {
  project.assets ??= {};
  for (const [id, a] of Object.entries(assets)) project.assets[id] ??= a;
  for (const s of CHIBI_HORSES.species.filter(s => !beast || s.id === beast)) {
    const t = horseTemplate(s.id), old = project.templates.find(x => x.id === t.id);
    if (!old) project.templates.push(t);
    else {
      const before = old.boneParts?.find(p => p.id === 'horse');
      if (before) before.attachments = {...t.boneParts![0].attachments, ...before.attachments};
    }
    for (const c of horseClips(s.id)) if (!project.animationClips.some(x => x.id === c.id)) project.animationClips.push(c);
    for (const a of CHIBI_HORSES.animations.filter(a => a.beast === s.id)) {
      const e = horseEntity(s.id, a.action);
      if (!project.entities.some(x => x.id === e.id)) project.entities.push(e);
    }
  }
}

export async function loadChibiHorses() {
  const assets = horsePreviewAssets(), list = Object.values(assets);
  for (let offset = 0; offset < list.length; offset += 8) {
    await Promise.all(list.slice(offset, offset + 8).map(async a => {
      const r = await fetch(a.dataUri);
      if (!r.ok) throw new Error('Не удалось загрузить лошадь: ' + a.name);
      const blob = await r.blob();
      a.dataUri = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Не удалось прочитать кадр'));
        reader.readAsDataURL(blob);
      });
    }));
  }
  return (project:Project) => addChibiHorses(project, assets);
}
