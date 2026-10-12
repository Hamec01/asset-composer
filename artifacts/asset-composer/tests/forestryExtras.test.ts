// @vitest-environment jsdom
import {it,expect} from 'vitest';
import {useStore} from '../src/store';
import {ProjectSchema} from '../src/domain/schema';
import {addForestryBuildings,FORESTRY_BUILDINGS} from '../src/data/forestryBuildings';
import {addForestryExtras,FORESTRY_MATERIALS} from '../src/data/forestryExtras';
import {evaluateExportScene} from '../src/lib/exportFrames';
import {addForestrySites,FORESTRY_SITES} from '../src/data/forestrySites';

it('registers resources, growth, stock and charcoal states idempotently',()=>{
  useStore.getState().newProject();const p=structuredClone(useStore.getState().project);
  const uri='data:image/png;base64,AA==';const images=Object.fromEntries([...FORESTRY_BUILDINGS.map(b=>b.id),'materials','progress','smoke','transport-v2','expansion','oak-lifecycle','pine-lifecycle','birch-lifecycle'].map(id=>[id,uri]));
  addForestryBuildings(p,images);addForestryExtras(p,images);
  addForestrySites(p);
  const sites=p.templates.filter(t=>FORESTRY_SITES.some(s=>t.id===`forestry_${s.key}`));
  expect(sites).toHaveLength(3);
  for(const site of sites){
    expect(site.boneParts!.length).toBeGreaterThanOrEqual(4);
    for(const part of site.boneParts!){
      const source=p.templates.find(t=>t.id===`forestry_${part.id}`)!.boneParts![0];
      expect(part.naturalWidth).toBe(source.naturalWidth);
      expect(part.naturalHeight).toBe(source.naturalHeight);
    }
  }
  sites[0].name='User arrangement';addForestrySites(p);expect(sites[0].name).toBe('User arrangement');
  const counts=[p.entities.length,p.templates.length,p.animationClips.length];addForestryExtras(p,images);
  expect([p.entities.length,p.templates.length,p.animationClips.length]).toEqual(counts);
  expect(ProjectSchema.safeParse(p).success).toBe(true);
  for(const [id] of FORESTRY_MATERIALS)expect(p.entities.some(e=>e.species===id)).toBe(true);
  for(const key of ['nursery_bed','log_stock'])expect(p.animationClips.filter(c=>c.templateId===`forestry_${key}`)).toHaveLength(5);
  const e=p.entities.find(e=>e.id==='forestry_charcoal_pit')!,t=p.templates.find(t=>t.id===e.templateId)!;
  const clip=p.animationClips.find(c=>c.id===`${e.id}__light_smoke`)!;
  const scenes=[0,400,800,1200].map(timeMs=>evaluateExportScene(e,t,p.animationClips,[],[],{key:'smoke',clip,frame:0,timeMs}));
  expect(new Set(scenes.map(s=>JSON.stringify(s.visuals.find(v=>v.boneId==='smoke')!.content))).size).toBe(4);
  expect(scenes.every(s=>s.visuals.length===2)).toBe(true);
  for(const key of ['hand_cart','drag_sled','log_cart','heavy_log_cart']){
    const t=p.templates.find(t=>t.id===`forestry_${key}`)!;
    expect(t.boneParts!.find(b=>b.id==='cargo')!.attachments).toHaveProperty('logs');
    expect(p.animationClips.filter(c=>c.templateId===t.id)).toHaveLength(5);
  }
  for(const key of ['oak','pine','birch']){
    const t=p.templates.find(t=>t.id===`forestry_${key}_lifecycle`)!;
    expect(p.animationClips.filter(c=>c.templateId===t.id)).toHaveLength(12);
    expect(t.boneParts![0].localY!+t.boneParts![0].naturalHeight/2).toBe(0);
  }
});
