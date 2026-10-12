// @vitest-environment jsdom
import {it,expect} from 'vitest';
import {useStore} from '../src/store';
import {ProjectSchema} from '../src/domain/schema';
import {addForestryMachinery} from '../src/data/forestryMachinery';
import {evaluateExportScene} from '../src/lib/exportFrames';

it('keeps the machine frame stationary while wheel, blade and carriage move independently',()=>{
  useStore.getState().newProject();const p=structuredClone(useStore.getState().project);
  addForestryMachinery(p,'data:image/png;base64,AA==');
  const counts=[p.entities.length,p.templates.length,p.animationClips.length];
  addForestryMachinery(p,'data:image/png;base64,AA==');
  expect([p.entities.length,p.templates.length,p.animationClips.length]).toEqual(counts);
  expect(ProjectSchema.safeParse(p).success).toBe(true);
  const e=p.entities.find(e=>e.id==='forestry_sawmill_mechanism')!,t=p.templates.find(t=>t.id===e.templateId)!;
  const clip=p.animationClips.find(c=>c.id===`${e.id}__process_log`)!;
  const scene=(timeMs:number)=>evaluateExportScene(e,t,p.animationClips,[],[],{key:'machine',clip,frame:0,timeMs});
  const a=scene(0),b=scene(250),end=scene(4000);
  const matrix=(s:ReturnType<typeof scene>,bone:string)=>s.visuals.find(v=>v.boneId===bone)!.worldMatrix;
  expect(matrix(a,'frame')).toEqual(matrix(b,'frame'));
  expect(matrix(a,'wheel')).not.toEqual(matrix(b,'wheel'));
  expect(matrix(a,'saw')).not.toEqual(matrix(b,'saw'));
  expect(matrix(a,'carriage')).not.toEqual(matrix(end,'carriage'));
  expect(clip.loops).toBe(false);
  expect(p.animationClips.find(c=>c.name==='running'&&c.templateId===t.id)!.loops).toBe(true);
});
