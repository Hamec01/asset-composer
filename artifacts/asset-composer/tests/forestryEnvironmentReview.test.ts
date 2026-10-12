// @vitest-environment jsdom
import {it,expect} from 'vitest';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {Resvg} from '@resvg/resvg-js';
import {useStore} from '../src/store';
import {addForestryMachinery} from '../src/data/forestryMachinery';
import {addForestryExtras} from '../src/data/forestryExtras';
import {addForestrySites,FORESTRY_SITES} from '../src/data/forestrySites';
import {evaluateExportScene,composeFrameSvg,exportCamera} from '../src/lib/exportFrames';
import {createSvgAssetRegistry} from '../src/lib/visualRenderer';

it.skipIf(!process.env.FORESTRY_REVIEW)('renders machinery and cargo through the actual export renderer',()=>{
  useStore.getState().newProject();const p=structuredClone(useStore.getState().project);
  const png=(file:string)=>'data:image/png;base64,'+readFileSync(`public/asset-packs/forestry-buildings-v1/${file}.png`).toString('base64');
  addForestryMachinery(p,png('machinery'));
  addForestryExtras(p,Object.fromEntries(['materials','progress','smoke','transport-v2','expansion','oak-lifecycle','pine-lifecycle','birch-lifecycle'].map(key=>[key,png(key)])));
  addForestrySites(p);
  const rows=[['sawmill_mechanism','process_log'],['hand_cart','logs'],['drag_sled','planks'],['log_cart','branches'],['heavy_log_cart','charcoal']];
  mkdirSync(process.env.FORESTRY_REVIEW!,{recursive:true});
  for(const site of FORESTRY_SITES){
    const e=p.entities.find(e=>e.id===`forestry_${site.key}`)!,t=p.templates.find(t=>t.id===e.templateId)!;
    const scene=evaluateExportScene(e,t,[],[],[],{key:site.key,clip:null,frame:0,timeMs:0},undefined,{assets:p.assets!,documents:[]});
    const registry=createSvgAssetRegistry(site.key),camera=exportCamera([scene],.12);
    expect(camera.size).toBeGreaterThan(0);
    expect([camera.x,camera.y,camera.size].every(Number.isFinite)).toBe(true);
    const body=composeFrameSvg(scene,camera,800);
    const svg=body.replace('>',`>${registry.definitions()}`);
    writeFileSync(`${process.env.FORESTRY_REVIEW}/${site.key}-review.svg`,svg);
    writeFileSync(`${process.env.FORESTRY_REVIEW}/${site.key}-review.png`,new Resvg(svg,{background:'#292c32'}).render().asPng());
  }
  for(const [key,state] of rows){
    const e=p.entities.find(e=>e.id===`forestry_${key}`)!,t=p.templates.find(t=>t.id===e.templateId)!;
    const clip=p.animationClips.find(c=>c.id===`${e.id}__${state}`)!;
    const scenes=[0,.0625,.375,.8125].map(f=>evaluateExportScene(e,t,p.animationClips,[],[],{key,clip,frame:0,timeMs:f*clip.durationMs},undefined,{assets:p.assets!,documents:[]}));
    const registry=createSvgAssetRegistry(key),camera=exportCamera(scenes,.12);
    const cells=scenes.map((s,i)=>`<g transform="translate(${i*400} 0)">${composeFrameSvg(s,camera,400,registry)}</g>`).join('');
    writeFileSync(`${process.env.FORESTRY_REVIEW}/${key}-review.png`,new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="400">${registry.definitions()}<rect width="1600" height="400" fill="#292c32"/>${cells}</svg>`).render().asPng());
  }
},60000);
