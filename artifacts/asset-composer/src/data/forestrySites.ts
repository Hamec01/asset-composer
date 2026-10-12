import type {Project,Template} from '@/domain/types';
import {tokenEntity,tokenTemplate} from './chibiTokenPack';

/** Ground positions in Composer units; props keep their original physical scale. */
export const FORESTRY_SITES = [
  {key:'cutting_site',name:'Рабочая площадка · разделка дерева',props:[
    ['log_large',-180,-100],['fresh_stump',110,0],['wood_chips',120,35],
    ['bark_pile',-70,30],['log_split',-230,75],
  ]},
  {key:'nursery_corner',name:'Питомник · участок посадки',props:[
    ['fh_seed_rack',-220,-110],['nursery_compost',190,-95],
    ['nursery_bed',0,70],['nursery_fence',220,100],
  ]},
  {key:'timber_loading_site',name:'Склад · площадка погрузки',props:[
    ['log_large',-170,-100],['plank_stack',170,-55],
    ['hand_cart',100,150],['brushwood_bundle',-190,150],
  ]},
] as const;

export function addForestrySites(p:Project){
  for(const site of FORESTRY_SITES){
    const id=`forestry_${site.key}`;
    if(p.templates.some(t=>t.id===id))continue; // Preserve edited arrangements.
    const sources=site.props.map(([key,x,y])=>({key,x,y,part:p.templates.find(t=>t.id===`forestry_${key}`)?.boneParts?.[0]}));
    if(sources.some(s=>!s.part))continue;
    const rest={tx:0,ty:0,rotation:0,scaleX:1,scaleY:1};
    const t:Template={...tokenTemplate(),id,name:site.name,
      description:'Сборная площадка в стиле чиби-токенов. Каждый предмет — отдельный слой исходного масштаба. Игровые запасы и проходы задаёт симуляция.',
      skeletonFamily:'custom_2d_v1',rigFamilyId:undefined,entityTypes:['static_object'],slots:[],
      previewWidth:900,previewHeight:650,
      bones:[{id:'root',name:'Площадка',parentId:null,length:0,restPose:rest},
        ...sources.map(({key,x,y})=>({id:key,name:key,parentId:'root',length:0,restPose:{...rest,tx:x,ty:y}}))],
      boneParts:sources.map(({key,y,part})=>{
        const state=part!.attachments?.[key==='nursery_bed'?'saplings':'idle'];
        return {...structuredClone(part!),id:key,boneId:key,zOffset:y,
          ...(typeof state==='string'?{svgData:state,content:undefined}:state?{content:state,svgData:undefined}:{}),attachments:undefined};
      }),
    };
    p.templates.push(t);
    p.entities.push({...tokenEntity(site.name,0,{}),id,templateId:id,species:site.key,entityType:'static_object',appearance:undefined,slots:[],activeAnimationClipId:null});
  }
}
