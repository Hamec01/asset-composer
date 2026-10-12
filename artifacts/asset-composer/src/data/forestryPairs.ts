import type {AnimationClip,BonePart,Entity,Project,Template,VisualContent} from '@/domain/types';
import {tokenEntity,tokenTemplate} from './chibiTokenPack';
import {evaluateExportScene} from '@/lib/exportFrames';
import {multiply,translation} from '@/lib/matrixUtils';

const rest={tx:0,ty:0,rotation:0,scaleX:1,scaleY:1};
/** Snapshot the chosen token layers, retaining shared atlas references, not PNG copies. */
function actorArtwork(p:Project,source:Entity,view:'left'|'right'):VisualContent{
  const actor={...source,appearance:{...source.appearance!,view},slots:source.slots.map(s=>['token_main','token_support','token_off'].includes(s.slotId)?{...s,itemId:null}:s)};
  const template=p.templates.find(t=>t.id===actor.templateId)!;
  const scene=evaluateExportScene(actor,template,[],p.items,[],{key:'pair',clip:null,frame:0,timeMs:0},undefined,{assets:p.assets??{},documents:[]});
  const width=256,height=256;
  return {kind:'composite',width,height,children:scene.visuals.map(v=>{
    const b=v.localBounds,w=b.maxX-b.minX,h=b.maxY-b.minY;
    return {content:v.content??{kind:'vector' as const,svgData:v.svgData??'<svg xmlns="http://www.w3.org/2000/svg"/>'},matrix:multiply(translation(128,240),multiply(v.worldMatrix,[w/width,0,0,h/height,b.minX,b.minY])),opacity:v.opacity??1};
  })};
}
export function addForestryPairs(p:Project){
  const source=p.entities.find(e=>e.id==='forestry_worker_sawyer');
  if(!source)return;
  const actors={right:actorArtwork(p,source,'right'),left:actorArtwork(p,source,'left')};
  for(const [key,name,itemId,width,duration] of [
    ['paired_saw','Парное пиление · общая пила','forestry_item_saw_crosscut',210,1600],
    ['paired_log_carry','Парная переноска · общее бревно','forestry_item_carry_log',220,1200],
  ] as const){
    const id=`forestry_${key}`;
    if(p.templates.some(t=>t.id===id))continue;
    const held=p.items.find(i=>i.id===itemId)?.parts?.[0];if(!held?.content)continue;
    const height=width*held.metrics.viewBoxHeight/held.metrics.viewBoxWidth;
    const parts:BonePart[]=[
      {id:'actor_a',boneId:'actor_a',content:actors.right,naturalWidth:256,naturalHeight:256,localX:0,localY:-112,zOffset:0},
      {id:'actor_b',boneId:'actor_b',content:actors.left,naturalWidth:256,naturalHeight:256,localX:0,localY:-112,zOffset:0},
      {id:'shared_tool',boneId:'shared_tool',content:held.content,naturalWidth:width,naturalHeight:height,localX:0,localY:0,zOffset:1},
    ];
    const t:Template={...tokenTemplate(),id,name,description:'Проверочная парная композиция токенов: два участника и один общий предмет, единый клип. Внешность участников взята при создании; независимая игровая синхронизация NPC не реализована.',skeletonFamily:'custom_2d_v1',rigFamilyId:undefined,entityTypes:['static_object'],slots:[],previewWidth:650,previewHeight:360,bones:[{id:'root',name:'Общие часы пары',parentId:null,length:0,restPose:{...rest}},{id:'actor_a',name:'Работник A',parentId:'root',length:0,restPose:{...rest,tx:-145}},{id:'actor_b',name:'Работник B',parentId:'root',length:0,restPose:{...rest,tx:145}},{id:'shared_tool',name:key==='paired_saw'?'Общая пила':'Общее бревно',parentId:'root',length:0,restPose:{...rest,ty:-70}}],boneParts:parts};
    const saw=key==='paired_saw';
    // Keep the entire prop below the face; token arms are intentionally absent.
    t.bones.find(b=>b.id==='shared_tool')!.restPose.ty=saw?-45:-25;
    if(!saw)t.bones.find(b=>b.id==='shared_tool')!.restPose.rotation=20;
    const stock=p.items.find(i=>i.id==='forestry_item_carry_log')?.parts?.[0];
    if(saw&&stock?.content){
      t.bones.push({id:'stock',name:'Распиливаемое бревно',parentId:'root',length:0,restPose:{...rest,ty:-20}});
      t.boneParts!.push({id:'stock',boneId:'stock',content:stock.content,naturalWidth:110,naturalHeight:110*stock.metrics.viewBoxHeight/stock.metrics.viewBoxWidth,localX:0,localY:0,zOffset:.5});
    }
    const tracks=['actor_a','actor_b','shared_tool'].map(boneId=>({
      boneId,
      keyframes:[0,.25,.5,.75,1].map((f,i)=>({
        timeMs:f*duration,easing:'ease_in_out' as const,
        transform:{...rest,tx:saw?[0,12,0,-12,0][i]:0,ty:saw?0:[0,-3,0,-3,0][i],rotation:saw&&boneId!=='shared_tool'?[0,2,0,-2,0][i]:0},
      })),
    }));
    const clip:AnimationClip={id:`${id}__work`,templateId:id,name:'work',label:saw?'Пилят вместе':'Несут вместе',skeletonFamily:'custom_2d_v1',durationMs:duration,fps:24,loops:true,layers:[{mask:'full_body',tracks}],reviewMarkers:[{timeMs:0,label:'Начало'},{timeMs:duration/4,label:saw?'Тянут вправо':'Шаг'},{timeMs:duration*3/4,label:saw?'Тянут влево':'Следующий шаг'}]};
    p.templates.push(t);p.animationClips.push(clip);p.entities.push({...tokenEntity(name,0,{}),id,templateId:id,entityType:'static_object',species:key,appearance:undefined,slots:[],activeAnimationClipId:clip.id});
  }
}
