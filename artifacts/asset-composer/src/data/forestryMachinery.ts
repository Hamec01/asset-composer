import type {AnimationClip,Bone,BonePart,Project,Template} from '@/domain/types';
import {tokenEntity,tokenTemplate} from './chibiTokenPack';
import {forestryWindow,registerForestryAtlas} from './forestryAtlas';

const rest={tx:0,ty:0,rotation:0,scaleX:1,scaleY:1};
const crops=[[18,8,452,503],[518,14,508,505],[1152,108,354,350],[180,521,97,486],[490,620,499,342],[1025,637,504,341]];
/** Separate animated module: do not overlay it on the wheel baked into sawmill.png. */
export function addForestryMachinery(p:Project,uri:string){
  const id='forestry_sawmill_mechanism';
  if(p.templates.some(t=>t.id===id))return;
  const atlas=registerForestryAtlas(p,'machinery',uri,1536,1024);
  const bone=(id:string,parentId:string|null,tx=0,ty=0,scaleX=1):Bone=>({id,name:id,parentId,length:0,restPose:{...rest,tx,ty,scaleX}});
  const part=(id:string,index:number,height:number,zOffset:number):BonePart=>{
    const crop=crops[index],scale=height/crop[3],width=crop[2]*scale;
    return {id,boneId:id,content:forestryWindow(atlas,1536,1024,crop,scale,width,height),naturalWidth:width,naturalHeight:height,localX:0,localY:0,zOffset};
  };
  const t:Template={...tokenTemplate(),id,name:'Лесопилка · рабочий механизм',description:'Отдельный механизм с вращением колеса и шестерни, ходом пилы и подачей каретки. Не накладывать на нарисованное колесо основного здания.',skeletonFamily:'custom_2d_v1',rigFamilyId:undefined,entityTypes:['static_object'],slots:[],previewWidth:700,previewHeight:600,bones:[bone('root',null),bone('rails','root',60,-85),bone('carriage','root',40,-150),bone('frame','root',20,-245),bone('saw','root',25,-255),bone('wheel_plane','root',-200,-190,.72),bone('wheel','wheel_plane'),bone('gear_plane','root',-90,-245,.72),bone('gear','gear_plane')],boneParts:[part('rails',5,150,-2),part('carriage',4,170,-1),part('saw',3,280,0),part('frame',0,420,1),part('wheel',1,330,2),part('gear',2,105,3)]};
  const clip=(name:string,label:string,feed=false):AnimationClip=>({id:`${id}__${name}`,templateId:id,name,label,skeletonFamily:'custom_2d_v1',durationMs:4000,fps:24,loops:!feed,layers:[{mask:'full_body',tracks:name==='idle'?[]:[
    ...[['wheel',360],['gear',-720]].map(([boneId,rotation])=>({boneId:String(boneId),rotationMode:'unwrapped' as const,keyframes:[{timeMs:0,easing:'linear' as const,transform:{...rest}},{timeMs:4000,easing:'linear' as const,transform:{...rest,rotation:Number(rotation)}}]})),
    {boneId:'saw',keyframes:Array.from({length:17},(_,i)=>({timeMs:i*250,easing:'ease_in_out' as const,transform:{...rest,ty:i%2?24:-24}}))},
    ...(feed?[{boneId:'carriage',keyframes:[{timeMs:0,easing:'linear' as const,transform:{...rest,tx:-60,ty:20}},{timeMs:4000,easing:'linear' as const,transform:{...rest,tx:60,ty:-20}}]}]:[])
  ]}]});
  p.templates.push(t);
  p.animationClips.push(clip('idle','Остановлен'),clip('running','Колесо и пила · цикл'),clip('process_log','Распил · подача бревна',true));
  p.entities.push({...tokenEntity(t.name,0,{}),id,templateId:id,entityType:'static_object',species:'sawmill_mechanism',appearance:undefined,slots:[],activeAnimationClipId:`${id}__running`});
}
