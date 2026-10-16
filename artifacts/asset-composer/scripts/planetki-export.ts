import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync, statSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { createHash } from 'node:crypto';
import { Resvg } from '@resvg/resvg-js';
import type { Project } from '../src/domain/types';
import { buildGodotPack, defaultGodotPeople } from '../src/lib/godotPack';
import { tokenPreviewAssets, tokenEntity, tokenTemplate } from '../src/data/chibiTokenPack';
import { inverse, multiply, worldBoneToMatrix, transformAABB } from '../src/lib/matrixUtils';
import { addForestryBuildings, addForestryModules, FORESTRY_BUILDINGS, buildingScale, FORESTRY_MODULES } from '../src/data/forestryBuildings';
import { addForestryExtras } from '../src/data/forestryExtras';
import { addForestryMachinery } from '../src/data/forestryMachinery';
import { addForestrySites } from '../src/data/forestrySites';
import { addForestryPeople } from '../src/data/forestryPeople';
import { applyPaintedResourcePack } from '../src/data/paintedResourcePack';
import { evaluateExportScene, composeFrameSvg, exportCamera } from '../src/lib/exportFrames';
import frames from '../public/asset-packs/forestry-buildings-v1/frames.json';
import regions from '../public/asset-packs/forestry-buildings-v1/regions.json';

/** Explicit opt-in exporter. Imports authoring data, never parses TypeScript text. */
export async function exportPlanetki(game: string) {
  if (!existsSync(resolve(game, 'project.godot'))) throw new Error('Target must be a Godot project');
  const root = resolve(game, 'Assets/composer');
  const put = (name: string, bytes: string | Uint8Array) => {
    const file = resolve(root, name); mkdirSync(dirname(file), { recursive: true });
    if (!existsSync(file) || !readFileSync(file).equals(Buffer.from(bytes))) writeFileSync(file, bytes);
  };
  const json = (name: string, data: unknown) => put(name, JSON.stringify(data));
  const embedded = new Map<string,string>();
  const rasterSvg = (svg: string, requireVisible = false): Uint8Array => {
    // SVG-as-image disallows nested image references in resvg. Bake those SVG
    // images first, preserving their declared viewBox and the outer transform.
    const expanded=svg.replace(/href="(data:image\/svg\+xml[^\"]+)"/g,(_match,uri:string)=>{
      if (!embedded.has(uri)) {
        const comma=uri.indexOf(','), source=uri.slice(0,comma).includes(';base64')?Buffer.from(uri.slice(comma+1),'base64').toString('utf8'):decodeURIComponent(uri.slice(comma+1));
        embedded.set(uri,'data:image/png;base64,'+Buffer.from(rasterSvg(source)).toString('base64'));
      }
      return `href="${embedded.get(uri)}"`;
    });
    try {
      const rendered = new Resvg(expanded).render();
      if (requireVisible) {
        const pixels = rendered.pixels;
        let visible = false;
        for (let i = 3; i < pixels.length; i += 4) if (pixels[i] > 0) { visible = true; break; }
        if (!visible) throw new Error('Export produced a completely transparent frame');
      }
      return rendered.asPng();
    }
    catch (error) { throw new Error(String(error) + '\nSVG prefix: ' + expanded.slice(0,250)); }
  };
  const png = (pack: string, name: string) => 'data:image/png;base64,' + readFileSync(`public/asset-packs/${pack}/${name}.png`).toString('base64');
  for (const [source, target] of [['settlement-buildings-v1','settlement-buildings-v1'], ['composer-trees-v1','trees'], ['forestry-buildings-v1','forestry-buildings-v1'], ['composer-resources-v2','composer-resources-v2']]) {
    for (const name of readdirSync(`public/asset-packs/${source}`)) {
      if (!/\.(png|json)$/.test(name) || /draft|^transport\.png$/.test(name)) continue;
      put(`${target}/${name}`, readFileSync(`public/asset-packs/${source}/${name}`));
    }
  }

  // Metallurgy (painted artwork takes strict precedence) & Wildlife Motion
  const copyTree = (srcDir: string, targetDir: string) => {
    if (!existsSync(srcDir)) return;
    for (const name of readdirSync(srcDir)) {
      const full = resolve(srcDir, name);
      const st = statSync(full);
      if (st.isDirectory()) {
        copyTree(full, `${targetDir}/${name}`);
      } else if (/\.(png|json)$/.test(name) && !/draft|^transport\.png$/.test(name)) {
        put(`${targetDir}/${name}`, readFileSync(full));
      }
    }
  };
  copyTree('public/asset-packs/metallurgy-v1', 'metallurgy-v1');
  copyTree('public/asset-packs/metallurgy-v1/painted', 'metallurgy-v1');
  copyTree('public/asset-packs/wildlife-motion-v1', 'wildlife-motion-v1');
  if (existsSync('public/asset-packs/chibi-tokens-v1/animation-aliases.json')) {
    put('planetki-chibi/animation-aliases.json', readFileSync('public/asset-packs/chibi-tokens-v1/animation-aliases.json'));
  }
  const assets = tokenPreviewAssets();
  for (const a of Object.values(assets)) a.dataUri = png('chibi-tokens-v1', a.dataUri.split('/').at(-1)!.replace(/\.png$/, ''));
  if (!process.env.PLANETKI_SKIP_CHIBI) {
    const pack = await buildGodotPack(defaultGodotPeople(), { assets, documents: [] }, async svg => rasterSvg(svg), message=>process.stdout.write(message+'\n'));
    for (const [name, bytes] of Object.entries(pack)) put(`planetki-chibi/${name}`, bytes);
  }

  const p = { entities: [], templates: [], items: [], animationClips: [], assets: {}, activeEntityId: null } as unknown as Project;
  const images = Object.fromEntries([...FORESTRY_BUILDINGS.map(b=>b.id), 'camp_upgrades','progress','materials','smoke','transport-v2','expansion','oak-lifecycle','pine-lifecycle','birch-lifecycle','machinery'].map(name=>[name,png('forestry-buildings-v1',name)]));
  addForestryBuildings(p, images); addForestryModules(p,images.camp_upgrades);
  addForestryExtras(p,images); addForestryMachinery(p,images.machinery); addForestrySites(p);
  addForestryPeople(p,{clothing:png('forestry-buildings-v1','clothing-token-v2'),tools:png('forestry-buildings-v1','tools'),materials:images.materials},assets);
  const equipment: Record<string, unknown> = {};
  for (const item of p.items.filter(i=>i.id.startsWith('forestry_item_'))) {
    const e=tokenEntity('module',0,{}), t=tokenTemplate(0), slot=item.allowedSlots[0];
    e.slots=e.slots.map(s=>({...s,itemId:s.slotId===slot?item.id:null}));
    const scene=evaluateExportScene(e,t,[],p.items,[],{key:item.id,clip:null,frame:0,timeMs:0},undefined,{assets:p.assets!,documents:[]});
    const bone=item.parts![0].boneId, local=inverse(worldBoneToMatrix(scene.skeleton.bones.get(bone)!));
    scene.visuals=scene.visuals.filter(v=>v.itemId===item.id).map(v=>{
      const worldMatrix=multiply(local,v.worldMatrix);
      return {...v,worldMatrix,worldBounds:transformAABB(worldMatrix,v.localBounds),occlusionMasks:undefined};
    });
    if (!scene.visuals.length) throw new Error('Missing equipment visual: '+item.id);
    // Keep the attachment origin inside the viewport. resvg can incorrectly
    // cull a reflected nested SVG when a tightly cropped viewport excludes it.
    const camera={x:-256,y:-256,size:512}, file=`equipment/${item.id}.png`;
    put(file,rasterSvg(composeFrameSvg(scene,camera,512),true));
    equipment[item.id]={slot,bone,camera,file,z:slot==='token_torso'?-800:100};
  }
  json('equipment.json',{version:1,items:equipment});
  if (process.env.PLANETKI_EQUIPMENT_ONLY) return;
  applyPaintedResourcePack(p,png('composer-resources-v2','foliage-fire'),png('composer-resources-v2','stone'));
  const catalog: Record<string, unknown> = process.env.PLANETKI_RESOURCES_ONLY ? JSON.parse(readFileSync(resolve(root,'catalog.json'),'utf8')).objects : {};
  // Stable per-entity camera and ground origin across all clips. PNG deduplication
  // keeps static states as one frame, while moving machinery retains every frame.
  for (const e of p.entities.filter(e=>e.entityType==='static_object' && (!process.env.PLANETKI_RESOURCES_ONLY || e.id.startsWith('composer_resource_')))) {
    const t=p.templates.find(t=>t.id===e.templateId)!;
    const clips=p.animationClips.filter(c=>c.templateId===t.id);
    const plans=(clips.length?clips:[null]).map(clip=>{
      const moving=clip && (clip.layers.some(l=>l.tracks.some(t=>t.keyframes.length>1)) || clip.attachments?.some(a=>a.keyframes.length>1));
      return {clip,scenes:Array.from({length:moving?Math.max(1,Math.ceil(clip!.durationMs*clip!.fps/1000)):1},(_,frame)=>evaluateExportScene(e,t,p.animationClips,p.items,[],{key:e.id,clip,frame,timeMs:clip?frame*1000/clip.fps:0},undefined,{assets:p.assets!,documents:[]}))};
    });
    const camera=exportCamera(plans.flatMap(p=>p.scenes),.02), states:Record<string,unknown>={};
    const hashes=new Map<string,string>();
    for(const {clip,scenes} of plans) {
      const files=scenes.map(scene=>{
        const svg=composeFrameSvg(scene,camera,384).replace(/artwork_\d+/g,'artwork_frame'),hash=createHash('sha256').update(svg).digest('hex');
        if(!hashes.has(hash)) { const file=`catalog/${e.id}-${hash.slice(0,16)}.png`; put(file,rasterSvg(svg,true)); hashes.set(hash,file); }
        return hashes.get(hash)!;
      });
      states[clip?.name??'idle']={fps:clip?.fps??1,duration:(clip?.durationMs??1000)/1000,loop:clip?.loops??true,frames:files};
    }
    catalog[e.species??e.id]={id:e.id,name:e.name,camera,states};
    console.log('Catalog:',e.id,hashes.size);
  }
  json('catalog.json',{version:1,unitScale:.04,objects:catalog});
  json('forestry-buildings-v1/game.json',{version:1,buildings:FORESTRY_BUILDINGS.map(b=>({id:b.id,name:b.name,file:`../forestry-buildings-v1/${b.id}.png`,scale:buildingScale(b),frames:frames[b.id]})),items:FORESTRY_MODULES.map(([id,name,height],i)=>({id,upgradeId:id,name,buildingId:'woodcutter_camp',atlas:'../forestry-buildings-v1/camp_upgrades',sourceRect:regions.camp_upgrades.frames[i],worldWidth:height*regions.camp_upgrades.frames[i][2]/regions.camp_upgrades.frames[i][3],placement:'yard'}))});
  json('sync-report.json',{version:1,generatedAt:new Date().toISOString(),source:resolve('.'),objects:Object.keys(catalog),equipment:Object.keys(equipment),looks:JSON.parse(readFileSync(resolve(root,'planetki-chibi/manifest.json'),'utf8')).looks.length,actions:Object.keys(JSON.parse(readFileSync(resolve(root,'planetki-chibi/animations.json'),'utf8')).adult).length});
  console.log('Planetki synchronized:',root);
}
