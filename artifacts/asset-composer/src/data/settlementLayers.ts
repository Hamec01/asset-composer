import type { AnimationClip, Project, Template, VisualContent } from '@/domain/types';
import layers from '../../public/asset-packs/settlement-buildings-v1/layers.json';
import mechanisms from '../../public/asset-packs/settlement-buildings-v1/mechanisms.json';
import { tokenEntity, tokenTemplate } from './chibiTokenPack';

const rest = { tx: 0, ty: 0, rotation: 0, scaleX: 1, scaleY: 1 };
function region(assetId: string, aw: number, ah: number, rect: number[], width: number, height: number): VisualContent {
  const [x,y,w,h] = rect;
  return { kind: 'composite', width, height, children: [{ content: {kind:'raster',assetId}, matrix:[aw/w,0,0,ah/h,-x*width/w,-y*height/h],opacity:1 }] };
}
function finish(p: Project, t: Template, clips: AnimationClip[]) {
  if (!p.templates.some(x=>x.id===t.id)) p.templates.push(t);
  for (const c of clips) if (!p.animationClips.some(x=>x.id===c.id)) p.animationClips.push(c);
  if (!p.entities.some(x=>x.id===t.id)) p.entities.push({...tokenEntity(t.name,0,{}),id:t.id,templateId:t.id,entityType:'static_object',species:t.id,appearance:undefined,slots:[],activeAnimationClipId:clips[0].id});
}
export function addSettlementLayers(p: Project, images: Record<string,string>) {
  p.assets ??= {};
  for (const b of layers.buildings) {
    const id=`settlement_${b.id}_layered`, assetId=`${id}_atlas`;
    p.assets[assetId] ??= {id:assetId,name:b.file,mimeType:'image/png',width:b.atlasSize[0],height:b.atlasSize[1],dataUri:images[b.file]};
    const t: Template = {...tokenTemplate(),id,name:`${b.id} · слои`,description:'Отдельные задний слой, передняя стена и крыша. Закрыто / открытый интерьер. Геометрия входа и рабочие точки — в layers.json.',skeletonFamily:'custom_2d_v1',rigFamilyId:undefined,entityTypes:['static_object'],slots:[],previewWidth:2400,previewHeight:2100,
      bones:[{id:'root',name:'Опора',parentId:null,length:0,restPose:rest},...b.layers.map(l=>({id:l.id,name:l.id,parentId:'root',length:0,restPose:rest}))],
      boneParts:b.layers.map((l,i)=>{
        const w=l.sourceRect[2]*l.scale,h=l.sourceRect[3]*l.scale;
        const content=region(assetId,b.atlasSize[0],b.atlasSize[1],l.sourceRect,w,h);
        const open: VisualContent=l.id==='roof'?{kind:'composite',width:w,height:h,children:[]} : l.id==='front'?{kind:'composite',width:w,height:h,children:[{content,matrix:[1,0,0,1,0,0],opacity:.22}]}:content;
        return {id:l.id,boneId:l.id,content,attachments:{closed:content,open},attachmentFrameMode:'preserve' as const,naturalWidth:w,naturalHeight:h,localX:l.position[0]+w/2,localY:l.position[1]+h/2,zOffset:i*100};
      })};
    finish(p,t,['closed','open'].map(name=>({id:`${id}__${name}`,templateId:id,name,label:name==='open'?'Интерьер · крыша снята':'Крыша и стены',skeletonFamily:'custom_2d_v1',durationMs:1000,fps:24,loops:true,layers:[{mask:'full_body',tracks:[]}],attachments:b.layers.map(l=>({boneId:l.id,keyframes:[{timeMs:0,name}]}))})));
  }
  addSettlementMechanisms(p,images[mechanisms.file]);
}
export function addSettlementMechanisms(p: Project, uri: string) {
  const assetId='settlement_workshop_parts';
  p.assets ??= {};
  p.assets[assetId] ??= {id:assetId,name:'Механизмы поселения',mimeType:'image/png',width:1536,height:1024,dataUri:uri};
  const bone=(id:string,parentId:string|null,tx=0,ty=0,scaleY=1)=>({id,name:id,parentId,length:0,restPose:{...rest,tx,ty,scaleY}});
  const part=(id:string,rect:number[],width:number,ground=true)=>{
    const h=rect[3]*width/rect[2];
    return {id,boneId:id,content:region(assetId,1536,1024,rect,width,h),naturalWidth:width,naturalHeight:h,localX:0,localY:ground?-h/2:0,zOffset:id==='base'?0:10};
  };
  const q=mechanisms.quern,o=mechanisms.oven;
  const quernId='settlement_quern_mechanism';
  const rotor=part('rotor',q.rotorRect,q.rotorWidth,false);
  rotor.naturalHeight=q.rotorWidth;
  rotor.content=region(assetId,1536,1024,q.rotorRect,q.rotorWidth,q.rotorWidth);
  const qt:Template={...tokenTemplate(),id:quernId,name:'Жернов · отдельный механизм',description:'Основание и верхний камень раздельно; вращение выполняется до проекции плоскости. Не накладывать на старый запечённый жернов.',skeletonFamily:'custom_2d_v1',rigFamilyId:undefined,entityTypes:['static_object'],slots:[],previewWidth:500,previewHeight:400,bones:[bone('root',null),bone('base','root'),bone('plane','root',q.rotorOffset[0],q.rotorOffset[1],q.planeScaleY),bone('rotor','plane')],boneParts:[part('base',q.baseRect,q.worldWidth),rotor]};
  finish(p,qt,['idle','running'].map(name=>({id:`${quernId}__${name}`,templateId:quernId,name,label:name==='idle'?'Остановлен':'Помол',skeletonFamily:'custom_2d_v1',durationMs:q.durationMs,fps:24,loops:true,layers:[{mask:'full_body',tracks:name==='idle'?[]:[{boneId:'rotor',rotationMode:'unwrapped',keyframes:[{timeMs:0,easing:'linear',transform:rest},{timeMs:q.durationMs,easing:'linear',transform:{...rest,rotation:360}}]}]}]})));
  const ovenId='settlement_oven_mechanism';
  const flames=Object.fromEntries(o.flameRects.map((r,i)=>[String(i),region(assetId,1536,1024,r,o.fireWidth,r[3]*o.fireWidth/r[2])]));
  const fh=o.flameRects[0][3]*o.fireWidth/o.flameRects[0][2];
  flames.off={kind:'composite',width:o.fireWidth,height:fh,children:[]};
  const ot:Template={...tokenTemplate(),id:ovenId,name:'Печь · отдельное пламя',description:'Отдельная пустая печь и сменные кадры огня. Не накладывать вторую печь на старый базовый рисунок.',skeletonFamily:'custom_2d_v1',rigFamilyId:undefined,entityTypes:['static_object'],slots:[],previewWidth:600,previewHeight:500,bones:[bone('root',null),bone('oven','root'),bone('flame','root',...o.fireOffset as [number,number])],boneParts:[part('oven',o.sourceRect,o.worldWidth),{id:'flame',boneId:'flame',content:flames.off,attachments:flames,attachmentFrameMode:'preserve',naturalWidth:o.fireWidth,naturalHeight:fh,localX:0,localY:-fh/2,zOffset:10}]};
  finish(p,ot,['idle','running'].map(name=>({id:`${ovenId}__${name}`,templateId:ovenId,name,label:name==='idle'?'Погашена':'Топится',skeletonFamily:'custom_2d_v1',durationMs:o.durationMs,fps:15,loops:true,layers:[{mask:'full_body',tracks:[]}],attachments:[{boneId:'flame',keyframes:name==='idle'?[{timeMs:0,name:'off'}]:o.flameRects.map((_,i)=>({timeMs:i*o.durationMs/3,name:String(i)}))}]})));
}
export async function loadSettlementLayers() {
  const files=[...layers.buildings.map(b=>b.file),mechanisms.file];
  const pairs=await Promise.all(files.map(async file=>{
    const response=await fetch(`${import.meta.env.BASE_URL}asset-packs/settlement-buildings-v1/${file}`);
    if(!response.ok)throw new Error(`Не удалось загрузить ${file}`);
    const blob=await response.blob();
    const uri=await new Promise<string>((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result));r.onerror=()=>reject(new Error(file));r.readAsDataURL(blob);});
    return [file,uri] as const;
  }));
  return (p:Project)=>addSettlementLayers(p,Object.fromEntries(pairs));
}
