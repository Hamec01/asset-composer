import { it, expect } from "vitest";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { Resvg } from "@resvg/resvg-js";
import { TOKEN_WEAPON_ART, tokenWeaponArtPoint, TOKEN_BOW_METRICS } from "../src/data/chibiWeaponArt";
import { TOKEN_MODULES, tokenEntity, tokenTemplate, tokenClips, tokenItems, tokenPreviewAssets, tokenRegion, refreshTokenPackDefinitions } from "../src/data/chibiTokenPack";
import { evaluateExportScene, composeFrameSvg, exportFramePlan, exportCamera } from "../src/lib/exportFrames";
import { buildAnimationReview } from "../src/lib/animationReview";
import { setVisualResources } from "../src/lib/visualContent";
import { createSvgAssetRegistry, contentSvg } from "../src/lib/visualRenderer";
import atlases from "../public/asset-packs/chibi-tokens-v1/atlases.json";

const folder = resolve("public/asset-packs/chibi-tokens-v1");
// Also audit old saved-project bow tempo variants during migration.
const template = tokenTemplate(), clips = tokenClips(template.id, true), items = tokenItems();
const assets = tokenPreviewAssets(), resources = { assets, documents: [] };
const face = { token_eyes:"eyes_fantasy_2", token_mouth:"lips_fantasy_0", token_torso:"armor_fantasy_2" };
const animations = ["bow_attack", "bow_aim_shoot", "full_draw_shot", "draw_quiver"];
function embedAssets() {
  for(const [id,asset] of Object.entries(assets)) if(!asset.dataUri.startsWith("data:")) asset.dataUri="data:image/png;base64,"+readFileSync(resolve(folder,id.replace("token_atlas_","")+".png")).toString("base64");
  setVisualResources(resources);
}

it("mirrors actual atlas pixels exactly once, including portable PNG/SVG output",()=>{
  embedAssets();
  for(const id of ["weapons_0","axes_fantasy_2"]) {
    const m=TOKEN_MODULES.find(m=>m.id===id)!;
    const render=(mirror:boolean)=>new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="160" height="200">${contentSvg(tokenRegion(m.atlas,m.index,160,200,mirror),160,200,assets)}</svg>`).render();
    const original=render(false).pixels, flipped=render(!!m.mirror).pixels;
    let opaque=0, maxDifference=0;
    for(let y=0;y<200;y++) for(let x=0;x<160;x++) {
      const a=(y*160+x)*4,b=(y*160+159-x)*4;
      if(original[a+3]>0) opaque++;
      for(let c=0;c<4;c++) maxDifference=Math.max(maxDifference,Math.abs(original[a+c]-flipped[b+c]));
    }
    expect(opaque).toBeGreaterThan(1000);
    expect(maxDifference).toBeLessThanOrEqual(1);
  }
},30000);

it("upgrades bundled legacy arrows while preserving authored arrow tracks",()=>{
  const animationClips=structuredClone(clips.filter(c=>animations.includes(c.name)));
  for(const clip of animationClips) for(const track of clip.layers.flatMap(l=>l.tracks).filter(t=>t.boneId==="token_arrow")) for(const [i,k] of track.keyframes.entries()) {
    if(clip.name==="draw_quiver") {if(i>=4) Object.assign(k.transform,{tx:0,ty:-35});}
    else Object.assign(k.transform,{tx:[0,0,-12,-15,150,260][i],ty:i===0?0:-35});
  }
  const custom=structuredClone(animationClips[0]);custom.id="authored";
  custom.layers.flatMap(l=>l.tracks).find(t=>t.boneId==="token_arrow")!.keyframes[2].transform.tx=123;
  const p={templates:[],items:[],entities:[],animationClips:[...animationClips,custom]} as Parameters<typeof refreshTokenPackDefinitions>[0];
  refreshTokenPackDefinitions(p);
  for(const clip of animationClips) expect(clip.layers).toEqual(clips.find(c=>c.name===clip.name)!.layers);
  expect(custom.layers.flatMap(l=>l.tracks).find(t=>t.boneId==="token_arrow")!.keyframes[2].transform.tx).toBe(123);
});

it.skipIf(!process.env.CHIBI_VALIDATE_PACKAGE)("matches portable PNG/SVG artwork to the editor after packaging",()=>{
  embedAssets();
  const metadata=JSON.parse(readFileSync(resolve(folder,"modules.json"),"utf8"));
  for(const id of Object.keys(TOKEN_WEAPON_ART)) {
    const m=TOKEN_MODULES.find(m=>m.id===id)!, atlas=atlases[m.atlas], [,,w,h]=atlas.rects[m.index];
    expect(metadata.find((v:{id:string})=>v.id===id).mirror).toBe(!!m.mirror);
    const png=readFileSync(resolve(folder,`modules/${id}.png`)).toString("base64");
    let svg=readFileSync(resolve(folder,`modules/${id}.svg`),"utf8");
    svg=svg.replace(/width="[^"]+" height="[^"]+"/,`width="${w}" height="${h}"`).replace(`../${atlas.file}`,assets[`token_atlas_${m.atlas}`].dataUri);
    const variants=[`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${contentSvg(tokenRegion(m.atlas,m.index,w,h,m.mirror),w,h,assets)}</svg>`,svg,`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><image width="${w}" height="${h}" href="data:image/png;base64,${png}"/></svg>`].map(s=>new Resvg(s).render().pixels);
    for(const actual of variants.slice(1)) {
      expect(actual.length).toBe(variants[0].length);
      let sum=0;for(let i=0;i<actual.length;i++) sum+=Math.abs(actual[i]-variants[0][i]);
      // Atlas sampling and isolated PNG sampling differ at antialiased borders.
      expect(sum/actual.length,id).toBeLessThan(1);
    }
  }
},60000);

it.skipIf(!process.env.CHIBI_ORIENTATION_REVIEW)("exports close views of bow and axe orientation",()=>{
  embedAssets();const out=resolve(folder,"orientation-review");mkdirSync(out,{recursive:true});
  const reg=createSvgAssetRegistry("weapon-details");
  const shots=[{id:"weapons_0",name:"idle",f:0},{id:"weapons_0",name:"bow_attack",f:.38},{id:"axes_fantasy_2",name:"idle",f:0}];
  const cells=shots.flatMap((shot,row)=>(["right","left"] as const).map((view,col)=>{
    const e=tokenEntity("Review",0,{...face,token_hair:"hair_fantasy_0",token_main:shot.id,token_projectile:"weapons_7"},shot.name);e.appearance!.view=view;
    const clip=clips.find(c=>c.name===shot.name)!;
    const scene=evaluateExportScene(e,template,clips,items,[],{key:"detail",clip,frame:0,timeMs:clip.durationMs*shot.f},undefined,resources);
    return `<g transform="translate(${col*360} ${row*360})">${composeFrameSvg(scene,exportCamera([scene],.1),340,reg)}<text x="15" y="352" fill="#eee" font-size="14">${shot.id} / ${shot.name} / ${view}</text></g>`;
  })).join("");
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="720" height="1080"><rect width="100%" height="100%" fill="#252729"/>${reg.definitions()}${cells}</svg>`;
  writeFileSync(resolve(out,"bow-axe-detail.png"),new Resvg(svg).render().asPng());
},60000);
function point(matrix: number[], w: number, h: number, uv: readonly number[]) {
  const x = uv[0]*w, y = uv[1]*h;
  return {x:matrix[0]*x+matrix[2]*y+matrix[4], y:matrix[1]*x+matrix[3]*y+matrix[5]};
}
function sceneAt(id:string, view:"right"|"left", name="idle", fraction=0) {
  const entity = tokenEntity(id, 0, {...face,token_main:id,token_projectile:"weapons_7"},name);
  entity.appearance!.view = view;
  const clip = clips.find(c=>c.name===name)!;
  const spec = {key:"orientation",clip,timeMs:Math.round(clip.durationMs*fraction),frame:0};
  return evaluateExportScene(entity,template,clips,items,[],spec,undefined,resources);
}

it("audits every weapon crop and points primary blades away from the face in both profiles",()=>{
  for (const m of TOKEN_MODULES.filter(m=>/^(weapons|swords_fantasy|axes_fantasy|axes_more_fantasy)$/.test(m.atlas)))
    expect(TOKEN_WEAPON_ART[m.id],m.id).toBeDefined();
  for (const [id,art] of Object.entries(TOKEN_WEAPON_ART)) for(const facing of ["right","left"] as const) {
    const m = TOKEN_MODULES.find(m=>m.id===id)!;
    const v = sceneAt(id,facing).visuals.find(v=>v.slotId==="token_main")!;
    const grip = point(v.worldMatrix,m.width,m.height,tokenWeaponArtPoint(id,art.grip));
    const direction = facing==="right"?1:-1;
    if(art.edge) {
      const edge = point(v.worldMatrix,m.width,m.height,tokenWeaponArtPoint(id,art.edge));
      expect((edge.x-grip.x)*direction,id+facing).toBeGreaterThan(0);
    }
    if(art.string) {
      const string = point(v.worldMatrix,m.width,m.height,tokenWeaponArtPoint(id,art.string));
      expect((grip.x-string.x)*direction,id+facing).toBeGreaterThan(0);
    }
    if(id.startsWith("axes_")) expect(grip.x*direction,id).toBeCloseTo(140,2);
  }
});

it("keeps arrow nocks on the actual string throughout the draw and sends the tip forward in both profiles",()=>{
  for(const name of animations) for(const facing of ["right","left"] as const) {
    const start = name==="draw_quiver"?.72:.2, end=name==="draw_quiver"?1:.52;
    for(let f=start;f<=end+.00001;f+=.02) {
      const scene=sceneAt("weapons_0",facing,name,f);
      const bow=scene.visuals.find(v=>v.slotId==="token_main")!;
      const arrow=scene.visuals.find(v=>v.slotId==="token_projectile")!;
      expect(arrow,`${name}/${f}`).toBeDefined();
      const string=point(bow.worldMatrix,39,130,tokenWeaponArtPoint("weapons_0",TOKEN_WEAPON_ART.weapons_0.string!));
      const nock=point(arrow.worldMatrix,12,80,TOKEN_BOW_METRICS.nock);
      expect(Math.hypot(string.x-nock.x,string.y-nock.y),`${name}/${facing}/${f}`).toBeLessThan(.15);
      const tip=point(arrow.worldMatrix,12,80,TOKEN_BOW_METRICS.tip);
      expect((tip.x-nock.x)*(facing==="right"?1:-1)).toBeGreaterThan(50);
    }
    if(name!=="draw_quiver") {
      const flight=[.56,.6,.64,.68,.72].map(f=>sceneAt("weapons_0",facing,name,f).visuals.find(v=>v.slotId==="token_projectile")!);
      for(let i=1;i<flight.length;i++) expect((flight[i].worldMatrix[4]-flight[i-1].worldMatrix[4])*(facing==="right"?1:-1)).toBeGreaterThan(0);
    }
  }
});

it.skipIf(!process.env.CHIBI_ORIENTATION_REVIEW)("exports the complete weapon orientation audit and bow animation reviews",()=>{
  const out=resolve(folder,"orientation-review");mkdirSync(out,{recursive:true});
  embedAssets();
  const ids=Object.keys(TOKEN_WEAPON_ART), registry=createSvgAssetRegistry("orientation");
  const cells=ids.flatMap((id,i)=>(["right","left"] as const).map((view,j)=>{
    const scene=sceneAt(id,view),camera={x:-220,y:-280,size:440};
    return `<g transform="translate(${(i%4*2+j)*180} ${Math.floor(i/4)*205})">${composeFrameSvg(scene,camera,180,registry)}<text x="5" y="196" fill="#eee" font-size="10">${id} / ${view}</text></g>`;
  })).join("");
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="${Math.ceil(ids.length/4)*205}"><rect width="100%" height="100%" fill="#252729"/>${registry.definitions()}${cells}</svg>`;
  writeFileSync(resolve(out,"weapons-both-profiles.png"),new Resvg(svg).render().asPng());
  for(const name of animations) {
    const clip=clips.find(c=>c.name===name)!;
    const entity=tokenEntity(name,0,{...face,token_main:"weapons_0",token_projectile:"weapons_7"},name);
    const review=buildAnimationReview({entity,template,clips,clip,items,options:{mode:"rig",showEquipment:true,markers:true,depthShading:true}});
    for(const sheet of review.sheets) {
      writeFileSync(resolve(out,`${name}-${sheet.facing}.svg`),sheet.svg);
      writeFileSync(resolve(out,`${name}-${sheet.facing}.png`),new Resvg(sheet.svg,{fitTo:{mode:"width",value:960}}).render().asPng());
    }
    writeFileSync(resolve(out,`${name}-review.json`),JSON.stringify(review.report,null,2));
    for(const view of ["right","left"] as const) {
      entity.appearance!.view=view;
      const plan=exportFramePlan(entity,template,clips,[clip.id]);
      const scenes=plan.map(spec=>evaluateExportScene(entity,template,clips,items,[],spec,undefined,resources));
      const camera=exportCamera(scenes,.12),cols=8,rows=Math.ceil(plan.length/cols),size=192;
      const reg=createSvgAssetRegistry(`${name}-${view}`);
      const cells=scenes.map((scene,i)=>`<g transform="translate(${i%cols*size} ${Math.floor(i/cols)*size})">${composeFrameSvg(scene,camera,size,reg)}</g>`).join("");
      const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${cols*size}" height="${rows*size}">${reg.definitions()}${cells}</svg>`;
      writeFileSync(resolve(out,`${name}-${view}-sprites.png`),new Resvg(svg).render().asPng());
      writeFileSync(resolve(out,`${name}-${view}-sprites.json`),JSON.stringify({name,facing:view,fps:clip.fps,loops:clip.loops,durationMs:clip.durationMs,cols,rows,frameWidth:size,frameHeight:size,camera,frames:plan.map((s,i)=>({x:i%cols*size,y:Math.floor(i/cols)*size,w:size,h:size,timeMs:s.timeMs}))},null,2));
    }
  }
},300000);
