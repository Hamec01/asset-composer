// @vitest-environment jsdom
import {it,expect} from 'vitest';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {Resvg} from '@resvg/resvg-js';
import {addMetallurgyPack,METALLURGY_TEXTURES} from '../src/data/metallurgyPack';
import {ProjectSchema} from '../src/domain/schema';
import {parseProjectSnapshot} from '../src/lib/projectValidation';
import {useStore} from '../src/store';
import {evaluateExportScene,composeFrameSvg,exportCamera} from '../src/lib/exportFrames';
import {setVisualResources} from '../src/lib/visualContent';
import type {Project} from '../src/domain/types';

const out=resolve('public/asset-packs/metallurgy-v1');
const assets:NonNullable<Project['assets']>=Object.fromEntries(Object.entries(METALLURGY_TEXTURES).map(([key,[file,width,height]])=>{
  const bytes=readFileSync(resolve(out,file));
  expect(bytes.readUInt32BE(16)).toBe(width);expect(bytes.readUInt32BE(20)).toBe(height);
  const id=`metallurgy_${key}`;return [id,{id,name:key,width,height,mimeType:'image/png' as const,dataUri:'data:image/png;base64,'+bytes.toString('base64')}];
}));
function project(){const p=structuredClone(useStore.getState().project);addMetallurgyPack(p,assets);return p;}

it('round trips through saved-project validation and preserves manual edits on repeated addition',()=>{
  const p=project(),counts=[p.entities.length,p.templates.length,p.animationClips.length];
  p.templates.find(t=>t.id==='metallurgy_forge')!.boneParts![0].localX=17;
  p.animationClips.find(c=>c.id==='metallurgy_torch_lit__idle')!.durationMs=900;
  addMetallurgyPack(p,assets);
  expect([p.entities.length,p.templates.length,p.animationClips.length]).toEqual(counts);
  const saved=parseProjectSnapshot(ProjectSchema.parse(JSON.parse(JSON.stringify(p))));
  expect(saved.templates.find(t=>t.id==='metallurgy_forge')!.boneParts![0].localX).toBe(17);
  expect(saved.animationClips.find(c=>c.id==='metallurgy_torch_lit__idle')!.durationMs).toBe(900);
});

it('upgrades the initial template-only pack without leaving an orphan blank canvas reference',()=>{
  const p=project(),t=p.templates.find(t=>t.id==='metallurgy_armory_rack')!,e=p.entities.find(e=>e.templateId===t.id)!;
  // Simulate opening Draw in the initial template-only preview.
  t.boneParts![0].content={kind:'raster',assetId:'metallurgy_armory_empty'};
  t.boneParts![0].attachments=undefined;
  const old=p.editorMeta.spriteEditorDocuments.filter(d=>d.target.entityId===e.id);p.editorMeta.spriteEditorDocuments=p.editorMeta.spriteEditorDocuments.filter(d=>d.target.entityId!==e.id);
  const blank={...old[0],id:'old_blank',layers:[{id:'blank',name:'blank',kind:'vector' as const,visible:true,zIndex:0,shapes:[]}]};p.editorMeta.spriteEditorDocuments.push(blank);
  e.visuals=[{id:'blank',boneId:'root',content:{kind:'document',documentId:'old_blank'},metrics:{viewBoxX:0,viewBoxY:0,viewBoxWidth:512,viewBoxHeight:512,visualMinX:0,visualMinY:0,visualWidth:512,visualHeight:512},pivot:{x:0,y:0,preset:'custom'},localTransform:{x:0,y:0,rotation:0,scaleX:1,scaleY:1},zIndex:0}];
  p.editorMeta.activeSpriteDocumentId='old_blank';
  addMetallurgyPack(p,assets);
  expect(e.visuals).toEqual([]);expect(p.editorMeta.spriteEditorDocuments.some(d=>d.id==='old_blank')).toBe(false);
  expect(p.editorMeta.spriteEditorDocuments.some(d=>d.id===p.editorMeta.activeSpriteDocumentId)).toBe(true);
});

it('renders all building states through the editor pipeline without moving their geometry',()=>{
  const p=project();setVisualResources({assets,documents:p.editorMeta.spriteEditorDocuments});
  for(const key of ['forge','armory_rack','charcoal_pit']){
    const t=p.templates.find(t=>t.id===`metallurgy_${key}`)!,e=p.entities.find(e=>e.templateId===t.id)!;
    const clips=p.animationClips.filter(c=>c.templateId===t.id);
    const scenes=clips.map(c=>evaluateExportScene(e,t,clips,p.items,[],{key:c.id,clip:c,frame:0,timeMs:0},undefined,{assets,documents:p.editorMeta.spriteEditorDocuments}));
    const bounds=scenes.map(s=>({minX:Math.min(...s.visuals.map(v=>v.worldBounds.minX)),minY:Math.min(...s.visuals.map(v=>v.worldBounds.minY)),maxX:Math.max(...s.visuals.map(v=>v.worldBounds.maxX)),maxY:Math.max(...s.visuals.map(v=>v.worldBounds.maxY))}));
    expect(new Set(bounds.map(b=>JSON.stringify(b))).size,key).toBe(1);
    const camera=exportCamera(scenes),pixels=scenes.map(s=>new Resvg(composeFrameSvg(s,camera,192)).render().pixels);
    expect(new Set(pixels.map(p=>Buffer.from(p).toString('base64'))).size).toBe(clips.length);
    for(const pixel of pixels)expect(pixel.filter((a,i)=>i%4===3&&a>0).length).toBeGreaterThan(1000);
  }
});

it('renders exactly four different flame frames at 10 FPS with a stationary handle',()=>{
  const p=project(),t=p.templates.find(t=>t.id==='metallurgy_torch_lit')!,e=p.entities.find(e=>e.templateId===t.id)!,c=p.animationClips.find(c=>c.templateId===t.id)!;
  expect([c.durationMs,c.fps,c.loops]).toEqual([400,10,true]);
  const scenes=Array.from({length:4},(_,f)=>evaluateExportScene(e,t,[c],[],[],{key:String(f),clip:c,frame:f,timeMs:f*100},undefined,{assets,documents:p.editorMeta.spriteEditorDocuments}));
  const camera=exportCamera(scenes),frames=scenes.map(s=>new Resvg(composeFrameSvg(s,camera,128)).render().pixels);
  expect(new Set(frames.map(p=>Buffer.from(p).toString('base64'))).size).toBe(4);
  expect(new Set(frames.map(p=>Buffer.from(p.slice(80*128*4)).toString('base64'))).size).toBe(1);
});

it.skipIf(!process.env.METALLURGY_REVIEW)('exports a portable editor project and shared-renderer contact sheet',()=>{
  const p=project();p.activeEntityId='metallurgy_forge';
  writeFileSync(resolve(out,'asset-composer-project.json'),JSON.stringify(p,null,2));
  const cards:string[]=[];
  for(const e of p.entities.filter(e=>e.id.startsWith('metallurgy_'))){
    const t=p.templates.find(t=>t.id===e.templateId)!;
    for(const c of p.animationClips.filter(c=>c.templateId===t.id)){
      const s=evaluateExportScene(e,t,p.animationClips,[],[],{key:c.id,clip:c,frame:0,timeMs:0},undefined,{assets,documents:p.editorMeta.spriteEditorDocuments});
      const data=new Resvg(composeFrameSvg(s,exportCamera([s]),180)).render().asPng().toString('base64');
      const n=cards.length,x=n%5*220,y=Math.floor(n/5)*220;
      cards.push(`<g transform="translate(${x} ${y})"><image href="data:image/png;base64,${data}" x="20" y="5" width="180" height="180"/><text x="10" y="205" font-size="12" fill="#ddd">${e.species} / ${c.name}</text></g>`);
    }
  }
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1100" height="${Math.ceil(cards.length/5)*220}"><rect width="100%" height="100%" fill="#25292d"/>${cards.join('')}</svg>`;
  writeFileSync(resolve(out,'editor-review.png'),new Resvg(svg).render().asPng());
},30000);
