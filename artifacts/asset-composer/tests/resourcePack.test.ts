// @vitest-environment jsdom
import {it,expect} from 'vitest';
import {mkdirSync,writeFileSync} from 'node:fs';
import {Resvg} from '@resvg/resvg-js';
import {useStore} from '../src/store';
import {addResourcePack,RESOURCE_CATALOG} from '../src/data/resourcePack';
import {ProjectSchema} from '../src/domain/schema';
import {evaluateExportScene,composeFrameSvg} from '../src/lib/exportFrames';

function project(){useStore.getState().newProject();const p=structuredClone(useStore.getState().project);addResourcePack(p);return p;}
it('adds every game resource once and roundtrips the entire project',()=>{
  const p=project(),count=p.entities.length;addResourcePack(p);
  expect(p.entities.length).toBe(count);
  expect(p.entities.filter(e=>e.id.startsWith('composer_resource_'))).toHaveLength(RESOURCE_CATALOG.length);
  expect(ProjectSchema.safeParse(p).success).toBe(true);
});
it('exports animated states through the real evaluation pipeline',()=>{
  const p=project();
  for(const r of RESOURCE_CATALOG){
    const id=`composer_resource_${r.id}`,e=p.entities.find(e=>e.id===id)!,t=p.templates.find(t=>t.id===id)!;
    const clips=p.animationClips.filter(c=>c.templateId===id);
    expect(clips).toHaveLength(4);
    const transition=clips.at(-1)!;
    const svg=(timeMs:number)=>composeFrameSvg(evaluateExportScene(e,t,p.animationClips,p.items,p.itemFitProfiles,{key:'test',clip:transition,frame:0,timeMs}),{x:-90,y:-155,size:180},256);
    expect(svg(180)).not.toEqual(svg(1000));
    for(const ms of [0,180,400,800,1199])expect(new Resvg(svg(ms)).render().asPng().length).toBeGreaterThan(500);
  }
},30000);
it.skipIf(!process.env.RESOURCE_REVIEW)('renders resource states contact sheet',()=>{
  const p=project(),cells:string[]=[];
  RESOURCE_CATALOG.forEach((r,row)=>{
    const id=`composer_resource_${r.id}`,e=p.entities.find(e=>e.id===id)!,t=p.templates.find(t=>t.id===id)!;
    p.animationClips.filter(c=>c.templateId===id).forEach((clip,col)=>{
      const scene=evaluateExportScene(e,t,p.animationClips,p.items,p.itemFitProfiles,{key:'review',clip,frame:0,timeMs:clip.name==='break'||clip.name==='harvest'||clip.name==='extinguish'?900:240});
      const svg=composeFrameSvg(scene,{x:-90,y:-155,size:180},180);
      cells.push(`<g transform="translate(${col*210} ${row*210})">${svg}<text x="100" y="192" text-anchor="middle" font-size="11" fill="white">${r.name} · ${clip.name}</text></g>`);
    });
  });
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="840" height="${RESOURCE_CATALOG.length*210}"><rect width="100%" height="100%" fill="#242b2d"/>${cells.join('')}</svg>`;
  mkdirSync(process.env.RESOURCE_REVIEW!,{recursive:true});
  writeFileSync(`${process.env.RESOURCE_REVIEW}/resources.png`,new Resvg(svg).render().asPng());
});
