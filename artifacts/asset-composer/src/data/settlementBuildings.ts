import type { AnimationClip, Project, Template } from '@/domain/types';
import { tokenEntity, tokenTemplate } from './chibiTokenPack';
import { forestryWindow } from './forestryAtlas';
import manifest from '../../public/asset-packs/settlement-buildings-v1/manifest.json';
import { addSettlementWork, loadSettlementWorkImages } from './settlementWork';

export const SETTLEMENT_BUILDINGS = manifest.buildings;
const labels = ['Основание','Строительство','Готово','Повреждено','Руины'];

/** Add missing objects only. A repeated import must never overwrite authored art. */
export function addSettlementBuildings(p: Project, images: Record<string,string>) {
  for (const b of SETTLEMENT_BUILDINGS) {
    if (!images[b.id]) throw new Error(`Нет изображения: ${b.name}`);
    const id = `settlement_${b.id}`, assetId = `${id}_atlas`;
    p.assets ??= {};
    p.assets[assetId] ??= { id:assetId, name:b.name, mimeType:'image/png', width:1536, height:1024, dataUri:images[b.id] };
    const width=manifest.frameSize[0]*b.scale, height=manifest.frameSize[1]*b.scale;
    const attachments=Object.fromEntries(manifest.states.map((state,i)=>[state,forestryWindow(assetId,1536,1024,b.frames[i],b.scale,width,height)]));
    const template: Template={...tokenTemplate(),id,name:b.name,description:'Пять строительных состояний. Масштаб в мировых единицах; основание — (0,0). Дверь и отдельные слои перекрытия пока не подготовлены.',skeletonFamily:'custom_2d_v1',rigFamilyId:undefined,entityTypes:['static_object'],slots:[],bones:[{id:'root',name:'Здание',parentId:null,length:0,restPose:{tx:0,ty:0,rotation:0,scaleX:1,scaleY:1}}],boneParts:[{id:'building',boneId:'root',content:attachments.complete,attachments,attachmentFrameMode:'preserve',naturalWidth:width,naturalHeight:height,localX:0,localY:-height/2,zOffset:0}],previewWidth:width,previewHeight:height};
    if(!p.templates.some(t=>t.id===id)) p.templates.push(template);
    manifest.states.forEach((state,i)=>{
      const clip: AnimationClip={id:`${id}__${state}`,templateId:id,name:state,label:labels[i],skeletonFamily:'custom_2d_v1',durationMs:1000,fps:24,loops:true,layers:[{mask:'full_body',tracks:[]}],attachments:[{boneId:'root',keyframes:[{timeMs:0,name:state}]}]};
      if(!p.animationClips.some(c=>c.id===clip.id)) p.animationClips.push(clip);
    });
    if(!p.entities.some(e=>e.id===id)) p.entities.push({...tokenEntity(b.name,0,{}),id,templateId:id,entityType:'static_object',species:b.gameMapping,appearance:undefined,slots:[],activeAnimationClipId:`${id}__complete`});
  }
}

export async function loadSettlementBuildings() {
  const pairs=await Promise.all(SETTLEMENT_BUILDINGS.map(async b=>{
    const response=await fetch(`${import.meta.env.BASE_URL}asset-packs/settlement-buildings-v1/${b.file}`);
    if(!response.ok) throw new Error(`Не удалось загрузить ${b.name}`);
    const blob=await response.blob();
    const uri=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(new Error(b.name));reader.readAsDataURL(blob);});
    return [b.id,uri] as const;
  }));
  const workImages=await loadSettlementWorkImages();
  return (p: Project)=>{addSettlementBuildings(p,Object.fromEntries(pairs));addSettlementWork(p,workImages);};
}
