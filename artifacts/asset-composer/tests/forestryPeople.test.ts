// @vitest-environment jsdom
import {it,expect} from 'vitest';
import {useStore} from '../src/store';
import {ProjectSchema} from '../src/domain/schema';
import {addForestryPeople,FORESTRY_ROLES,FORESTRY_TOOLS,FORESTRY_CARGO} from '../src/data/forestryPeople';
import {evaluateExportScene} from '../src/lib/exportFrames';
import {TOKEN_WORK_ACTIONS} from '../src/data/chibiWorkAnimations';

it('adds editable role presets with independent clothing and tools without replacing user edits',()=>{
  useStore.getState().newProject();const p=structuredClone(useStore.getState().project);
  const images={clothing:'data:image/png;base64,AA==',tools:'data:image/png;base64,AA==',materials:'data:image/png;base64,AA=='};
  addForestryPeople(p,images,{});
  const counts=[p.entities.length,p.items.length,p.animationClips.length];
  p.entities.find(e=>e.id==='forestry_worker_woodcutter')!.name='Мой лесоруб';
  addForestryPeople(p,images,{});
  expect([p.entities.length,p.items.length,p.animationClips.length]).toEqual(counts);
  expect(p.entities.find(e=>e.id==='forestry_worker_woodcutter')!.name).toBe('Мой лесоруб');
  expect(ProjectSchema.safeParse(p).success).toBe(true);
  expect(p.items.filter(i=>i.id.startsWith('forestry_item_'))).toHaveLength(FORESTRY_TOOLS.length+FORESTRY_ROLES.length+FORESTRY_CARGO.length);
  for(const [key] of FORESTRY_ROLES){
    const e=p.entities.find(e=>e.id===`forestry_worker_${key}`)!,t=p.templates.find(t=>t.id===e.templateId)!;
    const clip=p.animationClips.find(c=>c.id===e.activeAnimationClipId)!;
    expect(clip).toBeDefined();
    for(const view of ['left','right'] as const)for(const f of [0,.25,.5,.75,1]){
      const scene=evaluateExportScene({...e,appearance:{...e.appearance!,view}},t,p.animationClips,p.items,[],{key,clip,frame:0,timeMs:f*clip.durationMs});
      expect(scene.visuals.some(v=>v.itemId===`forestry_item_${key}`)).toBe(false);
      expect(scene.visuals.some(v=>v.slotId==='token_main')).toBe(false);
      expect(e.slots.find(s=>s.slotId==='token_torso')?.itemId).toBeNull();
      expect(scene.visuals.every(v=>Object.values(v.worldBounds).every(Number.isFinite))).toBe(true);
    }
  }
  expect(TOKEN_WORK_ACTIONS.some(a=>a.name==='saw_wood')).toBe(true);
  for(const [key,,,gx,gy] of FORESTRY_TOOLS.filter(([key])=>key.startsWith('axe_'))){
    const part=p.items.find(i=>i.id===`forestry_item_${key}`)!.parts![0];
    const t=part.localTransform,angle=t.rotation*Math.PI/180;
    const x=gx*part.metrics.viewBoxWidth,y=gy*part.metrics.viewBoxHeight;
    expect(t.scaleX).toBe(-1);
    expect(t.x+x*t.scaleX*Math.cos(angle)-y*Math.sin(angle)).toBeCloseTo(0);
    expect(t.y+x*t.scaleX*Math.sin(angle)+y*Math.cos(angle)).toBeCloseTo(0);
    // An untouched legacy transform upgrades once, not on every import.
    const fixed={...t};
    part.localTransform={...t,x:-t.x,rotation:-t.rotation,scaleX:1};
    addForestryPeople(p,images,{});
    expect(part.localTransform).toEqual(fixed);
    addForestryPeople(p,images,{});
    expect(part.localTransform).toEqual(fixed);
  }
  const axeWalk=p.animationClips.find(c=>c.name==='axe_walk')!;
  const axeTrack=axeWalk.layers.flatMap(l=>l.tracks).find(t=>t.boneId==='token_weapon')!;
  expect(axeTrack.keyframes.every(k=>k.transform.ty>=28&&Math.abs(k.transform.rotation)<=4)).toBe(true);
  // Explicit equipment is preserved on re-import; only fresh NPCs spawn bare.
  const worker=p.entities.find(e=>e.id==='forestry_worker_woodcutter')!;
  worker.slots.find(s=>s.slotId==='token_torso')!.itemId='forestry_item_woodcutter';
  worker.slots.find(s=>s.slotId==='token_main')!.itemId='forestry_item_axe_iron';
  addForestryPeople(p,images,{});
  expect(worker.slots.find(s=>s.slotId==='token_main')!.itemId).toBe('forestry_item_axe_iron');
  for(const key of ['paired_saw','paired_log_carry']){
    const t=p.templates.find(t=>t.id===`forestry_${key}`)!;
    expect(t.boneParts!.filter(part=>part.id==='shared_tool')).toHaveLength(1);
    const c=p.animationClips.find(c=>c.templateId===t.id)!;
    const times=c.layers[0].tracks.map(track=>track.keyframes.map(k=>k.timeMs));
    expect(times[0]).toEqual(times[1]);expect(times[1]).toEqual(times[2]);
    for(const track of c.layers[0].tracks)expect(track.keyframes[0].transform).toEqual(track.keyframes.at(-1)!.transform);
  }
});
