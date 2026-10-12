// @vitest-environment jsdom
import {it,expect} from 'vitest';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {Resvg} from '@resvg/resvg-js';
import {useStore} from '../src/store';
import {ProjectSchema} from '../src/domain/schema';
import {addSettlementBuildings,SETTLEMENT_BUILDINGS} from '../src/data/settlementBuildings';
import {tokenTemplate,tokenEntity,tokenPreviewAssets,tokenItems} from '../src/data/chibiTokenPack';
import {evaluateExportScene,composeFrameSvg} from '../src/lib/exportFrames';
import {createSvgAssetRegistry} from '../src/lib/visualRenderer';

it('registers all building states without duplicate objects or overwriting user edits',()=>{
  useStore.getState().newProject();const p=structuredClone(useStore.getState().project);
  const images=Object.fromEntries(SETTLEMENT_BUILDINGS.map(b=>[b.id,'data:image/png;base64,AA==']));
  addSettlementBuildings(p,images);
  const counts=[p.entities.length,p.templates.length,p.animationClips.length];
  p.templates.find(t=>t.id==='settlement_tannery')!.name='Моя кожевня';
  addSettlementBuildings(p,images);
  expect([p.entities.length,p.templates.length,p.animationClips.length]).toEqual(counts);
  expect(p.templates.find(t=>t.id==='settlement_tannery')!.name).toBe('Моя кожевня');
  expect(ProjectSchema.safeParse(p).success).toBe(true);
  const restored=ProjectSchema.parse(JSON.parse(JSON.stringify(p)));
  addSettlementBuildings(restored,images);
  expect(restored.entities.map(e=>e.id)).toEqual(p.entities.map(e=>e.id));
  for(const b of SETTLEMENT_BUILDINGS){
    const e=p.entities.find(e=>e.id===`settlement_${b.id}`)!,t=p.templates.find(t=>t.id===e.templateId)!;
    const clips=p.animationClips.filter(c=>c.templateId===t.id);
    expect(clips).toHaveLength(5);
    for(const clip of clips){
      const scene=evaluateExportScene(e,t,p.animationClips,[],[],{key:b.id,clip,frame:0,timeMs:0},undefined,{assets:p.assets!,documents:[]});
      expect(scene.visuals).toHaveLength(1);
      expect(scene.visuals[0].worldBounds.maxY).toBeCloseTo(0);
      expect(scene.visuals[0].worldBounds.maxX-scene.visuals[0].worldBounds.minX).toBe(600*b.scale);
    }
    for(const [x,y,w,h] of b.frames){expect(x).toBeGreaterThanOrEqual(0);expect(y).toBeGreaterThanOrEqual(0);expect(x+w).toBeLessThanOrEqual(1536);expect(y+h).toBeLessThanOrEqual(1024);}
  }
});

it.skipIf(!process.env.SETTLEMENT_REVIEW)('renders each state with adult scale reference',()=>{
  useStore.getState().newProject();const p=structuredClone(useStore.getState().project);
  const png=(file:string)=>'data:image/png;base64,'+readFileSync(file).toString('base64');
  const assets=tokenPreviewAssets();for(const a of Object.values(assets))a.dataUri=png('public/'+a.dataUri.replace(/^\//,''));
  addSettlementBuildings(p,Object.fromEntries(SETTLEMENT_BUILDINGS.map(b=>[b.id,png('public/asset-packs/settlement-buildings-v1/'+b.file)])));
  const reg=createSvgAssetRegistry('settlement'),cells:string[]=[];
  for(const [row,b] of SETTLEMENT_BUILDINGS.entries()){
    const e=p.entities.find(e=>e.id===`settlement_${b.id}`)!,t=p.templates.find(t=>t.id===e.templateId)!;
    const camera={x:-310*b.scale,y:-565*b.scale,size:640*b.scale};
    const actor=evaluateExportScene(tokenEntity('Взрослый',0,{}),tokenTemplate(),[],tokenItems(),[],{key:'adult',clip:null,frame:0,timeMs:0},undefined,{assets,documents:[]});
    actor.visuals.forEach(v=>{v.worldMatrix[4]-=255*b.scale;});
    p.animationClips.filter(c=>c.templateId===t.id).forEach((clip,col)=>{
      const scene=evaluateExportScene(e,t,p.animationClips,[],[],{key:b.id,clip,frame:0,timeMs:0},undefined,{assets:p.assets!,documents:[]});
      scene.visuals.push(...actor.visuals);
      cells.push(`<g transform="translate(${col*350} ${row*390})">${composeFrameSvg(scene,camera,350,reg)}<text x="8" y="373" fill="white" font-size="15">${b.name} · ${clip.label}</text></g>`);
    });
  }
  mkdirSync(process.env.SETTLEMENT_REVIEW!,{recursive:true});
  const reviewHeight=SETTLEMENT_BUILDINGS.length*390;
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1750" height="${reviewHeight}">${reg.definitions()}<rect width="1750" height="${reviewHeight}" fill="#30383b"/>${cells.join('')}</svg>`;
  writeFileSync(process.env.SETTLEMENT_REVIEW+'/buildings-review.png',new Resvg(svg).render().asPng());
},60000);
