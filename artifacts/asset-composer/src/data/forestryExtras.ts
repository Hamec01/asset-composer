import type {AnimationClip,Project,Template,VisualContent} from '@/domain/types';
import {tokenEntity,tokenTemplate} from './chibiTokenPack';
import {forestryWindow,registerForestryAtlas} from './forestryAtlas';
import regions from '../../public/asset-packs/forestry-buildings-v1/regions.json';
import treeFrames from '../../public/asset-packs/forestry-buildings-v1/tree-lifecycle-frames.json';

export const FORESTRY_MATERIALS=[['branch','Ветка',70],['brushwood_bundle','Связка хвороста',95],['log_small','Малое бревно',90],['log_medium','Бревно',150],['log_large','Крупное бревно',240],['log_stripped','Очищенный ствол',240],['log_split','Обтёсанное бревно',200],['beam','Балка',210],['plank','Доска',180],['plank_stack','Стопка досок',190],['bark_pile','Кора',90],['wood_chips','Щепа',90],['charcoal_pile','Древесный уголь',100],['charcoal_bag','Мешок угля',110],['fresh_stump','Свежий пень',110],['sprouting_stump','Пень с порослью',120]] as const;
const rest={tx:0,ty:0,rotation:0,scaleX:1,scaleY:1};
export function atlasFrame(uri:string,atlasWidth:number,atlasHeight:number,cols:number,rows:number,index:number,width:number,height:number){
  const cw=atlasWidth/cols,ch=atlasHeight/rows,s=Math.min(width/cw,height/ch),x=index%cols*cw,y=Math.floor(index/cols)*ch;
  const key=uri.replace('forestry_atlas_','') as keyof typeof regions;
  const crop=regions[key]?.frames[index]??[x,y,cw,ch];
  // Keep per-atlas scale fixed across growth/fill/smoke states; only clip changes.
  return forestryWindow(uri,atlasWidth,atlasHeight,crop,s,width,height);
}
function clip(id:string,name:string,label:string,boneId:string,state:string):AnimationClip{return {id:`${id}__${name}`,templateId:id,name,label,skeletonFamily:'custom_2d_v1',durationMs:1600,fps:24,loops:true,layers:[{mask:'full_body',tracks:[]}],attachments:[{boneId,keyframes:[{timeMs:0,name:state}]}]};}
function object(p:Project,key:string,name:string,width:number,height:number,states:Record<string,VisualContent>,labels:Record<string,string>={}){
  const id=`forestry_${key}`;
  const first=Object.keys(states)[0];
  const existing=p.templates.find(t=>t.id===id);
  if(existing){Object.assign(existing.boneParts![0],{svgData:undefined,content:states[first],attachments:states,attachmentFrameMode:'preserve'});return;}
  const t:Template={...tokenTemplate(),id,name,skeletonFamily:'custom_2d_v1',rigFamilyId:undefined,entityTypes:['static_object'],slots:[],description:'Лесное хозяйство: состояние задаёт игра, визуализация не начисляет ресурсы.',bones:[{id:'root',name:'Объект',parentId:null,length:0,restPose:{...rest}}],boneParts:[{id:'body',boneId:'root',content:states[first],attachments:states,attachmentFrameMode:'preserve',naturalWidth:width,naturalHeight:height,localX:0,localY:-height/2,zOffset:0}],previewWidth:width,previewHeight:height};
  p.templates.push(t);p.entities.push({...tokenEntity(name,0,{}),id,templateId:id,species:key,entityType:'static_object',slots:[],appearance:undefined,activeAnimationClipId:`${id}__${first}`});
  for(const state of Object.keys(states))p.animationClips.push(clip(id,state,labels[state]??state,'root',state));
}
export function addForestryExtras(p:Project,images:Record<string,string>){
  images={...images,materials:registerForestryAtlas(p,'materials',images.materials,1430,1100),progress:registerForestryAtlas(p,'progress',images.progress,1983,793),smoke:registerForestryAtlas(p,'smoke',images.smoke,1774,887)};
  FORESTRY_MATERIALS.forEach(([id,name,size],i)=>object(p,id,name,size,size,{idle:atlasFrame(images.materials,1430,1100,4,4,i,size,size)},{idle:'Покой'}));
  const nursery=['empty','seeded','sprouts','saplings','transplant_ready'],stock=['empty','quarter','half','three_quarters','full'];
  object(p,'nursery_bed','Грядка · стадии роста',320,320,Object.fromEntries(nursery.map((key,i)=>[key,atlasFrame(images.progress,1983,793,5,2,i,320,320)])),{empty:'Пустая грядка',seeded:'Семена',sprouts:'Ростки',saplings:'Саженцы',transplant_ready:'Готовы к пересадке'});
  object(p,'log_stock','Штабель · наполненность',350,350,Object.fromEntries(stock.map((key,i)=>[key,atlasFrame(images.progress,1983,793,5,2,i+5,350,350)])),{empty:'0%',quarter:'25%',half:'50%',three_quarters:'75%',full:'100%'});
  if(images['transport-v2']){
    const atlas=registerForestryAtlas(p,'transport',images['transport-v2'],1536,1024);
    const vehicles=[['hand_cart','Ручная тележка',250,[190,95,469,335]],['drag_sled','Грузовая волокуша',320,[835,92,579,354]],['log_cart','Двухколёсная лесная телега',430,[101,552,597,345]],['heavy_log_cart','Тяжёлая лесная телега',510,[816,534,620,407]]] as const;
    for(const [key,name,width,crop] of vehicles){
      const scale=width/crop[2],height=crop[3]*scale;
      object(p,key,name,width,height,{empty:forestryWindow(atlas,1536,1024,crop,scale,width,height)},{empty:'Пустая'});
      const vehicle=p.templates.find(t=>t.id===`forestry_${key}`)!;
      const hidden='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"/>';
      const cw=width*.47,ch=height*.40;
      const cargo=Object.fromEntries([['logs',3],['planks',9],['branches',1],['charcoal',12]].map(([state,index])=>[state,atlasFrame(images.materials,1430,1100,4,4,Number(index),cw,ch)]));
      if(!vehicle.bones.some(b=>b.id==='cargo'))vehicle.bones.push({id:'cargo',name:'Сменный груз',parentId:'root',length:0,restPose:{...rest,tx:width*(key==='hand_cart'?-.1:.18),ty:-height*.43}});
      const old=vehicle.boneParts!.find(b=>b.id==='cargo');
      if(old)old.attachments={hidden,...cargo};
      else vehicle.boneParts!.push({id:'cargo',boneId:'cargo',svgData:hidden,attachments:{hidden,...cargo},attachmentFrameMode:'preserve',naturalWidth:cw,naturalHeight:ch,localX:0,localY:-ch/2,zOffset:1});
      for(const [state,label] of [['empty','Пустая'],['logs','Брёвна'],['planks','Доски'],['branches','Хворост'],['charcoal','Уголь']]){
        const id=`forestry_${key}`,existing=p.animationClips.find(c=>c.id===`${id}__${state}`);
        if(existing){if(!existing.attachments!.some(a=>a.boneId==='cargo'))existing.attachments!.push({boneId:'cargo',keyframes:[{timeMs:0,name:state==='empty'?'hidden':state}]});continue;}
        const c=clip(id,state,label,'root','empty');c.attachments!.push({boneId:'cargo',keyframes:[{timeMs:0,name:state}]});p.animationClips.push(c);
      }
    }
  }
  const id='forestry_charcoal_pit',t=p.templates.find(t=>t.id===id);
  const treeStates=[['sprout','Росток',25],['sapling','Саженец',90],['young','Молодое дерево',280],['large','Крупное дерево',750],['old','Старое дерево',680],['dead','Мёртвое дерево',580],['dry','Засохшее дерево',580],['diseased','Больное дерево',550],['fallen','Лежащее дерево',260],['stripped','Ствол без веток',110],['old_stump','Старый пень',65],['regrowth','Восстановление',100]] as const;
  for(const species of ['oak','pine','birch'] as const){
    const uri=images[`${species}-lifecycle`];if(!uri)continue;
    const atlas=registerForestryAtlas(p,`${species}_lifecycle`,uri,1448,1086);
    const states=Object.fromEntries(treeStates.map(([key,,height],i)=>{
      const crop=treeFrames[species][i],scale=key==='fallen'?650/crop[2]:key==='stripped'?480/crop[2]:height/crop[3];
      return [key,forestryWindow(atlas,1448,1086,crop,scale,1000,800)];
    }));
    object(p,`${species}_lifecycle`,`${{oak:'Дуб',pine:'Сосна',birch:'Берёза'}[species]} · жизненный цикл`,1000,800,states,Object.fromEntries(treeStates.map(([key,label])=>[key,label])));
  }
  if(images.expansion){
    const atlas=registerForestryAtlas(p,'expansion',images.expansion,1254,1254);
    const modules=[['fh_map_board','Карта леса',200,[41,166,272,404]],['fh_seed_rack','Хранилище семян',180,[341,216,274,377]],['fh_tool_shed','Сарай инструментов',570,[633,145,346,443]],['fh_tree_marks','Лесные знаки',140,[1000,214,213,354]],['nursery_fence','Ограда питомника',100,[20,811,299,236]],['nursery_compost','Компостная секция',90,[327,828,304,237]],['processing_hoist','Подъёмная рама',460,[633,624,336,453]],['fh_fire_watch','Пожарная наблюдательная площадка',600,[990,628,240,442]]] as const;
    for(const [key,name,height,crop] of modules){const scale=height/crop[3],width=crop[2]*scale;object(p,key,name,width,height,{idle:forestryWindow(atlas,1254,1254,crop,scale,width,height)},{idle:'Покой'});}
  }
  if(t){
    const hidden='<svg xmlns="http://www.w3.org/2000/svg" viewBox="-160 -400 320 400"/>';
    const frames=Object.fromEntries(Array.from({length:8},(_,i)=>[`smoke${i}`,atlasFrame(images.smoke,1774,887,4,2,i,320,400)]));
    if(!t.bones.some(b=>b.id==='smoke'))t.bones.push({id:'smoke',name:'Дым',parentId:'root',length:0,restPose:{...rest,ty:-720}});
    const smokePart={id:'smoke',boneId:'smoke',svgData:hidden,attachments:{hidden,...frames},attachmentFrameMode:'preserve' as const,naturalWidth:320,naturalHeight:400,localX:0,localY:-200,zOffset:2};
    const existingSmoke=t.boneParts!.find(b=>b.id==='smoke');
    if(existingSmoke)Object.assign(existingSmoke,{attachments:smokePart.attachments,attachmentFrameMode:'preserve'});
    else t.boneParts!.push(smokePart);
    const phases=[['idle','Не работает','complete',-1],['loading','Загрузка','half_built',-1],['smouldering','Тлеет','complete',0],['light_smoke','Лёгкий дым','complete',0],['thick_smoke','Сильный дым','complete',4],['ready','Уголь готов','damaged',-1],['unloading','Разбор кучи','ruined',-1]] as const;
    for(const [name,label,body,offset] of phases){const c=clip(id,name,label,'root',body);c.attachments!.push({boneId:'smoke',keyframes:offset<0?[{timeMs:0,name:'hidden'}]:[0,1,2,3,0].map((v,i)=>({timeMs:i*400,name:`smoke${offset+v}`}))});if(!p.animationClips.some(existing=>existing.id===c.id))p.animationClips.push(c);}
  }
}
