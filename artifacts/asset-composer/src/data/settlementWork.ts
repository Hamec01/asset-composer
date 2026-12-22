import type { AnimationClip, Project, Template } from '@/domain/types';
import manifest from '../../public/asset-packs/settlement-buildings-v1/work-animations.json';
import { tokenEntity } from './chibiTokenPack';
import { forestryWindow } from './forestryAtlas';

export const SETTLEMENT_WORK = manifest.modules;

/** Separate working compositions keep authored building templates untouched. */
export function addSettlementWork(p: Project, images: Record<string,string>) {
  for (const m of SETTLEMENT_WORK) {
    const base=p.templates.find(t=>t.id===`settlement_${m.buildingId}`);
    if(!base) throw new Error(`Сначала добавьте здание ${m.buildingId}`);
    if(!images[m.buildingId]) throw new Error(`Нет рабочего модуля ${m.name}`);
    const id=`settlement_${m.buildingId}_work`,assetId=`${id}_atlas`,w=m.worldWidth;
    p.assets ??= {};
    p.assets[assetId] ??= {id:assetId,name:m.name,mimeType:'image/png',width:1536,height:1024,dataUri:images[m.buildingId]};
    const attachments=Object.fromEntries(m.frames.map((r,i)=>[String(i),forestryWindow(assetId,1536,1024,r,w/512,w,w)]));
    const t: Template={...structuredClone(base),id,name:`${base.name} · работа`,
      description:'Отдельный рабочий модуль во дворе. Покой / работа; в игре цикл включается только для работающего здесь назначенного жителя.',
      bones:[...base.bones,{id:'mechanism',name:m.name,parentId:'root',length:0,restPose:{tx:m.offset[0],ty:m.offset[1],rotation:0,scaleX:1,scaleY:1}}],
      boneParts:[...base.boneParts!.map(part=>({...structuredClone(part),attachments:undefined})),{id:'mechanism',boneId:'mechanism',content:attachments['0'],attachments,attachmentFrameMode:'preserve',naturalWidth:w,naturalHeight:w,localX:0,localY:-w/2,zOffset:100}]};
    if(!p.templates.some(x=>x.id===id)) p.templates.push(t);
    for(const name of ['idle','working']) {
      const frames=name==='idle'?[m.idleFrame]:m.workFrames;
      const clip: AnimationClip={id:`${id}__${name}`,templateId:id,name,label:name==='idle'?'Покой':m.name,skeletonFamily:'custom_2d_v1',durationMs:m.durationMs,fps:m.fps,loops:m.loop,layers:[{mask:'full_body',tracks:[]}],
        attachments:[{boneId:'mechanism',keyframes:frames.map((frame,i)=>({timeMs:i*m.durationMs/frames.length,name:String(frame)}))}]};
      if(!p.animationClips.some(c=>c.id===clip.id)) p.animationClips.push(clip);
    }
    if(!p.entities.some(e=>e.id===id)) p.entities.push({...tokenEntity(t.name,0,{}),id,templateId:id,entityType:'static_object',species:m.buildingId,appearance:undefined,slots:[],activeAnimationClipId:`${id}__working`});
  }
}

export async function loadSettlementWorkImages() {
  return Object.fromEntries(await Promise.all(SETTLEMENT_WORK.map(async m=>{
    const response=await fetch(`${import.meta.env.BASE_URL}asset-packs/settlement-buildings-v1/${m.file}`);
    if(!response.ok) throw new Error(`Не удалось загрузить ${m.name}`);
    const blob=await response.blob();
    const uri=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(new Error(m.name));reader.readAsDataURL(blob);});
    return [m.buildingId,uri] as const;
  })));
}
