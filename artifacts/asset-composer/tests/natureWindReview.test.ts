// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { Resvg } from '@resvg/resvg-js';
import { useStore } from '../src/store';
import { addNatureExpansion } from '../src/data/natureExpansion';
import manifest from '../public/asset-packs/nature-expansion-v1/manifest.json';
import { evaluateExportScene, composeFrameSvg, exportCamera } from '../src/lib/exportFrames';
import { createSvgAssetRegistry } from '../src/lib/visualRenderer';

it.skipIf(!process.env.NATURE_REVIEW)('renders real wind cycles through the editor export evaluator', () => {
  useStore.getState().newProject();
  const project=structuredClone(useStore.getState().project);
  addNatureExpansion(project,Object.fromEntries(manifest.assets.map(a=>[a.id,'data:image/png;base64,'+readFileSync('public/asset-packs/nature-expansion-v1/'+a.file).toString('base64')])));
  const plants=['elm','willow','juniper_bush','fern','poppies','reeds'].map(key=>{
    const id=`nature_v1_${key}`,entity=project.entities.find(e=>e.id===id)!,template=project.templates.find(t=>t.id===id)!;
    const clips=project.animationClips.filter(c=>c.templateId===id);
    const evaluate=(clip:typeof clips[number],phase:number)=>evaluateExportScene(entity,template,project.animationClips,[],[],{key:id,clip,frame:Math.floor(phase*36),timeMs:phase*clip.durationMs},undefined,{assets:project.assets!,documents:[]});
    const camera=exportCamera(clips.flatMap(clip=>Array.from({length:36},(_,i)=>evaluate(clip,i/36))),.08);
    return {entity,clips,evaluate,camera};
  });
  const output=process.env.NATURE_REVIEW!+'/wind-frames';
  mkdirSync(output,{recursive:true});
  const frames=new Set<string>();
  for(let frame=0;frame<36;frame++){
    const registry=createSvgAssetRegistry(`nature-wind-${frame}`);
    const cells=plants.flatMap((plant,x)=>plant.clips.map((clip,y)=>`<g transform="translate(${x*240} ${y*270+35})">${composeFrameSvg(plant.evaluate(clip,frame/36),plant.camera,230,registry)}<text x="5" y="252" fill="#eee4ca" font-size="13">${plant.entity.name} · ${y?'порыв':'покой'}</text></g>`));
    const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="580">${registry.definitions()}<rect width="1440" height="580" fill="#29382f"/><text x="14" y="24" fill="#eee4ca" font-size="18">THE END · два режима ветра · фиксированная камера и опора</text>${cells.join('')}</svg>`;
    const png=new Resvg(svg).render().asPng();
    frames.add(png.toString('base64'));
    writeFileSync(`${output}/${String(frame).padStart(2,'0')}.png`,png);
  }
  expect(frames.size).toBeGreaterThan(30);
},300000);
