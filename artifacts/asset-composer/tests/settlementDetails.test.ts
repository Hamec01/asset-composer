// @vitest-environment jsdom
import { it, expect } from 'vitest';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { Resvg } from '@resvg/resvg-js';
import { useStore } from '../src/store';
import { ProjectSchema } from '../src/domain/schema';
import { addSettlementLayers } from '../src/data/settlementLayers';
import { addSettlementUpgrades } from '../src/data/settlementUpgrades';
import { SETTLEMENT_EQUIPMENT } from '../src/data/settlementEquipment';
import layers from '../public/asset-packs/settlement-buildings-v1/layers.json';
import upgrades from '../public/asset-packs/settlement-buildings-v1/upgrades.json';
import { tokenTemplate, tokenEntity, tokenPreviewAssets, tokenItems, tokenClips } from '../src/data/chibiTokenPack';
import { evaluateExportScene, composeFrameSvg, exportCamera } from '../src/lib/exportFrames';
import { createSvgAssetRegistry } from '../src/lib/visualRenderer';

function project(real=false) {
  useStore.getState().newProject();
  const p=structuredClone(useStore.getState().project);
  const uri=(file:string)=>real?'data:image/png;base64,'+readFileSync('public/asset-packs/settlement-buildings-v1/'+file).toString('base64'):'data:image/png;base64,AA==';
  const images=Object.fromEntries([...layers.buildings.map(b=>b.file),'workshop_parts.png'].map(file=>[file,uri(file)]));
  addSettlementLayers(p,images);
  addSettlementUpgrades(p,Object.fromEntries([...new Set(upgrades.items.map(i=>i.atlas))].map(a=>[a,uri(a+'.png')])));
  return {p,images};
}
it('preserves layers/equipment through save and reimport; each measured grip maps to its bone origin',()=>{
  const {p,images}=project();
  expect(SETTLEMENT_EQUIPMENT).toHaveLength(6);
  expect(p.items.some(i=>i.id==='settlement_item_wooden_ard')).toBe(false);
  const first=p.templates.find(t=>t.id==='settlement_great_lodge_layered')!;
  first.boneParts![0].localX=123;
  const restored=ProjectSchema.parse(JSON.parse(JSON.stringify(p)));
  const counts=[restored.entities.length,restored.items.length,restored.animationClips.length];
  addSettlementLayers(restored,images);
  expect([restored.entities.length,restored.items.length,restored.animationClips.length]).toEqual(counts);
  expect(restored.templates.find(t=>t.id===first.id)!.boneParts![0].localX).toBe(123);
  for(const binding of SETTLEMENT_EQUIPMENT){
    const source=upgrades.items.find(i=>i.id===binding.assetId)!;
    const part=p.items.find(i=>i.id===`settlement_item_${binding.id}`)!.parts![0];
    const s=binding.length/Math.max(source.sourceRect[2],source.sourceRect[3]);
    const angle=binding.rotation*Math.PI/180;
    const gx=binding.grip[0]*s,gy=binding.grip[1]*s;
    expect(gx*Math.cos(angle)-gy*Math.sin(angle)+part.localTransform.x).toBeCloseTo(0);
    expect(gx*Math.sin(angle)+gy*Math.cos(angle)+part.localTransform.y).toBeCloseTo(0);
    expect(part.boneId).toBe('token_weapon');
  }
});
it('opens actual roof layer, rotates quern before projection and switches independent fire frames',()=>{
  const {p}=project();
  const evaluate=(id:string,name:string,timeMs:number)=>{
    const e=p.entities.find(e=>e.id===id)!;
    const t=p.templates.find(t=>t.id===e.templateId)!;
    const c=p.animationClips.find(c=>c.templateId===t.id&&c.name===name)!;
    return evaluateExportScene(e,t,p.animationClips,p.items,[],{key:name,clip:c,frame:0,timeMs},undefined,{assets:p.assets!,documents:[]});
  };
  for(const b of layers.buildings){
    const id=`settlement_${b.id}_layered`;
    expect(evaluate(id,'closed',0).visuals.length).toBe(3);
    expect(evaluate(id,'open',0).visuals.find(v=>v.boneId==='roof')!.content).toMatchObject({kind:'composite',children:[]});
  }
  const a=evaluate('settlement_quern_mechanism','running',0).visuals.find(v=>v.boneId==='rotor')!;
  const b=evaluate('settlement_quern_mechanism','running',1000).visuals.find(v=>v.boneId==='rotor')!;
  expect(a.worldMatrix).not.toEqual(b.worldMatrix);
  expect(a.worldMatrix[4]).toBeCloseTo(b.worldMatrix[4]);
  expect(a.worldMatrix[5]).toBeCloseTo(b.worldMatrix[5]);
  expect(evaluate('settlement_oven_mechanism','running',0).visuals.find(v=>v.boneId==='flame')!.content)
    .not.toEqual(evaluate('settlement_oven_mechanism','running',210).visuals.find(v=>v.boneId==='flame')!.content);
});
it.skipIf(!process.env.SETTLEMENT_DETAIL_REVIEW)('renders layers and fitted walking tools',()=>{
  const {p}=project(true),out=process.env.SETTLEMENT_DETAIL_REVIEW!;
  mkdirSync(out,{recursive:true});
  const assets=tokenPreviewAssets();
  for(const a of Object.values(assets))a.dataUri='data:image/png;base64,'+readFileSync('public/'+a.dataUri.replace(/^\//,'')).toString('base64');
  Object.assign(p.assets!,assets);
  const t=tokenTemplate(),clips=tokenClips(t.id),items=[...tokenItems(),...p.items];
  const registry=createSvgAssetRegistry('settlement-details'),cells:string[]=[];
  for(const building of layers.buildings)for(const name of ['closed','open']){
    const e=p.entities.find(e=>e.id===`settlement_${building.id}_layered`)!;
    const bt=p.templates.find(t=>t.id===e.templateId)!;
    const c=p.animationClips.find(c=>c.templateId===bt.id&&c.name===name)!;
    const scene=evaluateExportScene(e,bt,p.animationClips,p.items,[],{key:name,clip:c,frame:0,timeMs:0},undefined,{assets:p.assets!,documents:[]});
    const actor=evaluateExportScene(tokenEntity('adult',0,{}),t,clips,items,[],{key:'actor',clip:null,frame:0,timeMs:0},undefined,{assets:p.assets!,documents:[]});
    actor.visuals.forEach(v=>{v.worldMatrix[5]-=450;v.worldMatrix[4]+=50;v.zIndex=50;});
    scene.visuals.push(...actor.visuals);scene.visuals.sort((a,b)=>a.zIndex-b.zIndex);
    const i=cells.length;
    cells.push(`<g transform="translate(${i%4*600} ${Math.floor(i/4)*600})">${composeFrameSvg(scene,exportCamera([scene],.12),550,registry)}<text x="12" y="575" fill="white" font-size="22">${building.id} · ${name}</text></g>`);
  }
  writeFileSync(out+'/layers.png',new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="2400" height="2400">${registry.definitions()}<rect width="2400" height="2400" fill="#30383b"/>${cells.join('')}</svg>`).render().asPng());
  const r=createSvgAssetRegistry('settlement-tools'),toolCells:string[]=[];
  const walk=clips.find(c=>c.name==='walk')!;
  for(const binding of SETTLEMENT_EQUIPMENT)for(const view of ['right','left'] as const)for(const phase of [0,.25,.65]){
    const e=tokenEntity(binding.id,0,{});
    e.appearance={...e.appearance!,view};
    e.slots.find(s=>s.slotId==='token_main')!.itemId=`settlement_item_${binding.id}`;
    const scene=evaluateExportScene(e,t,clips,items,[],{key:'walk',clip:walk,frame:0,timeMs:walk.durationMs*phase},undefined,{assets:p.assets!,documents:[]});
    expect(scene.visuals.some(v=>v.itemId===`settlement_item_${binding.id}`)).toBe(true);
    const i=toolCells.length;
    toolCells.push(`<g transform="translate(${i%6*300} ${Math.floor(i/6)*350})">${composeFrameSvg(scene,{x:-210,y:-290,size:420},300,r)}<text x="8" y="330" fill="white" font-size="16">${binding.id} ${view} ${phase}</text></g>`);
  }
  writeFileSync(out+'/equipment.png',new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="1800" height="2100">${r.definitions()}<rect width="1800" height="2100" fill="#30383b"/>${toolCells.join('')}</svg>`).render().asPng());
  const mr=createSvgAssetRegistry('mechanisms'),mc:string[]=[];
  for(const id of ['settlement_quern_mechanism','settlement_oven_mechanism'])for(const [name,timeMs] of [['idle',0],['running',0],['running',210],['running',1000]] as const){
    const e=p.entities.find(e=>e.id===id)!,mt=p.templates.find(t=>t.id===id)!;
    const c=p.animationClips.find(c=>c.templateId===id&&c.name===name)!;
    const scene=evaluateExportScene(e,mt,p.animationClips,p.items,[],{key:id,clip:c,frame:0,timeMs},undefined,{assets:p.assets!,documents:[]});
    const i=mc.length;
    mc.push(`<g transform="translate(${i%4*400} ${Math.floor(i/4)*400})">${composeFrameSvg(scene,{x:-300,y:-500,size:600},400,mr)}<text x="8" y="380" fill="white" font-size="16">${name} ${timeMs}ms</text></g>`);
  }
  writeFileSync(out+'/mechanisms.png',new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="800">${mr.definitions()}<rect width="1600" height="800" fill="#30383b"/>${mc.join('')}</svg>`).render().asPng());
},60000);
