// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { Resvg } from '@resvg/resvg-js';
import { useStore } from '../src/store';
import { parseProjectSnapshot } from '../src/lib/projectValidation';
import { addFantasyVillage, VILLAGE_PACK } from '../src/data/fantasyVillage';
import { VILLAGE_ROADS, villageRoadSvg } from '../src/data/villageRoads';
import { evaluateExportScene, composeFrameSvg, exportCamera } from '../src/lib/exportFrames';
import { createSvgAssetRegistry } from '../src/lib/visualRenderer';

const root='public/asset-packs/fantasy-village-v1/';
function imported(){
  useStore.getState().newProject();const project=structuredClone(useStore.getState().project);
  const images=Object.fromEntries(VILLAGE_PACK.assets.map(a=>[a.file,'data:image/png;base64,'+readFileSync(root+a.file).toString('base64')]));
  addFantasyVillage(project,images);return {project,images};
}

it('contains 24 buildings, 9 decorations, 8 signs, 16 roads and smoke with valid source PNGs',()=>{
  expect(VILLAGE_PACK.assets).toHaveLength(58);
  expect(new Set(VILLAGE_PACK.assets.map(a=>a.id)).size).toBe(58);
  expect(Object.fromEntries(['buildings','shops','civic','decor','signs','roads','smoke'].map(group=>[group,VILLAGE_PACK.assets.filter(a=>a.group===group).length])))
    .toEqual({buildings:12,shops:8,civic:4,decor:9,signs:8,roads:16,smoke:1});
  for(const [file,hash] of Object.entries(VILLAGE_PACK.files))expect(createHash('sha256').update(readFileSync(root+file)).digest('hex')).toBe(hash);
  for(const a of VILLAGE_PACK.assets){
    const png=readFileSync(root+a.file),[x,y,w,h]=a.sourceRect;
    expect([png.readUInt32BE(16),png.readUInt32BE(20)]).toEqual([a.imageWidth,a.imageHeight]);
    expect(png[25]).toBe(6);expect(x).toBeGreaterThanOrEqual(0);expect(y).toBeGreaterThanOrEqual(0);
    expect(w).toBeGreaterThan(0);expect(h).toBeGreaterThan(0);
    expect(x+w).toBeLessThanOrEqual(a.imageWidth);expect(y+h).toBeLessThanOrEqual(a.imageHeight);
  }
  expect(readFileSync(root+'chimney-smoke-atlas.png').equals(readFileSync('public/asset-packs/forestry-buildings-v1/smoke.png'))).toBe(true);
});

it('keeps buildings, decorations and roads static; only plaques and smoke have clips',()=>{
  const {project,images}=imported();
  const clips=project.animationClips.filter(c=>c.id.startsWith('village_v1_'));
  expect(clips).toHaveLength(9);
  for(const a of VILLAGE_PACK.assets){
    const own=clips.filter(c=>c.templateId===a.id),moving=a.group==='signs'||a.group==='smoke';
    expect(own.length).toBe(moving?1:0);
    expect(project.entities.find(e=>e.id===a.id)!.activeAnimationClipId).toBe(own[0]?.id??null);
    if(a.group==='signs')for(const k of own[0].layers[0].tracks[0].keyframes)
      expect([k.transform.tx,k.transform.ty,k.transform.scaleX,k.transform.scaleY]).toEqual([0,0,1,1]);
  }
  const first=project.templates.find(t=>t.id===VILLAGE_PACK.assets[0].id)!;first.name='Мой дом';
  first.bones[0].restPose.tx=7;
  expect(project.templates.find(t=>t.id===VILLAGE_PACK.assets[1].id)!.bones[0].restPose.tx).toBe(0);
  const counts=[project.entities.length,project.templates.length,project.animationClips.length];
  addFantasyVillage(project,images);
  expect([project.entities.length,project.templates.length,project.animationClips.length]).toEqual(counts);
  expect(parseProjectSnapshot(JSON.parse(JSON.stringify(project))).templates.find(t=>t.id===first.id)?.name).toBe('Мой дом');
},120000);

it('road ports match pixel-for-pixel on opposite edges and every module has exactly its declared exits',()=>{
  const texture='data:image/png;base64,'+readFileSync(root+'cobble_material.png').toString('base64');
  const samples=new Map<string,Uint8Array>();
  for(const [key] of VILLAGE_ROADS){
    const pixels=new Resvg(villageRoadSvg(key,texture)).render().pixels;
    const port=(side:string)=>Uint8Array.from(Array.from({length:256*4},(_,i)=>{
      const p=Math.floor(i/4),c=i%4;
      const x=side==='e'?255:side==='w'?0:p,y=side==='n'?0:side==='s'?255:p;
      return pixels[(y*256+x)*4+c];
    }));
    const exits=key==='ns'?'ns':key==='ew'?'ew':key==='cross'||key==='plaza'?'nesw':key.startsWith('end_')?key.slice(4):key;
    for(const side of ['n','e','s','w']){
      const band=port(side),nonempty=band.some((v,i)=>i%4===3&&v>0);
      expect(nonempty,`${key}/${side}`).toBe(exits.includes(side));
      if(!nonempty)continue;
      const axis=side==='n'||side==='s'?'vertical':'horizontal',reference=samples.get(axis);
      if(reference)expect(Math.max(...band.map((v,i)=>Math.abs(v-reference[i]))),`${key}/${side}`).toBeLessThanOrEqual(1);
      else samples.set(axis,band);
    }
  }
},120000);

it.skipIf(!process.env.VILLAGE_REVIEW)('renders all imported art and a portable project through the real export evaluator',()=>{
  const {project}=imported(),registry=createSvgAssetRegistry('village-review');
  const cells=VILLAGE_PACK.assets.map((a,i)=>{
    const entity=project.entities.find(e=>e.id===a.id)!,template=project.templates.find(t=>t.id===a.id)!;
    const scene=evaluateExportScene(entity,template,[],[],[],{key:a.id,clip:null,frame:0,timeMs:0},undefined,{assets:project.assets!,documents:[]});
    return `<g transform="translate(${i%6*250} ${Math.floor(i/6)*265+50})">${composeFrameSvg(scene,exportCamera([scene],.04),240,registry)}<text x="5" y="258" fill="#eee4ca" font-size="13">${i+1}. ${a.name}</text></g>`;
  });
  const ref=(file:string,x:number)=>`<image href="data:image/png;base64,${readFileSync('public/asset-packs/'+file).toString('base64')}" x="${x}" y="2740" width="480" height="280"/>`;
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1500" height="3050">${registry.definitions()}<rect width="1500" height="3050" fill="#29382f"/><text x="15" y="30" fill="#eee4ca" font-size="22">THE END · Дома и улицы · 58 объектов</text>${cells.join('')}<text x="15" y="2730" fill="#eee4ca" font-size="18">Существующие эталоны стиля</text>${ref('settlement-buildings-v1/tannery.png',0)}${ref('forestry-buildings-v1/oak-lifecycle.png',500)}${ref('chibi-tokens-v1/fantasy-heroes-preview.png',1000)}</svg>`;
  const output=process.env.VILLAGE_REVIEW!;mkdirSync(output,{recursive:true});
  writeFileSync(output+'/village-editor-review.png',new Resvg(svg).render().asPng());
  const portable=parseProjectSnapshot({...project,name:'THE END · Дома и улицы',templates:project.templates.filter(t=>t.id.startsWith('village_v1_')),
    animationClips:project.animationClips.filter(c=>c.id.startsWith('village_v1_')),items:[],stateMachines:[],activeEntityId:VILLAGE_PACK.assets[0].id});
  writeFileSync(output+'/asset-composer-project.json',JSON.stringify(portable));
  writeFileSync(output+'/animations.json',JSON.stringify({schemaVersion:1,clips:portable.animationClips},null,2)+'\n');
},180000);

it.skipIf(!process.env.VILLAGE_REVIEW)('renders a connected street with four separate house approaches',()=>{
  const {project}=imported(),registry=createSvgAssetRegistry('village-street');
  const rows=[['end_s','','end_s','','end_s','','end_s'],['ns','','ns','','ns','','ns'],['ne','ew','wne','ew','wne','ew','wn']];
  const cells=rows.flatMap((row,y)=>row.flatMap((key,x)=>key?[`<image href="data:image/png;base64,${readFileSync(root+`roads/${key}.png`).toString('base64')}" x="${x*256}" y="${y*256}" width="256" height="256"/>`]:[]));
  const houses=['thatch_cottage','stone_home','timber_home','general_store'].map((key,i)=>{
    const id='village_v1_'+key,entity=project.entities.find(e=>e.id===id)!,template=project.templates.find(t=>t.id===id)!;
    const scene=evaluateExportScene(entity,template,[],[],[],{key:id,clip:null,frame:0,timeMs:0},undefined,{assets:project.assets!,documents:[]});
    const camera=exportCamera([scene],.02),size=250;
    const point={x:450+256*i,y:464+128*i};
    return `<g transform="translate(${point.x+camera.x*size/camera.size} ${point.y+camera.y*size/camera.size})">${composeFrameSvg(scene,camera,size,registry)}</g>`;
  });
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1400" height="1120">${registry.definitions()}<rect width="1400" height="1120" fill="#29382f"/><text x="22" y="34" fill="#eee4ca" font-size="22">Дома и улицы · пример соединённых подходов</text><g transform="matrix(.5 .25 -.5 .25 450 400)"><rect width="1792" height="768" fill="#536847"/>${cells.join('')}</g>${houses.join('')}</svg>`;
  mkdirSync(process.env.VILLAGE_REVIEW!,{recursive:true});
  writeFileSync(process.env.VILLAGE_REVIEW!+'/village-street-preview.png',new Resvg(svg).render().asPng());
},120000);

it.skipIf(!process.env.VILLAGE_REVIEW)('renders moving signs and smoke while architecture stays pixel-identical',()=>{
  const {project}=imported();
  const keys=['thatch_cottage','general_store','sign_general','sign_potion','sign_books','sign_tea','sign_inn','sign_tailor','sign_jeweler','sign_herbs','chimney_smoke'];
  const selected=keys.map(key=>{
    const id='village_v1_'+key,entity=project.entities.find(e=>e.id===id)!,template=project.templates.find(t=>t.id===id)!;
    const clip=project.animationClips.find(c=>c.templateId===id)??null;
    const evaluate=(phase:number)=>evaluateExportScene(entity,template,project.animationClips,[],[],
      {key:id,clip,frame:Math.floor(phase*32),timeMs:phase*(clip?.durationMs??3200)},undefined,{assets:project.assets!,documents:[]});
    const camera=exportCamera(Array.from({length:32},(_,i)=>evaluate(i/32)),.07);
    return {entity,evaluate,camera};
  });
  const output=process.env.VILLAGE_REVIEW!+'/village-frames';mkdirSync(output,{recursive:true});
  const staticHashes=new Set<string>(),allHashes=new Set<string>();
  for(let frame=0;frame<32;frame++){
    const registry=createSvgAssetRegistry(`village-motion-${frame}`);
    const cells=selected.map((item,i)=>`<g transform="translate(${i%6*250} ${Math.floor(i/6)*275+45})">${composeFrameSvg(item.evaluate(frame/32),item.camera,240,registry)}<text x="5" y="263" fill="#eee4ca" font-size="13">${item.entity.name}</text></g>`);
    const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1500" height="610">${registry.definitions()}<rect width="1500" height="610" fill="#29382f"/><text x="15" y="27" fill="#eee4ca" font-size="19">Архитектура неподвижна · движение только у вывесок и дыма</text>${cells.join('')}</svg>`;
    const rendered=new Resvg(svg).render(),pixels=rendered.pixels;
    const hash=createHash('sha256');for(let y=45;y<285;y++)hash.update(pixels.subarray((y*1500)*4,(y*1500+490)*4));
    staticHashes.add(hash.digest('hex'));
    const png=rendered.asPng();allHashes.add(createHash('sha256').update(png).digest('hex'));
    writeFileSync(`${output}/${String(frame).padStart(2,'0')}.png`,png);
  }
  expect(staticHashes.size).toBe(1);expect(allHashes.size).toBeGreaterThan(25);
},300000);
