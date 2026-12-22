import type { AnimationClip, Project, Template, VisualContent } from '@/domain/types';
import raw from '../../public/asset-packs/fantasy-village-v1/manifest.json';
import { tokenEntity, tokenTemplate } from './chibiTokenPack';
import { forestryWindow } from './forestryAtlas';

export interface VillageAsset {
  id:string; key:string; name:string; group:string; file:string;
  imageWidth:number; imageHeight:number; sourceRect:number[]; pivot:number[];
  composerHeight:number; worldWidth:number; collisionRadius:number; touchesCanvasEdge:boolean;
  catalogFile?:string; catalogWidth?:number; catalogHeight?:number; catalogRect?:number[]; catalogPivot?:number[];
}
export const VILLAGE_PACK = raw as unknown as {
  schemaVersion:number;id:string;name:string;assets:VillageAsset[];
  files:Record<string,string>;smokeFrames:number[][];
};
export const VILLAGE_PATH = `${import.meta.env.BASE_URL}asset-packs/fantasy-village-v1/`;
const rest = {tx:0,ty:0,rotation:0,scaleX:1,scaleY:1};

export function villageClips(asset:VillageAsset,index:number):AnimationClip[] {
  if(asset.group==='signs') {
    const durationMs=3400+(index%5)*200;
    return [{id:`${asset.id}__sway`,templateId:asset.id,name:'idle',label:'Вывеска · ветер',
      skeletonFamily:'custom_2d_v1',durationMs,fps:12,loops:true,
      layers:[{mask:'full_body',tracks:[{boneId:'root',keyframes:[0,2.4,-1.8,1.2,-.6,0].map((angle,i,all)=>({
        timeMs:Math.round(i*durationMs/(all.length-1)),transform:{...rest,rotation:angle===0?0:angle*(index%2?-1:1)},easing:'ease_in_out',
      }))}]}]}];
  }
  if(asset.group!=='smoke') return [];
  return [{id:`${asset.id}__smoke`,templateId:asset.id,name:'idle',label:'Дым · подъём и растворение',
    skeletonFamily:'custom_2d_v1',durationMs:3200,fps:12,loops:true,
    layers:[{mask:'full_body',tracks:[{boneId:'root',keyframes:[
      {timeMs:0,transform:{...rest,scaleX:.65,scaleY:.65},easing:'linear'},
      {timeMs:2300,transform:{...rest,tx:12,ty:-110,scaleX:1.2,scaleY:1.2},easing:'linear'},
      {timeMs:2800,transform:{...rest,tx:16,ty:-140,scaleX:1.35,scaleY:1.35},easing:'linear'},
      {timeMs:3200,transform:{...rest,scaleX:.65,scaleY:.65},easing:'linear'},
    ]}]}],attachments:[{boneId:'root',keyframes:[{timeMs:0,name:'clear'},
      ...VILLAGE_PACK.smokeFrames.map((_,i)=>({timeMs:200+i*300,name:`puff_${i}`})),{timeMs:2800,name:'clear'}]}]}];
}

export function addFantasyVillage(project:Project,images:Record<string,string>) {
  for(const a of VILLAGE_PACK.assets) if(!images[a.file]) throw new Error(`Нет рисунка: ${a.name}`);
  project.assets??={};
  for(const [index,a] of VILLAGE_PACK.assets.entries()) {
    const imageId=`${a.id}_png`;
    project.assets[imageId]??={id:imageId,name:a.file,mimeType:'image/png',width:a.imageWidth,height:a.imageHeight,dataUri:images[a.file]};
    if(project.entities.some(e=>e.id===a.id)||project.templates.some(t=>t.id===a.id))continue;
    const scale=a.composerHeight/a.sourceRect[3],width=a.sourceRect[2]*scale,height=a.composerHeight;
    let content=forestryWindow(imageId,a.imageWidth,a.imageHeight,a.sourceRect,scale,width,height);
    let attachments:Record<string,VisualContent>|undefined;
    let frameWidth=width,frameHeight=height,localX=width/2-a.pivot[0]*scale,localY=height/2-a.pivot[1]*scale;
    if(a.group==='smoke') {
      frameWidth=220;frameHeight=260;localX=0;localY=-130;
      const clear:VisualContent={kind:'composite',width:220,height:260,children:[]};
      const opacity=[.38,.6,.68,.58,.48,.34,.2,.07];
      attachments={clear,...Object.fromEntries(VILLAGE_PACK.smokeFrames.map((rect,i)=>[`puff_${i}`,{
        kind:'composite',width:220,height:260,children:[{content:forestryWindow(imageId,a.imageWidth,a.imageHeight,rect,.7,220,260),matrix:[1,0,0,1,0,0],opacity:opacity[i]}],
      } satisfies VisualContent]))};
      content=attachments.puff_2;
    }
    const clips=villageClips(a,index);
    const template:Template={...tokenTemplate(),id:a.id,name:a.name,
      description:a.group==='signs'?'Подвесная вывеска с неподвижным верхним кольцом.':a.group==='smoke'?'Отдельный дым для размещения над трубой.':'Фэнтезийный объект · неподвижный рисунок.',
      skeletonFamily:'custom_2d_v1',rigFamilyId:undefined,entityTypes:['static_object'],slots:[],
      bones:[{id:'root',name:a.group==='signs'?'Крепление':'Опора',parentId:null,length:0,restPose:{...rest}}],
      boneParts:[{id:'art',boneId:'root',content,attachments,attachmentFrameMode:'preserve',naturalWidth:frameWidth,naturalHeight:frameHeight,localX,localY,zOffset:0}],
      previewWidth:Math.ceil(frameWidth),previewHeight:Math.ceil(frameHeight)};
    project.templates.push(template);project.animationClips.push(...clips);
    project.entities.push({...tokenEntity(a.name,0,{}),id:a.id,templateId:a.id,entityType:'static_object',
      species:a.id,appearance:undefined,slots:[],activeAnimationClipId:clips[0]?.id??null});
  }
}

export async function loadFantasyVillage() {
  if(VILLAGE_PACK.assets.length!==58)throw new Error('Набор домов и улиц ещё готовится.');
  const images:Record<string,string>={};
  for(let offset=0;offset<VILLAGE_PACK.assets.length;offset+=4) {
    await Promise.all(VILLAGE_PACK.assets.slice(offset,offset+4).map(async a=>{
      const response=await fetch(VILLAGE_PATH+a.file);if(!response.ok)throw new Error(`Не удалось загрузить ${a.name}`);
      const blob=await response.blob();images[a.file]=await new Promise<string>((resolve,reject)=>{
        const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(new Error(a.name));reader.readAsDataURL(blob);
      });
    }));
  }
  return (project:Project)=>addFantasyVillage(project,images);
}
