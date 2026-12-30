// @vitest-environment jsdom
// Opt-in native export for a supplied artist project; normal tests write nothing.
import {it,expect} from 'vitest';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {Resvg} from '@resvg/resvg-js';
import {ProjectSchema} from '../src/domain/schema';
import {evaluateExportScene,exportCamera,composeFrameSvg} from '../src/lib/exportFrames';
import {setVisualResources} from '../src/lib/visualContent';
import {createSvgAssetRegistry} from '../src/lib/visualRenderer';
import {tokenTemplate,tokenEntity,tokenItems,tokenClips,tokenPreviewAssets} from '../src/data/chibiTokenPack';
import type {Project} from '../src/domain/types';

it.skipIf(!process.env.NATIVE_PROJECT_REVIEW)('exports the supplied native authoring project for visual inspection',()=>{
 let p=ProjectSchema.parse(JSON.parse(readFileSync(process.env.NATIVE_PROJECT_REVIEW!,'utf8'))) as Project;
 if(process.env.NATIVE_REFRESH_CHIBI){
  const skin=Number(p.templates.find(t=>t.skeletonFamily==='chibi_token_v1')?.id.split('_').at(-1)??0);
  const t=tokenTemplate(skin),custom=p.items.filter(i=>i.id==='wooden_mug_fit');
  p.templates=[t,...p.templates.filter(t=>t.id==='mug-scale-board')];
  p.entities=p.entities.map(old=>{
   if(old.entityType!=='character')return old;
   const selected=Object.fromEntries(old.slots.filter(s=>s.itemId?.startsWith('token_item_')).map(s=>[s.slotId,s.itemId!.slice('token_item_'.length)]));
   const e=tokenEntity(old.name,skin,selected,'idle');e.id=old.id;e.templateId=t.id;
   e.appearance={...e.appearance!,tokenAge:old.appearance!.tokenAge,view:old.appearance!.view,projection:'authored'};
   e.activeAnimationClipId=t.id+'__idle';
   for(const s of e.slots){if(s.slotId==='token_main')s.itemId='wooden_mug_fit';if(['token_off','token_station','token_support'].includes(s.slotId))s.itemId=null;}
   return e;
  });
  const ids=new Set(p.entities.flatMap(e=>e.slots.map(s=>s.itemId)));
  p.items=[...tokenItems().filter(i=>ids.has(i.id)),...custom];p.animationClips=tokenClips(t.id).filter(c=>c.id===t.id+'__idle');
  const needed=new Set<string>();
  const collect=(v:unknown)=>{if(!v||typeof v!=='object')return;if(Array.isArray(v)){v.forEach(collect);return;}const o=v as Record<string,unknown>;if(o.kind==='raster')needed.add(o.assetId as string);for(const[k,x]of Object.entries(o))if(k!=='assets')collect(x);};collect(p);
  const current=tokenPreviewAssets();
  for(const id of needed){const a=current[id];if(!a)continue;const start=a.dataUri.indexOf('asset-packs/');if(start>=0)a.dataUri='data:image/png;base64,'+readFileSync(resolve('public',a.dataUri.slice(start))).toString('base64');p.assets![id]=a;}
  p.assets=Object.fromEntries(Object.entries(p.assets??{}).filter(([id])=>needed.has(id)));
  p=ProjectSchema.parse(p) as Project;writeFileSync(process.env.NATIVE_PROJECT_REVIEW!,JSON.stringify(p));
 }
 const out=resolve(process.env.NATIVE_PROJECT_REVIEW_OUT!);mkdirSync(out,{recursive:true});
 const resources={assets:p.assets??{},documents:p.spriteDocuments??[]};setVisualResources(resources);
 const wanted=process.env.NATIVE_PROJECT_REVIEW_ENTITIES?.split(',');
 const entities=p.entities.filter(e=>!wanted||wanted.includes(e.id));expect(entities.length).toBeGreaterThan(0);
 const diagnostics=[];
 for(const e of entities){
  const t=p.templates.find(t=>t.id===e.templateId)!;
  const clip=p.animationClips.find(c=>c.id===e.activeAnimationClipId)??null;
  const scene=evaluateExportScene(e,t,p.animationClips,p.items,p.itemFitProfiles,{key:'authoring',clip,frame:0,timeMs:0},undefined,resources);
  const size=Number(process.env.NATIVE_REVIEW_SIZE??512);
  const camera=exportCamera([scene],Number(process.env.NATIVE_REVIEW_PADDING??.08)),reg=createSvgAssetRegistry('authoring-'+e.id);
  const art=composeFrameSvg(scene,camera,size,reg);
  const record={id:e.id,camera,visuals:scene.visuals.filter(v=>v.itemId==='wooden_mug_fit'||v.sourceKind==='bone-part').map(v=>({id:v.id,matrix:v.worldMatrix,bounds:v.worldBounds}))};
  writeFileSync(resolve(out,e.id+'.placement.json'),JSON.stringify(record,null,2));
  expect([camera.x,camera.y,camera.size].every(Number.isFinite)).toBe(true);expect(camera.size).toBeGreaterThan(0);
  const background=process.env.NATIVE_REVIEW_TRANSPARENT?'':'<rect width="100%" height="100%" fill="#344037"/>';
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">${background}${reg.definitions()}${art}</svg>`;
  writeFileSync(resolve(out,e.id+'.svg'),svg);
  writeFileSync(resolve(out,e.id+'.png'),new Resvg(svg).render().asPng());
  diagnostics.push(record);
 }
 writeFileSync(resolve(out,'placement.json'),JSON.stringify(diagnostics,null,2));
},120000);
