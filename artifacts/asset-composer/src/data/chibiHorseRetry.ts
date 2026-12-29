import type {AnimationClip,Template,Entity,VisualAsset,BoneTransform} from '@/domain/types';
import {TEMPLATES} from './templates';
import {PRESET_ANIMATIONS} from './presetAnimations';
import {tokenEntity} from './chibiTokenPack';
import pack from '../../public/asset-packs/horse-rig-v1/prototypes/bay-v2/parts.json';

const neutral={tx:0,ty:0,rotation:0,scaleX:1,scaleY:1};
const B=(id:string,parentId:string|null,tx:number,ty:number,length=0)=>({id,name:id,parentId,restPose:{...neutral,tx,ty},length});
export function horseRetryTemplate():Template {
 const t=structuredClone(TEMPLATES.find(t=>t.id==='quadruped_side_v1')!);
 Object.assign(t,{id:'horse_bay_retry_v2',name:'Гнедая · повторная проба',baseBodyLayers:[],thumbnailSvg:'',previewWidth:480,previewHeight:400,defaultFacing:'east'});
 t.bones=[B('root',null,0,0),B('body','root',0,-115),B('neck','body',50,-28),B('neck_upper','neck',20,-40),B('head','neck_upper',20,-25),B('jaw','head',0,0),B('ear_near','head',0,-30),B('ear_far','head',14,-31),B('eye','head',10,-9),B('forelock','head',1,-27),B('mane','neck_upper',-18,0),B('tail','body',-110,-27),B('tail_middle','tail',-10,36),B('tail_tip','tail_middle',-8,43),B('saddle','body',-8,-43),B('pack','body',-65,-36),B('bit','head',55,25)];
 // The torso halves and neck halves retain a shared authored canvas and overlap.
 const shapes:Record<string,[string,number,number,number,number,number]>={
  chest:['body',-10,0,204,94,-20],rump:['body',-10,0,204,94,-20.1],
  neck_lower:['neck',25,-34,88,124,10],neck_upper:['neck_upper',5,6,88,124,11],
  head:['head',23,5,78,66,15],jaw:['jaw',23,5,78,66,16],
  ear_near:['ear_near',0,-10,11,30,18],ear_far:['ear_far',0,-10,10,29,14],
  mane:['mane',-9,18,55,125,19],forelock:['forelock',9,1,39,30,21],eye:['eye',0,0,10,7,22],
  tail_base:['tail',-5,17,30,50,-30],tail_middle:['tail_middle',-4,22,30,61,-31],tail_tip:['tail_tip',-3,19,25,53,-32]};
 for(const side of ['l','r'])for(const kind of ['front','back']){
  const front=kind==='front',far=side==='r',id=kind+'_leg_'+side,art=(front?'front':'hind')+'_';
  const l1=front?47:37,l2=front?40:36,l3=front?17:31;
  t.bones.push(B(id,'body',(front?50:-65)+(far?13:0),front?14:12,l1),B(id+'_lower',id,0,l1,l2),B(id+'_pastern',id+'_lower',0,l2,l3),B(id+'_hoof',id+'_pastern',0,l3,10));
  const suffix=far?'far':'near',z=far?-45:-22;
  shapes[art+'upper_'+suffix]=[id,0,l1/2,front?27:38,l1+22,z];
  shapes[art+'lower_'+suffix]=[id+'_lower',0,l2/2,front?19:22,l2+14,z+.1];
  shapes[art+'pastern_'+suffix]=[id+'_pastern',0,l3/2,front?18:16,l3+12,z+.2];
  shapes[art+'hoof_'+suffix]=[id+'_hoof',3,0,25,18,z+.3];
 }
 t.boneParts=Object.entries(shapes).map(([id,[boneId,localX,localY,naturalWidth,naturalHeight,zOffset]])=>({id,boneId,content:{kind:'raster',assetId:'horse_v2_'+id},localX,localY,naturalWidth,naturalHeight,zOffset,...(id==='eye'?{attachmentFrameMode:'preserve' as const,attachments:{open:{kind:'raster' as const,assetId:'horse_v2_eye'},closed:{kind:'raster' as const,assetId:'horse_v2_eyelid'}}}:{})}));
 t.slots=t.slots.map(s=>({...s,boneId:s.id==='quad_saddle'?'saddle':s.id.startsWith('quad_pack')?'pack':s.boneId}));
 t.anchors={saddle:{id:'saddle',boneId:'saddle',offsetX:0,offsetY:0,rotation:0},mouth:{id:'mouth',boneId:'bit',offsetX:0,offsetY:0,rotation:0}};
 return t;
}
export function horseRetryAssets():Record<string,VisualAsset>{return Object.fromEntries(Object.entries(pack.parts).map(([id,a])=>['horse_v2_'+id,{id:'horse_v2_'+id,name:id,mimeType:'image/png',width:a.width,height:a.height,dataUri:import.meta.env.BASE_URL+'asset-packs/horse-rig-v1/prototypes/bay-v2/'+a.file}]));}
export function horseRetryEntity():Entity{const e=tokenEntity('Гнедая · повторная проба',0,{});return {...e,id:'horse_bay_retry_v2',templateId:'horse_bay_retry_v2',species:'horse',entityType:'animal',activeAnimationClipId:'horse_bay_retry_v2__idle',slots:[],appearance:{...e.appearance!,view:'right',projection:'authored'}};}
const rad=Math.PI/180,deg=180/Math.PI;
function legPose(dx:number,dy:number,l1:number,l2:number,bodyAngle:number,hoofAngle=0):[number,number,number]{
 const d=Math.min(l1+l2-.03,Math.max(Math.abs(l1-l2)+.03,Math.hypot(dx,dy)));
 const a=Math.atan2(dy,dx)-Math.acos(Math.max(-1,Math.min(1,(d*d+l1*l1-l2*l2)/(2*d*l1))));
 const mx=l1*Math.cos(a),my=l1*Math.sin(a),b=Math.atan2(dy-my,dx-mx);
 return [a*deg-90,(b-a)*deg,hoofAngle-bodyAngle-(b*deg-90)];
}
export function horseRetryClips():AnimationClip[]{
 const original={idle:'quad_idle',walk:'quad_walk',run:'quad_gallop',rear:'quad_rear'};
 return (['idle','walk','run','rear'] as const).map(name=>{
  const source=structuredClone(PRESET_ANIMATIONS.find(c=>c.id===original[name])!);
  const durationMs={idle:3000,walk:1100,run:550,rear:1400}[name],samples=96;
  const tracks:Record<string,{timeMs:number;transform:BoneTransform;easing:'linear'}[]>={};
  const put=(id:string,i:number,p:Partial<BoneTransform>)=>(tracks[id]??=[]).push({timeMs:durationMs*i/samples,transform:{...neutral,...p},easing:'linear'});
  for(let i=0;i<=samples;i++){
   const f=i/samples,cycle=f===1?0:f,rear=name==='rear'?Math.sin(Math.PI*f)**2:0;
   const angle=name==='rear'?-50*rear:name==='run'?3*Math.sin(cycle*2*Math.PI):0;
   const flight=((cycle-.77+1)%1)/.28,airLift=name==='run'&&flight<1?12*Math.sin(Math.PI*flight):0;
   let bx=0,by=-115-(name==='idle'?.5*Math.sin(cycle*2*Math.PI):name==='walk'?1.5*Math.sin(cycle*4*Math.PI):airLift);
   if(name==='rear'){bx=-65-(-65*Math.cos(angle*rad)-12*Math.sin(angle*rad));by=-103+14*rear-(-65*Math.sin(angle*rad)+12*Math.cos(angle*rad));}
   put('body',i,{tx:bx,ty:by+115,rotation:angle});
   put('neck',i,{rotation:name==='run'?8+3*Math.sin(cycle*2*Math.PI):name==='walk'?2*Math.sin(cycle*2*Math.PI):-3*rear});
   put('neck_upper',i,{rotation:-2*rear});put('head',i,{rotation:5*rear+(name==='walk'?2*Math.sin(cycle*2*Math.PI):name==='run'?-4:0)});
   put('jaw',i,{rotation:0});
   for(const [id,lag,amplitude] of [['tail',0,4],['tail_middle',.5,6],['tail_tip',1,9],['mane',.4,1],['forelock',.7,1]] as const)put(id,i,{rotation:amplitude*Math.sin(cycle*2*Math.PI-lag)-(name==='run'?6:0)});
   put('ear_near',i,{rotation:2*Math.sin(cycle*4*Math.PI)});put('ear_far',i,{rotation:3*Math.sin(cycle*2*Math.PI)});
   for(const side of ['l','r'])for(const kind of ['front','back']){
    const front=kind==='front',far=side==='r',id=kind+'_leg_'+side,hx=(front?50:-65)+(far?13:0),hy=front?14:12;
    let footX=hx,footY=front?-26:-40;
    if(name==='walk'||name==='run'){
     const start=name==='walk'?(front?.5:.25)+(far?.5:0):(front?.45:.05)+(far?.1:0);
     const phase=(cycle-start+1)%1,stance=name==='walk'?.72:.22,stride=name==='walk'?44:58;
     if(phase<stance)footX+=stride/2-phase/stance*stride;
     else{const swing=(phase-stance)/(1-stance);footX+=-stride/2+stride*swing;footY-=(name==='walk'?16:front?38:32)*Math.sin(Math.PI*swing);}
    }
    let tx=(footX-bx)*Math.cos(-angle*rad)-(footY-by)*Math.sin(-angle*rad);
    let ty=(footX-bx)*Math.sin(-angle*rad)+(footY-by)*Math.cos(-angle*rad);
    if(name==='rear'&&front){tx=hx+24*rear;ty=hy+75-42*rear;}
    const [upper,lower,pastern]=legPose(tx-hx,ty-hy,front?47:37,front?40:36,angle,name==='rear'&&front?-22*rear:0);
    put(id,i,{rotation:upper});put(id+'_lower',i,{rotation:lower});put(id+'_pastern',i,{rotation:pastern});
   }
  }
  return {...source,id:'horse_bay_retry_v2__'+name,templateId:'horse_bay_retry_v2',name,label:{idle:'Стоит',walk:'Шаг · четыре такта',run:'Галоп · фаза полёта',rear:'На дыбы'}[name],durationMs,fps:24,loops:name!=='rear',layers:[{mask:'full_body',tracks:Object.entries(tracks).map(([boneId,keyframes])=>({boneId,keyframes}))}],attachments:[{boneId:'eye',keyframes:[{timeMs:0,name:'open'},...(name==='idle'?[{timeMs:1750,name:'closed'},{timeMs:1840,name:'open'}]:[])]}],reviewMarkers:[{timeMs:0,label:'Начало'},{timeMs:durationMs*(name==='run'?.9:.5),label:name==='rear'?'На задних ногах':name==='run'?'Все копыта в воздухе':'Середина'},{timeMs:durationMs,label:'Возврат'}]};
 });
}
