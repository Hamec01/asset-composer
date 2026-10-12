import type {Item,Project,VisualAsset,VisualContent} from '@/domain/types';
import {addTokenToProject,loadTokenAssets,tokenEntity,tokenClips,TOKEN_LICENSE} from './chibiTokenPack';
import {registerForestryAtlas} from './forestryAtlas';
import regions from '../../public/asset-packs/forestry-buildings-v1/regions.json';
import {addForestryPairs} from './forestryPairs';

const clothingRects=[[48,73,436,407],[549,73,440,404],[1058,73,443,412],[37,546,459,424],[553,547,445,422],[1056,546,453,443]];
const legacyClothingRects=[[32,54,429,392],[544,53,430,402],[1078,57,403,404],[33,519,436,446],[552,523,423,444],[1064,527,439,435]];
export const FORESTRY_ROLES=[
  ['woodcutter','Лесоруб','Жилет лесоруба','axe_iron','axe_walk'],
  ['forester','Лесничий','Накидка лесничего','staff','inspect_tree'],
  ['nursery_worker','Работница питомника','Фартук питомника','saplings','plant_sapling'],
  ['sawyer','Пильщик','Фартук пильщика','saw_hand','saw_wood'],
  ['charcoal_worker','Углежог','Фартук углежога','shovel','rake_charcoal'],
  ['hauler','Возчик','Жилет возчика','rope','pull_sled'],
] as const;
// Source-space grip fractions measured on the handles, not the icon centres.
export const FORESTRY_TOOLS=[
  ['axe_stone','Каменный топор',123,.81,.85,36],['axe_stone_improved','Улучшенный каменный топор',123,.82,.85,35],
  ['axe_bronze','Бронзовый топор',123,.82,.85,32],['axe_iron','Железный топор',123,.83,.85,29],
  ['mallet','Деревянный молот',110,.79,.84,38],['wedge_wood','Деревянный клин',40,.55,.40,0],
  ['wedge_metal','Металлический клин',40,.55,.40,0],['rope','Бухта верёвки',65,.50,.18,0],
  ['saw_hand','Одноручная пила',100,.25,.22,-35],['saw_crosscut','Двуручная пила',170,.045,.49,0],
  ['saw_rip','Продольная пила',160,.50,.035,0],['shovel','Лопата лесничего',130,.76,.22,-28],
] as const;
export const FORESTRY_CARGO=[['carry_branch','Ветка в руках',0,60],['carry_brushwood','Вязанка хвороста в руках',1,100],['carry_log_small','Малое бревно в руках',2,110],['carry_log','Бревно для переноски',3,180],['carry_plank','Доска для переноски',8,180],['carry_charcoal','Мешок угля в руках',13,70]] as const;
function region(assetId:string,aw:number,ah:number,crop:readonly number[],width:number,height:number):VisualContent{
  const [x,y,w,h]=crop;
  return {kind:'composite',width,height,children:[{content:{kind:'raster',assetId},matrix:[aw/w,0,0,ah/h,-x*width/w,-y*height/h],opacity:1}]};
}
function item(key:string,name:string,content:VisualContent,width:number,height:number,slot:string,gx:number,gy:number,rotation=0):Item{
  const angle=rotation*Math.PI/180;
  return {id:`forestry_item_${key}`,name,description:'Лесное хозяйство · отдельный сменный слой чиби',category:slot==='token_torso'?'torso':'weapon_main',compatibility:{skeletonFamilies:['chibi_token_v1'],species:[],viewProfiles:['side_view']},allowedSlots:[slot],fitProfile:'standard',paletteChannels:[],hasOwnAnimation:false,animationClipId:null,anchorRules:{},svgLayers:[],coordinateMode:'bone_local',parts:[{id:key,boneId:slot==='token_torso'?'chest':'token_weapon',content,metrics:{viewBoxX:0,viewBoxY:0,viewBoxWidth:width,viewBoxHeight:height,visualMinX:0,visualMinY:0,visualWidth:width,visualHeight:height},pivot:{x:0,y:0,preset:'custom'},localTransform:{x:-gx*Math.cos(angle)+gy*Math.sin(angle),y:-gx*Math.sin(angle)-gy*Math.cos(angle),rotation,scaleX:1,scaleY:1},coordinateMode:'bone_local',zOffset:0}],licenseMeta:{...TOKEN_LICENSE},tags:['forestry','чиби',slot==='token_torso'?'одежда':'инструменты']};
}
export function addForestryPeople(p:Project,images:{clothing:string;tools:string;materials?:string},assets:Record<string,VisualAsset>){
  const clothes=registerForestryAtlas(p,'clothing_token_v2',images.clothing,1536,1024),tools=registerForestryAtlas(p,'tools',images.tools,1448,1086);
  const add=(fresh:Item)=>{if(!p.items.some(i=>i.id===fresh.id))p.items.push(fresh);};
  FORESTRY_ROLES.forEach(([key,,name],i)=>add(item(key,name,region(clothes,1536,1024,clothingRects[i],130,95),130,95,'token_torso',65,47.5)));
  // Update only the original atlas window; preserve authored artwork, transforms,
  // names and already equipped NPCs. Re-import does not create duplicate IDs.
  FORESTRY_ROLES.forEach(([key],i)=>{
    const part=p.items.find(it=>it.id===`forestry_item_${key}`)?.parts?.[0];
    const legacy=region('forestry_atlas_clothing',1536,1024,legacyClothingRects[i],130,95);
    if(part&&!part.editorDocumentId&&!part.source&&JSON.stringify(part.content)===JSON.stringify(legacy))
      part.content=region(clothes,1536,1024,clothingRects[i],130,95);
  });
  for(const clip of p.animationClips.filter(c=>c.name==='axe_walk'&&c.templateId?.startsWith('chibi_token_skin_'))){
    const track=clip.layers.flatMap(l=>l.tracks).find(t=>t.boneId==='token_weapon');
    if(track?.keyframes.every(k=>k.transform.tx===-15&&k.transform.ty===-62&&k.transform.rotation===65)){
      const fresh=tokenClips(clip.templateId!).find(c=>c.name==='axe_walk')!;
      track.keyframes=fresh.layers.flatMap(l=>l.tracks).find(t=>t.boneId==='token_weapon')!.keyframes;
    }
  }
  FORESTRY_TOOLS.forEach(([key,name,length,gx,gy,rotation],i)=>{
    const rect=regions.tools.frames[i],scale=length/Math.max(rect[2],rect[3]),w=rect[2]*scale,h=rect[3]*scale;
    const fresh=item(key,name,region(tools,1448,1086,rect,w,h),w,h,'token_main',gx*w,gy*h,rotation);
    if(key.startsWith('axe_')){
      const part=fresh.parts![0],legacy=JSON.stringify(part);
      // Reflect in attachment space, around the grip (0,0), not atlas centre.
      // The actor's facing reflection then keeps the blade outward on both sides.
      const t=part.localTransform;
      part.localTransform={...t,x:-t.x,rotation:-t.rotation,scaleX:-t.scaleX};
      const existing=p.items.find(it=>it.id===fresh.id)?.parts?.[0];
      if(existing&&JSON.stringify(existing)===legacy)
        existing.localTransform={...part.localTransform};
    }
    add(fresh);
  });
  if(images.materials){
    const atlas=registerForestryAtlas(p,'materials',images.materials,1430,1100);
    FORESTRY_CARGO.forEach(([key,name,index,width])=>{
      const crop=regions.materials.frames[index],height=width*crop[3]/crop[2];
      add(item(key,name,region(atlas,1430,1100,crop,width,height),width,height,'token_main',width*.5,height*.65));
    });
  }
  const active=p.activeEntityId;
  FORESTRY_ROLES.forEach(([key,name],i)=>{
    const id=`forestry_worker_${key}`;
    if(p.entities.some(e=>e.id===id))return;
    const female=i===2;
    const e=tokenEntity(name,i%4,{token_hair:female?'hair_4':['hair_0','hair_6','hair_1'][i%3],token_eyes:`face_${i%4}`,token_mouth:'face_10',token_nose:'face_9',...(female?{}:{token_beard:i===4?'extras_7':'extras_0'})},'idle',{},female?'female':'male');
    e.id=id;e.species=key;
    addTokenToProject(p,e,assets);
  });
  p.activeEntityId=active;
  addForestryPairs(p);
}
export async function loadForestryPeople(){
  const [assets,...images]=await Promise.all([loadTokenAssets(),...['clothing-token-v2','tools','materials'].map(async name=>{
    const r=await fetch(`${import.meta.env.BASE_URL}asset-packs/forestry-buildings-v1/${name}.png`);
    if(!r.ok)throw new Error(`Не удалось загрузить ${name}`);
    const blob=await r.blob();return new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(new Error(name));reader.readAsDataURL(blob);});
  })]);
  return (p:Project)=>addForestryPeople(p,{clothing:images[0],tools:images[1],materials:images[2]},assets);
}
