// @vitest-environment jsdom
import {it,expect} from 'vitest';
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {Resvg} from '@resvg/resvg-js';
import {CHIBI_FARM,FARM_ACTION_LABELS,farmPreviewAssets,farmTemplate,farmClips,farmEntity,addChibiFarm} from '../src/data/chibiFarm';
import {wolfTemplate,wolfClips,wolfEntity,wolfPreviewAssets} from '../src/data/chibiWolves';
import {tokenEntity,tokenTemplate,tokenClips,tokenItems,tokenPreviewAssets} from '../src/data/chibiTokenPack';
import {useStore} from '../src/store';
import {ProjectSchema} from '../src/domain/schema';
import {getClipsForTemplate} from '../src/lib/animationCompatibility';
import {evaluateExportScene,composeFrameSvg,exportFramePlan} from '../src/lib/exportFrames';
import {setVisualResources} from '../src/lib/visualContent';
import {createSvgAssetRegistry} from '../src/lib/visualRenderer';
import {buildAnimationReview} from '../src/lib/animationReview';
import {XRAY_UNSUPPORTED} from '../src/lib/animationXRay';
import type {Template,Entity,AnimationClip,VisualAsset} from '../src/domain/types';

const engine='C:/theend/engine';
function nativeProject(beast?:string|string[]){
 const p=structuredClone(useStore.getState().project);Object.assign(p,{assets:{},templates:[],entities:[],animationClips:[],items:[],stateMachines:[],itemFitProfiles:[],spriteDocuments:[]});
 const ids=Array.isArray(beast)?beast:beast?[beast]:undefined;
 const assets=ids?Object.assign({},...ids.map(id=>farmPreviewAssets(id))):farmPreviewAssets();
 for(const a of Object.values(assets))a.dataUri='data:image/png;base64,'+readFileSync(resolve('public/asset-packs/chibi-farm-v1/frames',a.dataUri.split('/').at(-1)!)).toString('base64');
 if(ids)for(const id of ids)addChibiFarm(p,assets,id);else addChibiFarm(p,assets);p.activeEntityId=p.entities[0]?.id;return p;
}

it.skipIf(!process.env.FARM_REVIEW)('exports selected farm animals through native Composer',()=>{
 const ids=process.env.FARM_REVIEW_SPECIES?.split(',').filter(Boolean);
 if(ids)for(const id of ids)expect(CHIBI_FARM.species.some(s=>s.id===id)).toBe(true);
 const p=nativeProject(ids),out=resolve(process.env.FARM_REVIEW_OUT||resolve(engine,'art-reviews/farm-pilot'));mkdirSync(out,{recursive:true});
 p.name='THE END · Домашние животные · проверка';ProjectSchema.parse(p);
 writeFileSync(resolve(out,'asset-composer-project.json'),JSON.stringify(p));
 setVisualResources({assets:p.assets!,documents:[]});
 for(const s of CHIBI_FARM.species.filter(s=>!ids||ids.includes(s.id))){
  const t=farmTemplate(s.id),clips=farmClips(s.id),unit=100/s.pixelsPerMetre;
  for(const c of clips){
  const action=c.id.split('__').at(-1)!;
  if(['attack','guard','hurt'].includes(action))expect(()=>buildAnimationReview({entity:farmEntity(s.id,action),template:t,clips,clip:c,items:[]})).toThrow(XRAY_UNSUPPORTED);
  writeFileSync(resolve(out,s.id+'-'+action+'-review.json'),JSON.stringify({species:s.id,action,fps:c.fps,durationMs:c.durationMs,loop:c.loops,profiles:['right','left'],xray:{supported:false,reason:'Full painted cels contain one root bone; anatomical rig colors, depth and skeleton review are unsupported by the shared buildAnimationReview.'}},null,2));
  for(const view of ['right','left'] as const){
   const reg=createSvgAssetRegistry('farm-'+s.id+view);let art='';
   for(let i=0;i<8;i++){
    const scene=evaluateExportScene(farmEntity(s.id,action,view),t,clips,[],[],{key:'review',clip:c,frame:i,timeMs:i*1000/c.fps+.01});
    art+=`<g transform="translate(${i%4*256} ${Math.floor(i/4)*256})">${composeFrameSvg(scene,{x:-256*unit,y:-336*unit,size:512*unit},256,reg)}<text x="8" y="245" fill="white" font-size="13">${s.id} · ${i+1} · ${view}</text></g>`;
   }
   writeFileSync(resolve(out,s.id+'-'+action+'-'+view+'-review.png'),new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="512"><rect width="100%" height="100%" fill="#344037"/>${reg.definitions()}${art}</svg>`).render().asPng());
  }
  }
 }
},120000);

it('holds the death pose and exports the last three cels without movement',()=>{
 expect(CHIBI_FARM.animations.filter(a=>a.action==='death')).toHaveLength(CHIBI_FARM.species.length);
 for(const s of CHIBI_FARM.species){
  const c=farmClips(s.id).find(c=>c.id.endsWith('__death'))!;
  expect(c.loops).toBe(false);expect(c.fps).toBe(10);expect(c.durationMs).toBe(800);
  for(const direction of ['right','left']){
   const bytes=(i:number)=>readFileSync(resolve('public/asset-packs/chibi-farm-v1/frames',s.id+'_death-'+direction+'-'+i+'.png'));
   const held=bytes(5);expect(bytes(6).equals(held)).toBe(true);expect(bytes(7).equals(held)).toBe(true);
  }
 }
});
it('keeps native frame timing, stable placement, one mirror and all registered actions selectable',()=>{
 const p=nativeProject(),resources={assets:p.assets!,documents:[]};setVisualResources(resources);ProjectSchema.parse(p);
 for(const species of CHIBI_FARM.species){
  const t=farmTemplate(species.id),clips=farmClips(species.id);expect(getClipsForTemplate(t,p.animationClips)).toHaveLength(clips.length);
  for(const c of clips){
   const action=c.id.split('__').at(-1)!,a=CHIBI_FARM.animations.find(a=>a.beast===species.id&&a.action===action)!;
   expect(c.label).toBeTruthy();
   expect(a.pixelsPerMetre).toBe(species.pixelsPerMetre);expect(exportFramePlan(farmEntity(species.id,action),t,clips,[c.id])).toHaveLength(8);
   const render=(i:number,view:'right'|'left'='right')=>evaluateExportScene(farmEntity(species.id,action,view),t,clips,[],[],{key:'test',clip:c,frame:i,timeMs:i*1000/c.fps+.01},undefined,resources);
   for(let i=0;i<8;i++){const r=render(i),l=render(i,'left');expect(r.visuals).toHaveLength(1);expect(r.visuals[0].content).toEqual({kind:'raster',assetId:species.id+'_'+action+'_'+i});expect(l.visuals[0].content).toEqual(r.visuals[0].content);expect(r.visuals[0].worldMatrix[0]).toBe(1);expect(l.visuals[0].worldMatrix[0]).toBe(-1);}
   expect(render(8).visuals[0].content).toEqual({kind:'raster',assetId:species.id+'_'+action+'_'+(c.loops?0:7)});
   if(action==='death')expect(render(80).visuals[0].content).toEqual({kind:'raster',assetId:species.id+'_'+action+'_7'});
  }
 }
 const t=p.templates[0];t.boneParts![0].localX=17;const count=p.entities.length;addChibiFarm(p,farmPreviewAssets());expect(p.entities).toHaveLength(count);expect(t.boneParts![0].localX).toBe(17);
});

