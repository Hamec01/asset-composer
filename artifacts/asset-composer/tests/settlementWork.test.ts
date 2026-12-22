// @vitest-environment jsdom
import {it,expect} from 'vitest';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {Resvg} from '@resvg/resvg-js';
import {useStore} from '../src/store';
import {ProjectSchema} from '../src/domain/schema';
import {addSettlementBuildings,SETTLEMENT_BUILDINGS} from '../src/data/settlementBuildings';
import {addSettlementWork,SETTLEMENT_WORK} from '../src/data/settlementWork';
import {evaluateExportScene,composeFrameSvg} from '../src/lib/exportFrames';
import {createSvgAssetRegistry} from '../src/lib/visualRenderer';

function project(real=false){
  useStore.getState().newProject();
  const p=structuredClone(useStore.getState().project);
  const uri=(file:string)=>real?'data:image/png;base64,'+readFileSync('public/asset-packs/settlement-buildings-v1/'+file).toString('base64'):'data:image/png;base64,AA==';
  addSettlementBuildings(p,Object.fromEntries(SETTLEMENT_BUILDINGS.map(b=>[b.id,uri(b.file)])));
  const images=Object.fromEntries(SETTLEMENT_WORK.map(m=>[m.buildingId,uri(m.file)]));
  addSettlementWork(p,images);
  return {p,images};
}
it('preserves user edits, static building states and working compositions through save/load',()=>{
  const {p,images}=project(),counts=[p.entities.length,p.templates.length,p.animationClips.length];
  const id='settlement_blacksmith_house_work';
  p.templates.find(t=>t.id===id)!.name='Мои меха';
  addSettlementWork(p,images);
  expect([p.entities.length,p.templates.length,p.animationClips.length]).toEqual(counts);
  expect(p.templates.find(t=>t.id===id)!.name).toBe('Мои меха');
  expect(ProjectSchema.safeParse(p).success).toBe(true);
  const restored=ProjectSchema.parse(JSON.parse(JSON.stringify(p)));
  expect(restored.templates.find(t=>t.id===id)!.name).toBe('Мои меха');
  for(const m of SETTLEMENT_WORK) expect(p.animationClips.filter(c=>c.templateId===`settlement_${m.buildingId}`)).toHaveLength(5);
});
it('keeps the building fixed while each work module changes and idle stays still',()=>{
  const {p}=project();
  for(const m of SETTLEMENT_WORK){
    const id=`settlement_${m.buildingId}_work`,e=p.entities.find(e=>e.id===id)!,t=p.templates.find(t=>t.id===id)!;
    const scene=(name:string,timeMs:number)=>{
      const clip=p.animationClips.find(c=>c.templateId===id&&c.name===name)!;
      return evaluateExportScene(e,t,p.animationClips,[],[],{key:id,clip,frame:0,timeMs},undefined,{assets:p.assets!,documents:[]});
    };
    const first=scene('working',0),next=scene('working',m.durationMs*.4);
    const building=(s:typeof first)=>s.visuals.find(v=>v.boneId==='root')!;
    const mechanism=(s:typeof first)=>s.visuals.find(v=>v.boneId==='mechanism')!;
    expect(building(first)).toEqual(building(next));
    expect(mechanism(first).content).not.toEqual(mechanism(next).content);
    expect(mechanism(first).worldMatrix).toEqual(mechanism(next).worldMatrix);
    expect(scene('idle',0)).toEqual(scene('idle',m.durationMs*.6));
  }
});
it.skipIf(!process.env.SETTLEMENT_WORK_REVIEW)('exports real working compositions through the editor evaluator',()=>{
  const {p}=project(true),out=process.env.SETTLEMENT_WORK_REVIEW!;
  mkdirSync(out,{recursive:true});
  const reg=createSvgAssetRegistry('settlement-work'),cells:string[]=[];
  for(const [row,m] of SETTLEMENT_WORK.entries()){
    const id=`settlement_${m.buildingId}_work`,e=p.entities.find(e=>e.id===id)!,t=p.templates.find(t=>t.id===id)!;
    for(let col=0;col<6;col++){
      const clip=p.animationClips.find(c=>c.templateId===id&&c.name===(col===0?'idle':'working'))!;
      const timeMs=col===0?0:(col-1)*m.durationMs/5;
      const scene=evaluateExportScene(e,t,p.animationClips,[],[],{key:id,clip,frame:0,timeMs},undefined,{assets:p.assets!,documents:[]});
      const svg=composeFrameSvg(scene,{x:-1100,y:-2100,size:2500},340,reg);
      cells.push(`<g transform="translate(${col*340} ${row*365})">${svg}<text x="8" y="355" fill="white" font-size="14">${m.buildingId} ${col===0?'idle':timeMs+'ms'}</text></g>`);
    }
  }
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="2040" height="2190">${reg.definitions()}<rect width="2040" height="2190" fill="#30383b"/>${cells.join('')}</svg>`;
  writeFileSync(out+'/editor-work-review.png',new Resvg(svg).render().asPng());
},60000);
