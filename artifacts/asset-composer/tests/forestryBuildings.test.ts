// @vitest-environment jsdom
import {it,expect} from 'vitest';
import {useStore} from '../src/store';
import {ProjectSchema} from '../src/domain/schema';
import {ADULT_REFERENCE_HEIGHT,FORESTRY_BUILDINGS,buildingScale,addForestryBuildings,addForestryModules,BUILDING_STATES,FORESTRY_MODULES} from '../src/data/forestryBuildings';
import {evaluateExportScene} from '../src/lib/exportFrames';

it('keeps buildings larger than adults and fits both height and head width through openings',()=>{
  useStore.getState().newProject();const p=structuredClone(useStore.getState().project);
  const images=Object.fromEntries(FORESTRY_BUILDINGS.map(b=>[b.id,'data:image/png;base64,AA==']));
  addForestryBuildings(p,images);const count=p.entities.length;
  addForestryBuildings(p,images);expect(p.entities.length).toBe(count);
  expect(p.animationClips.filter(c=>c.id.startsWith('forestry_'))).toHaveLength(40);
  expect(ProjectSchema.safeParse(p).success).toBe(true);
  for(const b of FORESTRY_BUILDINGS){
    const scale=buildingScale(b),part=p.templates.find(t=>t.id===`forestry_${b.id}`)!.boneParts![0];
    expect(b.clearance*scale).toBeGreaterThanOrEqual(ADULT_REFERENCE_HEIGHT*1.18-1e-8);
    expect(b.openingWidth*scale).toBeGreaterThanOrEqual(134*1.15-1e-8);
    expect(part.naturalHeight).toBeGreaterThan(ADULT_REFERENCE_HEIGHT*4);
    expect(part.localY!+part.naturalHeight/2).toBe(0);
    const e=p.entities.find(e=>e.id===`forestry_${b.id}`)!,t=p.templates.find(t=>t.id===e.templateId)!;
    const bounds=[];
    for(const [state] of BUILDING_STATES){
      const clip=p.animationClips.find(c=>c.id===`${e.id}__${state}`)!;
      const scene=evaluateExportScene(e,t,p.animationClips,[],[],{key:state,clip,frame:0,timeMs:0});
      expect(scene.visuals).toHaveLength(1);bounds.push(scene.visuals[0].worldBounds);
    }
    for(const bound of bounds)expect(bound).toEqual(bounds[0]);
  }
});

it('registers twelve independent modules without duplicate imports',()=>{
  useStore.getState().newProject();const p=structuredClone(useStore.getState().project);
  addForestryModules(p,'data:image/png;base64,AA==');const count=p.entities.length;
  addForestryModules(p,'data:image/png;base64,AA==');expect(p.entities.length).toBe(count);
  expect(p.entities.filter(e=>e.id.startsWith('forestry_wc_'))).toHaveLength(FORESTRY_MODULES.length);
  expect(ProjectSchema.safeParse(p).success).toBe(true);
});
