import type { AnimationClip, Project, Template } from '@/domain/types';
import { tokenEntity, tokenTemplate } from './chibiTokenPack';
import { addForestryExtras } from './forestryExtras';
import { addForestryMachinery } from './forestryMachinery';
import { addForestrySites } from './forestrySites';
import buildingFrames from '../../public/asset-packs/forestry-buildings-v1/frames.json';
import regions from '../../public/asset-packs/forestry-buildings-v1/regions.json';
import {forestryWindow,registerForestryAtlas} from './forestryAtlas';

// Adult token setup bounds: head top -220, body bottom +4. Keep world units,
// never normalize a building to the character's thumbnail dimensions.
export const ADULT_REFERENCE_HEIGHT = 224;
export const FORESTRY_BUILDINGS = [
  { id:'woodcutter_camp', name:'Лагерь лесорубов', cropX:1024, cropWidth:512, clearance:105, openingWidth:58 },
  { id:'forester_house', name:'Дом лесника', cropX:990, cropWidth:546, clearance:112, openingWidth:64 },
  { id:'log_yard', name:'Склад брёвен', cropX:1010, cropWidth:526, clearance:125, openingWidth:85 },
  { id:'tree_nursery', name:'Лесной питомник', cropX:1020, cropWidth:516, clearance:130, openingWidth:85 },
  { id:'wood_processing_yard', name:'Площадка обработки древесины', cropX:1020, cropWidth:516, clearance:130, openingWidth:100 },
  { id:'saw_pit', name:'Ручная пильная яма', cropX:1020, cropWidth:516, clearance:140, openingWidth:100 },
  { id:'charcoal_pit', name:'Углежогная куча', cropX:1020, cropWidth:516, clearance:130, openingWidth:100 },
  { id:'sawmill', name:'Водяная лесопилка', cropX:1020, cropWidth:516, clearance:140, openingWidth:100 },
] as const;

export const BUILDING_STATES = [
  ['foundation','Основание'],['half_built','Строительство'],['complete','Готово'],
  ['damaged','Повреждено'],['ruined','Руины'],
] as const;

export const FORESTRY_MODULES = [
  ['wc_tool_rack','Стойка инструментов',180],['wc_sharpening_stone','Точильное место',150],
  ['wc_log_stack','Штабель брёвен',190],['wc_processing_block','Рабочая колода',115],
  ['wc_drag_sled','Волокуша',150],['wc_first_aid','Первая помощь',100],
  ['wc_map_table','Стол лесных отметок',150],['wc_saplings','Саженцы в корзинах',165],
  ['wc_rest_shelter','Навес отдыха',320],['wc_animal_hitch','Привязь животных',170],
  ['wc_water_barrel','Бочка с водой',130],['wc_rope_rack','Стойка верёвок',180],
] as const;

export function addForestryModules(p:Project,uri:string){
  const assetId=registerForestryAtlas(p,'camp_upgrades',uri,1536,1024);
  for(const [index,[key,name,size]] of FORESTRY_MODULES.entries()){
    const id=`forestry_${key}`,crop=regions.camp_upgrades.frames[index];
    const scale=size/crop[3],width=600*scale,height=560*scale;
    const content=forestryFrame(assetId,crop,scale);
    const existing=p.templates.find(t=>t.id===id);
    if(existing){Object.assign(existing.boneParts![0],{svgData:undefined,content,naturalWidth:width,naturalHeight:height,localX:0,localY:-height/2});existing.previewWidth=width;existing.previewHeight=height;continue;}
    p.templates.push({...tokenTemplate(),id,name,description:'Отдельный модуль лесного хозяйства. Запасы и эффекты улучшений задаёт игра.',skeletonFamily:'custom_2d_v1',rigFamilyId:undefined,entityTypes:['static_object'],slots:[],bones:[{id:'root',name:'Модуль',parentId:null,length:0,restPose:{tx:0,ty:0,rotation:0,scaleX:1,scaleY:1}}],boneParts:[{id:'module',boneId:'root',content,naturalWidth:width,naturalHeight:height,localX:0,localY:-height/2,zOffset:0}],previewWidth:Math.ceil(width),previewHeight:Math.ceil(height)});
    p.entities.push({...tokenEntity(name,0,{}),id,templateId:id,entityType:'static_object',species:key,appearance:undefined,slots:[],activeAnimationClipId:null});
  }
}

/** Fixed world-space canvas for every state; state switching cannot resize a house. */
export function forestryFrame(uri:string, crop:readonly number[], scale:number) {
  return forestryWindow(uri,1536,1024,crop,scale,600*scale,560*scale);
}

/** Both head width and standing height must fit the opening (in source pixels). */
export function buildingScale(building: typeof FORESTRY_BUILDINGS[number]) {
  return Math.max(ADULT_REFERENCE_HEIGHT * 1.18 / building.clearance, 134 * 1.15 / building.openingWidth);
}

export function addForestryBuildings(p:Project, images:Record<string,string>) {
  for(const building of FORESTRY_BUILDINGS) {
    const id=`forestry_${building.id}`;
    if(!images[building.id])throw new Error(`Нет изображения: ${building.name}`);
    const existing=p.templates.find(t=>t.id===id);
    const assetId=registerForestryAtlas(p,building.id,images[building.id],1536,1024);
    const scale=buildingScale(building), width=600*scale, height=560*scale;
    // Fixed ground pivot. Source crop includes the full complete building, not
    // the nominal 512px tile (the generated foundation extends below that).
    const crops=buildingFrames[building.id];
    const attachments=Object.fromEntries(BUILDING_STATES.map(([key],i)=>[key,forestryFrame(assetId,crops[i],scale)]));
    const svg=attachments.complete;
    if(existing?.boneParts?.[0].content?.kind==='composite'){
      Object.assign(existing.boneParts[0],{content:svg,attachments,attachmentFrameMode:'preserve'});
      continue;
    }
    const template:Template={...tokenTemplate(),id,name:building.name,
      description:`Масштаб по взрослому чиби ${ADULT_REFERENCE_HEIGHT} ед.; просвет ${Math.round(building.clearance*scale)} ед. Не нормализовать размер отдельно от персонажа при импорте в игру.`,
      skeletonFamily:'custom_2d_v1',rigFamilyId:undefined,entityTypes:['static_object'],slots:[],
      bones:[{id:'root',name:'Здание',parentId:null,length:0,restPose:{tx:0,ty:0,rotation:0,scaleX:1,scaleY:1}}],
      boneParts:[{id:'building',boneId:'root',content:svg,naturalWidth:width,naturalHeight:height,localX:0,localY:-height/2,zOffset:0,attachments,attachmentFrameMode:'preserve'}],
      previewWidth:Math.ceil(width),previewHeight:Math.ceil(height)};
    if(existing)Object.assign(existing,template);else p.templates.push(template);
    for(const [state,label] of BUILDING_STATES){
      const clip:AnimationClip={id:`${id}__${state}`,templateId:id,name:state,label,skeletonFamily:'custom_2d_v1',durationMs:1000,fps:24,loops:true,layers:[{mask:'full_body',tracks:[]}],attachments:[{boneId:'root',keyframes:[{timeMs:0,name:state}]}]};
      if(!p.animationClips.some(c=>c.id===clip.id))p.animationClips.push(clip);
    }
    if(!p.entities.some(e=>e.id===id))p.entities.push({...tokenEntity(building.name,0,{}),id,templateId:id,entityType:'static_object',species:building.id,appearance:undefined,slots:[],activeAnimationClipId:`${id}__complete`});
  }
}

export async function loadForestryBuildings() {
  const pairs=await Promise.all([...FORESTRY_BUILDINGS,...['camp_upgrades','progress','materials','smoke','transport-v2','expansion','oak-lifecycle','pine-lifecycle','birch-lifecycle','machinery'].map(id=>({id,name:id}))].map(async building=>{
    const response=await fetch(`${import.meta.env.BASE_URL}asset-packs/forestry-buildings-v1/${building.id}.png`);
    if(!response.ok)throw new Error(`Не удалось загрузить ${building.name}`);
    const blob=await response.blob();
    const uri=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(new Error(building.name));reader.readAsDataURL(blob);});
    return [building.id,uri] as const;
  }));
  return (p:Project)=>{const images=Object.fromEntries(pairs);addForestryBuildings(p,images);addForestryModules(p,images.camp_upgrades);addForestryExtras(p,images);addForestryMachinery(p,images.machinery);addForestrySites(p);};
}
