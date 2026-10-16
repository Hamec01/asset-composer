import type {AnimationClip,Project,Template,VisualContent} from '@/domain/types';
import {tokenEntity,tokenTemplate} from './chibiTokenPack';
import {artSvg,armoryLayers,ITEM_ART,torchArt,flameArt} from './metallurgyArt';
import {createDocumentFromEntityVisual} from '@/lib/spriteEditor';
import {parseMetrics} from '@/lib/svgMetrics';

export const METALLURGY_PATH=`${import.meta.env.BASE_URL}asset-packs/metallurgy-v1/`;
const rest={tx:0,ty:0,rotation:0,scaleX:1,scaleY:1};
const labels:Record<string,string>={torch:'Факел',pickaxe:'Каменная кирка',iron_pickaxe:'Железная кирка',short_sword:'Короткий меч',reinforced_spear:'Кованое копьё',reinforced_shield:'Окованный щит',charcoal:'Древесный уголь',iron_ingot:'Железный слиток'};
export const METALLURGY_TEXTURES: Record<string,[string,number,number]>={
  forge_idle:['forge-idle-editor.png',512,512],forge_construction:['forge-construction-editor.png',512,512],forge_fire:['forge-fire.png',512,512],
  armory_empty:['armory-painted-empty.png',512,576],armory_spears:['armory-painted-spears.png',512,576],armory_full:['armory-painted-full.png',512,576],charcoal_empty:['charcoal_pit_empty-source.png',512,512],charcoal_prep:['charcoal_pit_prep-source.png',512,512],charcoal_burning:['charcoal_pit_burning-source.png',512,512],charcoal_ready:['charcoal_pit_ready-source.png',512,512],
  wolf_pup:['wolf_pup-source.png',128,128],deer_fawn:['deer_fawn-source.png',128,128],hare_leveret:['hare_leveret-source.png',128,128],bear_cub:['bear_cub-source.png',128,128],
};
function image(asset:string):VisualContent{return {kind:'raster',assetId:`metallurgy_${asset}`};}
function svg(svgData:string):VisualContent{return {kind:'vector',svgData};}

/** Adds a new authored pack; never replaces an existing entity, template or item. */
export function addMetallurgyPack(p:Project,assets:Record<string,NonNullable<Project['assets']>[string]>){
  p.assets={...assets,...p.assets};
  function object(key:string,name:string,width:number,height:number,parts:NonNullable<Template['boneParts']>,states:string[]=['idle'],fps=10){
    const id=`metallurgy_${key}`;
    const existing=p.templates.find(t=>t.id===id);
    if(existing?.boneParts?.every(part=>part.content?.kind==='document'))return;
    if(existing?.boneParts)parts=existing.boneParts;
    const newDocuments=p.editorMeta.spriteEditorDocuments.length;
    // Bind actual artwork documents before the library opens Draw. Otherwise
    // opening a template-only environment object creates a new empty drawing.
    function editable(content:VisualContent,partId:string,state:string):VisualContent {
      const frame=content.kind==='vector'?parseMetrics(content.svgData):null;
      const asset=content.kind==='raster'?p.assets![content.assetId]:null;
      const w=frame?.viewBoxWidth??asset?.width??width,h=frame?.viewBoxHeight??asset?.height??height;
      const document=createDocumentFromEntityVisual(id,{id:partId,boneId:'root',content,metrics:{viewBoxX:0,viewBoxY:0,viewBoxWidth:w,viewBoxHeight:h,visualMinX:0,visualMinY:0,visualWidth:w,visualHeight:h},pivot:{x:w/2,y:h,preset:'custom'},localTransform:{x:0,y:0,rotation:0,scaleX:1,scaleY:1},zIndex:0});
      document.id=`${id}_${partId}_${state}_art`;document.name=`${name} · ${partId} · ${state}`;
      document.studioArtwork=true;document.target={kind:'world-object',entityId:id,propId:partId};
      p.editorMeta.spriteEditorDocuments.push(document);
      return {kind:'document',documentId:document.id};
    }
    parts=parts.map(part=>({...part,content:editable(part.content!,part.id,'source'),attachments:part.attachments?Object.fromEntries(Object.entries(part.attachments).map(([state,content])=>[state,editable(typeof content==='string'?svg(content):content,part.id,state)])):undefined}));
    if(existing){
      existing.boneParts=parts;
      // The initial template-only preview could have acquired an empty UI canvas.
      // Keep any drawn layers; retire only the entirely blank generated canvas.
      const retired=new Set(p.editorMeta.spriteEditorDocuments.filter((d,i)=>i<newDocuments&&d.target.entityId===id&&!d.layers.some(l=>l.shapes.length||l.assetId||l.sourceSvg)).map(d=>d.id));
      p.editorMeta.spriteEditorDocuments=p.editorMeta.spriteEditorDocuments.filter(d=>!retired.has(d.id));
      const owner=p.entities.find(e=>e.id===id);
      if(owner?.visuals)owner.visuals=owner.visuals.filter(v=>v.content?.kind!=='document'||!retired.has(v.content.documentId));
      if(p.editorMeta.activeSpriteDocumentId&&retired.has(p.editorMeta.activeSpriteDocumentId))p.editorMeta.activeSpriteDocumentId=p.editorMeta.spriteEditorDocuments.find(d=>d.target.entityId===id)?.id??null;
      return;
    }
    const template:Template={...tokenTemplate(),id,name,description:'Металлургия · 16 октября. Прозрачные слои, опора (0,0). Только RIGHT/LEFT для направленных объектов.',skeletonFamily:'custom_2d_v1',rigFamilyId:undefined,entityTypes:['static_object'],slots:[],bones:[{id:'root',name:'Опора',parentId:null,length:0,restPose:rest}],boneParts:parts,previewWidth:width,previewHeight:height};
    p.templates.push(template);
    for(const state of states){
      const clip:AnimationClip={id:`${id}__${state}`,templateId:id,name:state,label:state,skeletonFamily:'custom_2d_v1',durationMs:1000,fps,loops:true,layers:[{mask:'full_body',tracks:[]}],attachments:[{boneId:'root',keyframes:[{timeMs:0,name:state}]}]};
      p.animationClips.push(clip);
    }
    p.entities.push({...tokenEntity(name,0,{}),id,name,templateId:id,entityType:'static_object',species:key,appearance:undefined,slots:[],activeAnimationClipId:`${id}__${states[0]}`});
  }
  function part(id:string,width:number,height:number,content:VisualContent,z=0):NonNullable<Template['boneParts']>[number]{return {id,boneId:'root',content,naturalWidth:width,naturalHeight:height,localX:0,localY:-height/2,zOffset:z};}

  const forgeStates=['idle','construction','active'];
  const cold=image('forge_idle');
  const fire=image('forge_fire');
  object('forge','Кузница · строительство / покой / работа',1000,1000,[
    {...part('building',1000,1000,cold),attachments:{idle:cold,construction:image('forge_construction'),active:cold},attachmentFrameMode:'preserve'},
    {...part('fire',1000,1000,svg(artSvg('')),1),attachments:{idle:svg(artSvg('')),construction:svg(artSvg('')),active:fire},attachmentFrameMode:'preserve'},
  ],forgeStates);
  object('charcoal_pit','Угольная яма · пусто / подготовка / горение / готово',900,900,[{...part('mound',900,900,image('charcoal_empty')),attachments:{empty:image('charcoal_empty'),prep:image('charcoal_prep'),burning:image('charcoal_burning'),ready:image('charcoal_ready')},attachmentFrameMode:'preserve'}],['empty','prep','burning','ready']);
  // The native draft remains as editable shapes instead of being flattened into PNG.
  for(const state of ['empty','spears','full'] as const){
    object(`armory_vector_${state}`,`Стойка · ${state} · редактируемый вектор`,300,338,armoryLayers(state).map((l,i)=>part(l.id,300,338,svg(artSvg(l.svg,128,144)),i)));
  }
  object('armory_rack','Стойка оружия · пусто / копья / полная',300,337.5,[{...part('rack',300,337.5,image('armory_empty')),attachments:{empty:image('armory_empty'),spears:image('armory_spears'),full:image('armory_full')},attachmentFrameMode:'preserve'}],['empty','spears','full']);
  for(const [key,body] of Object.entries(ITEM_ART))object(`icon_${key}`,labels[key],128,128,[part('art',128,128,svg(artSvg(body())))]);
  const torchPhases=Array.from({length:4},(_,f)=>svg(artSvg(torchArt()+flameArt(f))));
  const torchPart={...part('torch',128,128,torchPhases[0]),attachments:Object.fromEntries(torchPhases.map((c,i)=>[`flame_${i}`,c])),attachmentFrameMode:'preserve' as const};
  const hadTorch=p.templates.some(t=>t.id==='metallurgy_torch_lit');
  object('torch_lit','Факел · пламя 4 кадра / 10 FPS',128,128,[torchPart]);
  const flameClip=p.animationClips.find(c=>c.id==='metallurgy_torch_lit__idle');
  if(flameClip&&!hadTorch){flameClip.durationMs=400;flameClip.attachments=[{boneId:'root',keyframes:torchPhases.map((_,i)=>({timeMs:i*100,name:`flame_${i}`}))}];}
  for(const [key,name] of [['wolf_pup','Волчонок'],['deer_fawn','Оленёнок'],['hare_leveret','Зайчонок'],['bear_cub','Медвежонок']] as const)
    object(key,`${name} · существующий рисунок`,280,280,[part('animal',280,280,image(key))]);

}
export async function loadMetallurgyPack(){
  const assets:NonNullable<Project['assets']>={};
  await Promise.all(Object.entries(METALLURGY_TEXTURES).map(async([key,[file,width,height]])=>{
    const response=await fetch(METALLURGY_PATH+file);if(!response.ok)throw new Error(`Не загружен ${file}`);
    const blob=await response.blob();const dataUri=await new Promise<string>((res,rej)=>{const r=new FileReader();r.onload=()=>res(String(r.result));r.onerror=rej;r.readAsDataURL(blob);});
    assets[`metallurgy_${key}`]={id:`metallurgy_${key}`,name:key,width,height,mimeType:'image/png',dataUri};
  }));
  return (p:Project)=>addMetallurgyPack(p,assets);
}
