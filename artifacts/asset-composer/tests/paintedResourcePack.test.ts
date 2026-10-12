// @vitest-environment jsdom
import {it,expect} from 'vitest';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {Resvg} from '@resvg/resvg-js';
import {useStore} from '../src/store';
import {applyPaintedResourcePack} from '../src/data/paintedResourcePack';
import {ProjectSchema} from '../src/domain/schema';
import {evaluateExportScene,composeFrameSvg} from '../src/lib/exportFrames';

it('updates existing resource art without duplicate entities and retains animated states',()=>{
  useStore.getState().newProject();const p=structuredClone(useStore.getState().project);
  const uri=(name:string)=>'data:image/png;base64,'+readFileSync(`public/asset-packs/composer-resources-v2/${name}.png`).toString('base64');
  const a=uri('foliage-fire'),b=uri('stone');
  applyPaintedResourcePack(p,a,b);const count=p.entities.length;
  applyPaintedResourcePack(p,a,b);expect(p.entities.length).toBe(count);
  expect(ProjectSchema.safeParse(p).success).toBe(true);
  const panels:string[]=[];
  for(const [i,key] of ['campfire','bush_berries_red','bush_berries_blue','rock_mossy','rock_red_stone','rock_flat_slabs'].entries()) {
    const id=`composer_resource_${key}`,e=p.entities.find(e=>e.id===id)!,t=p.templates.find(t=>t.id===id)!;
    const clip=p.animationClips.find(c=>c.templateId===id)!;
    const scene=evaluateExportScene(e,t,p.animationClips,p.items,p.itemFitProfiles,{key:'review',clip,frame:0,timeMs:240});
    expect(scene.visuals.find(v=>v.id==='part__body')!.svgData===t.boneParts![0].attachments!.intact, key+' source art unchanged').toBe(true);
    // Flatten viewBox placement for resvg (nested SVG clips off-atlas image origins).
    const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="-80 -150 160 160">${scene.visuals.map((v,j)=>`<g transform="matrix(${v.worldMatrix.join(' ')})"><g transform="translate(${v.localBounds.minX+80} ${v.localBounds.minY+150})">${v.svgData.replace(/^<svg[^>]*>/,'').replace(/<\/svg>$/,'').replaceAll('id="frame"',`id="frame${i}_${j}"`).replaceAll('url(#frame)',`url(#frame${i}_${j})`)}</g></g>`).join('')}</svg>`;
    expect(new Resvg(svg).render().asPng().length,JSON.stringify(scene.visuals.map(v=>({id:v.id,svg:v.svgData.slice(-350),bounds:v.localBounds,matrix:v.worldMatrix})))).toBeGreaterThan(1000);
    panels.push(`<g transform="translate(${(i%3)*260} ${Math.floor(i/3)*260})">${svg}</g>`);
    expect(t.boneParts![0].attachments?.depleted).toContain('data:image/png;base64');
  }
  if(process.env.RESOURCE_REVIEW){mkdirSync(process.env.RESOURCE_REVIEW,{recursive:true});writeFileSync(`${process.env.RESOURCE_REVIEW}/painted-resources.png`,new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="780" height="520"><rect width="100%" height="100%" fill="#262c29"/>${panels.join('')}</svg>`).render().asPng());}
},30000);
