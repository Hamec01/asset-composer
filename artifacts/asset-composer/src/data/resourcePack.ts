import type { AnimationClip, Project, Template } from '@/domain/types';
import { tokenEntity, tokenTemplate } from './chibiTokenPack';

const rest = {tx:0,ty:0,rotation:0,scaleX:1,scaleY:1};
const wrap = (body:string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-80 -150 160 160"><g stroke="#423e37" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">${body}</g></svg>`;
const empty = wrap('');
const shadow = '<ellipse cx="0" cy="-3" rx="57" ry="9" fill="#192a272b" stroke="none"/>';
const debris = '<path d="M-48-8l8-12 15 5-4 11z M-8-4l8-17 19 5 5 12z M35-5l7-10 13 7-4 5z" fill="#90968e"/>';

function bush(color:string,low=false,harvested=false) {
  const leaves=[[-37,-38,23],[-18,-62,25],[17,-65,27],[39,-38,23],[0,-30,33]];
  return wrap(shadow+`<g transform="scale(1 ${low?.7:1})"><path d="M-16-4L-4-55 10-5M-4-32l-23-18m27 27l30-25" fill="none" stroke="#795c3e" stroke-width="7"/>`+
    leaves.map(([x,y,r],i)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${['#416d45','#578647','#65954d','#426f45','#527e42'][i]}"/>`).join('')+
    '<path d="M-37-48q8-13 18-8m22-22q13-7 22 6M-8-40q12-12 23-3" fill="none" stroke="#93b95a" stroke-width="4"/>'+
    (harvested?'':[[-34,-39],[-17,-65],[15,-66],[37,-36],[3,-30]].map(([x,y])=>`<g fill="${color}"><circle cx="${x}" cy="${y}" r="5"/><circle cx="${x+7}" cy="${y+5}" r="5"/><circle cx="${x-2}" cy="${y+8}" r="5"/><circle cx="${x-1}" cy="${y-1}" r="1.5" fill="#fff7d0" stroke="none"/></g>`).join(''))+'</g>');
}
function rock(color:string,kind:string,damaged=false,depleted=false) {
  if(depleted||kind==='rock_small_pebbles')return wrap(shadow+debris);
  const slab=kind==='rock_flat_slabs';
  const body=slab?'M-59-8L-48-42 12-58 56-29 50-6z':kind==='rock_cliff_group'?'M-62-7L-58-61-34-101-10-81 9-116 35-87 32-59 54-68 65-8z':'M-57-8L-63-37-34-77 10-87 49-61 61-24 45-5z';
  return wrap(shadow+`<defs><clipPath id="rock-face"><path d="${body}"/></clipPath></defs><path d="${body}" fill="${color}"/><g clip-path="url(#rock-face)"><path d="M-57-8l29-29 23-40 18 48 32 24z" fill="#333e442c" stroke="none"/><path d="${slab?'M-43-34l27-8 24-6':'M-48-39l22-25 27-10'}" fill="none" stroke="#ffffff50" stroke-width="5"/>`+
    (kind==='rock_mossy'?'<path d="M-52-49l18-28 44-10 25 15-10 10-23-5-14 13-18-2-9 12z" fill="#70944e"/>':'')+
    (kind==='rock_snow_boulder'?'<path d="M-52-50l18-27 44-10 39 26-15 9-17-9-19 8-19-8-17 17z" fill="#e2eef0"/>':'')+
    (kind==='rock_red_stone'?'<path d="M-35-43l12-12 9 13-12 10z M10-59l13-8 10 15-14 6z M26-24l12-9 9 13-13 6z" fill="#c8754a"/>':'')+
    (damaged?'<path d="M7-80L-5-56 9-39-9-19-5-7M-5-56l-22 1-9 13M9-39l25 5 13 13" fill="none" stroke="#343630" stroke-width="4"/>':'')+'</g>'+(damaged?debris:'') );
}
const hearth=shadow+'<path d="M-35-8l59-24 9 12-59 25z" fill="#855437"/><path d="M-29-31l64 23-6 13-65-23z" fill="#a36d40"/><path d="M-27-24l53 20M-24-2l44-20" stroke="#d49958"/><g fill="#888d83"><ellipse cx="-45" cy="-6" rx="12" ry="8"/><ellipse cx="-22" cy="5" rx="12" ry="7"/><ellipse cx="3" cy="9" rx="13" ry="7"/><ellipse cx="29" cy="5" rx="12" ry="8"/><ellipse cx="49" cy="-8" rx="11" ry="8"/></g>';
const flame=wrap('<path d="M-23-21C-53-45-12-58-21-89-5-81-4-66 1-65 16-81 12-98 7-111 49-81 26-67 37-54 53-33 26-15 0-18z" fill="#eb7439" stroke="#a44c30"/><path d="M-14-23C-34-41-9-50-5-75 10-60 3-48 15-44 22-39 24-30 15-22z" fill="#ffc95b" stroke="none"/><path d="M-5-23q-12-14 5-27 19 23 6 28z" fill="#fff1a4" stroke="none"/>');

export const RESOURCE_CATALOG = [
  {id:'campfire',name:'Костёр',kind:'fire'},
  {id:'bush_berries_red',name:'Куст красных ягод',kind:'bush',color:'#cb5050'},
  {id:'bush_berries_blue',name:'Куст черники',kind:'bush',color:'#5969b5'},
  {id:'bush_berry_low',name:'Низкая брусника',kind:'bush',color:'#b84251'},
  ...Object.entries({rock_round_boulder:'Округлый валун',rock_flat_slabs:'Каменные плиты',rock_mossy:'Мшистый валун',rock_cliff_group:'Скальная гряда',rock_limestone:'Известняк',rock_snow_boulder:'Заснеженный валун',rock_red_stone:'Рудная жила',rock_small_pebbles:'Россыпь камней'}).map(([id,name])=>({id,name,kind:'rock'})),
] as const;

/** Uses game resource IDs; visuals never award resources or advance simulation. */
export function addResourcePack(p:Project) {
  for(const resource of RESOURCE_CATALOG) {
    const {id:gameId,name,kind}=resource,id=`composer_resource_${gameId}`;
    if(p.entities.some(e=>e.id===id))continue;
    const color='color' in resource?resource.color:'#909a99';
    const depleted=kind==='bush'?bush(color,gameId==='bush_berry_low',true):rock('#909a99',gameId,false,true);
    const intact=kind==='fire'?wrap(hearth):kind==='bush'?bush(color,gameId==='bush_berry_low'):rock(gameId==='rock_limestone'?'#c9bd9a':'#909a99',gameId,false,gameId==='rock_small_pebbles');
    const damaged=kind==='rock'?rock(gameId==='rock_limestone'?'#c9bd9a':'#909a99',gameId,true):intact;
    const t:Template={...tokenTemplate(),id,name,description:'Ресурс Planetki. Состояния и эффекты доступны в анимациях. Запас ресурса контролирует игра.',skeletonFamily:'custom_2d_v1',rigFamilyId:undefined,entityTypes:['static_object'],slots:[],bones:['root','body','effect'].map((boneId)=>({id:boneId,name:boneId,parentId:boneId==='root'?null:'root',length:0,restPose:{...rest}})),boneParts:[
      {id:'body',boneId:'body',svgData:intact,naturalWidth:160,naturalHeight:160,localX:0,localY:-70,zOffset:0,attachments:{intact,damaged,depleted,embers:wrap(hearth+'<ellipse cx="0" cy="-18" rx="22" ry="7" fill="#e88741" stroke="none"/>'),cold:wrap(hearth)}},
      {id:'effect',boneId:'effect',svgData:kind==='fire'?flame:empty,naturalWidth:160,naturalHeight:160,localX:0,localY:-70,zOffset:1,attachments:{hidden:empty,flame,hit:wrap('<g fill="#c2b8a0"><path d="M-21-38l7-8 6 9-8 6zM14-55l5-9 9 7-4 8zM34-30l7-4 4 9-7 2z"/></g>')}}],previewWidth:220,previewHeight:220};
    const clip=(key:string,label:string,loops:boolean,bodyState='intact',effectState='hidden',motion=false):AnimationClip=>({id:`${id}__${key}`,templateId:id,name:key,label,skeletonFamily:t.skeletonFamily,durationMs:1200,fps:24,loops,
      attachments:[{boneId:'body',keyframes:[{timeMs:0,name:bodyState}]},{boneId:'effect',keyframes:effectState==='hit'?[{timeMs:0,name:'hidden'},{timeMs:120,name:'hit'},{timeMs:600,name:'hidden'}]:[{timeMs:0,name:effectState}]}],
      layers:[{mask:'full_body',tracks:motion?[{boneId:kind==='fire'?'effect':'body',keyframes:[0,120,240,480,800,1200].map((timeMs,i)=>({timeMs,easing:'ease_in_out',transform:{...rest,tx:kind==='fire'?0:[0,-3,3,-1,0,0][i],rotation:kind==='fire'?[0,-3,2,-2,3,0][i]:0,scaleY:kind==='fire'?[1,.93,1.08,.96,1.04,1][i]:1}}))},...(effectState==='hit'?[{boneId:'effect',keyframes:[{timeMs:120,easing:'linear' as const,transform:{...rest}},{timeMs:600,easing:'linear' as const,transform:{...rest,tx:28,ty:-22,rotation:28}}]}]:[])]:[]} ]});
    const clips=kind==='fire'?[clip('burn','Горение · пламя',true,'intact','flame',true),clip('embers','Угли',true,'embers'),clip('cold','Потухший',true,'cold')]:[clip('idle','Целый · покой',true),clip('hit',kind==='bush'?'Сбор · встряхивание':'Удар · осколки',false,kind==='bush'?'intact':'damaged',kind==='bush'?'hidden':'hit',true),clip('depleted',kind==='bush'?'Ягоды собраны':'Разрушен · обломки',true,'depleted')];
    const transition=clip(kind==='fire'?'extinguish':kind==='bush'?'harvest':'break',kind==='fire'?'Затухание':kind==='bush'?'Сбор → пустой куст':'Разрушение → обломки',false,kind==='rock'?'damaged':'intact',kind==='fire'?'flame':kind==='rock'?'hit':'hidden',true);
    transition.attachments![0].keyframes.push({timeMs:600,name:kind==='fire'?'embers':'depleted'});
    if(kind==='fire')transition.attachments![1].keyframes.push({timeMs:600,name:'hidden'});
    clips.push(transition);
    p.templates.push(t);p.entities.push({...tokenEntity(name,0,{}),id,templateId:id,entityType:'static_object',appearance:undefined,slots:[],species:gameId,activeAnimationClipId:clips[0].id});p.animationClips.push(...clips);
  }
}
