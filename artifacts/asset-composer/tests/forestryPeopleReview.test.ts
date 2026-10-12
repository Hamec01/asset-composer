// @vitest-environment jsdom
import {it} from 'vitest';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {Resvg} from '@resvg/resvg-js';
import {useStore} from '../src/store';
import {addForestryPeople,FORESTRY_ROLES} from '../src/data/forestryPeople';
import {tokenPreviewAssets} from '../src/data/chibiTokenPack';
import {evaluateExportScene,composeFrameSvg,exportCamera} from '../src/lib/exportFrames';
import {createSvgAssetRegistry} from '../src/lib/visualRenderer';

it.skipIf(!process.env.FORESTRY_REVIEW)('renders dressed forestry presets in both directions',()=>{
  useStore.getState().newProject();const p=structuredClone(useStore.getState().project);
  const png=(file:string)=>'data:image/png;base64,'+readFileSync(file).toString('base64');
  const assets=tokenPreviewAssets();
  for(const a of Object.values(assets))a.dataUri=png('public/'+a.dataUri.replace(/^\//,''));
  addForestryPeople(p,{clothing:png('public/asset-packs/forestry-buildings-v1/clothing-token-v2.png'),tools:png('public/asset-packs/forestry-buildings-v1/tools.png'),materials:png('public/asset-packs/forestry-buildings-v1/materials.png')},assets);
  // Equipment is explicitly applied for this review, never by character generation.
  for(const [key,,,tool,action] of FORESTRY_ROLES){
    const e=p.entities.find(e=>e.id===`forestry_worker_${key}`)!;
    e.slots.find(s=>s.slotId==='token_torso')!.itemId=`forestry_item_${key}`;
    e.slots.find(s=>s.slotId==='token_main')!.itemId=({staff:'token_item_work_tools_17',saplings:'token_item_work_stations_13'} as Record<string,string>)[tool]??`forestry_item_${tool}`;
    e.activeAnimationClipId=p.animationClips.find(c=>c.templateId===e.templateId&&c.name===action)!.id;
  }
  const registry=createSvgAssetRegistry('forestry'),cells:string[]=[];
  for(const [i,[key,name]] of FORESTRY_ROLES.entries())for(const [row,view] of (['right','left'] as const).entries()){
    const e=p.entities.find(e=>e.id===`forestry_worker_${key}`)!,t=p.templates.find(t=>t.id===e.templateId)!;
    const clip=p.animationClips.find(c=>c.id===e.activeAnimationClipId)!;
    for(let frame=0;frame<3;frame++){
      const scene=evaluateExportScene({...e,appearance:{...e.appearance!,view}},t,p.animationClips,p.items,[],{key,clip,frame,timeMs:frame*clip.durationMs/3},undefined,{assets:p.assets!,documents:[]});
      cells.push(`<g transform="translate(${(i%3)*720+frame*240} ${(Math.floor(i/3)*2+row)*280})">${composeFrameSvg(scene,{x:-160,y:-260,size:330},240,registry)}<text x="10" y="265" fill="white" font-size="13">${name} · ${view} · ${frame}</text></g>`);
    }
  }
  mkdirSync(process.env.FORESTRY_REVIEW!,{recursive:true});
  writeFileSync(`${process.env.FORESTRY_REVIEW}/roles-review.png`,new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="2160" height="1120">${registry.definitions()}<rect width="2160" height="1120" fill="#272b2c"/>${cells.join('')}</svg>`).render().asPng());
  for(const key of ['paired_saw','paired_log_carry']){
    const e=p.entities.find(e=>e.id===`forestry_${key}`)!,t=p.templates.find(t=>t.id===e.templateId)!,clip=p.animationClips.find(c=>c.templateId===t.id)!;
    const scenes=[0,.25,.5,.75].map(f=>evaluateExportScene(e,t,p.animationClips,[],[],{key,clip,frame:0,timeMs:f*clip.durationMs},undefined,{assets:p.assets!,documents:[]}));
    const camera=exportCamera(scenes,.05),reg=createSvgAssetRegistry(key);
    const panels=scenes.map((s,i)=>`<g transform="translate(${i*400} 0)">${composeFrameSvg(s,camera,400,reg)}</g>`).join('');
    writeFileSync(`${process.env.FORESTRY_REVIEW}/${key}-review.png`,new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="400">${reg.definitions()}<rect width="1600" height="400" fill="#272b2c"/>${panels}</svg>`).render().asPng());
  }
},60000);
