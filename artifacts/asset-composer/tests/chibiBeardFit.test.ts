import {it,expect} from "vitest";
import {mkdirSync,readFileSync,writeFileSync} from "node:fs";
import {resolve} from "node:path";
import {Resvg} from "@resvg/resvg-js";
import {TOKEN_BEARD_FIT_REFERENCES,TOKEN_BEARD_HEAD_FITS,tokenDefaultBeardFit} from "../src/data/chibiBeardFits";
import {tokenEntity,tokenTemplate,tokenItems,tokenClips,tokenPreviewAssets,tokenFitFromOverride,TOKEN_MODULES,refreshTokenPackDefinitions} from "../src/data/chibiTokenPack";
import {evaluateExportScene,composeFrameSvg} from "../src/lib/exportFrames";
import {createSvgAssetRegistry} from "../src/lib/visualRenderer";
import {EntitySchema} from "../src/domain/schema";

const folder=resolve("public/asset-packs/chibi-tokens-v1"),items=tokenItems();
function scene(e:ReturnType<typeof tokenEntity>,time=0){
  const template=tokenTemplate(Number(e.templateId.split("_").at(-1))),clips=tokenClips(template.id);
  return evaluateExportScene(e,template,clips,items,[],{key:"beard-fit",clip:clips.find(c=>c.name==="idle")!,frame:0,timeMs:time},undefined,{assets:tokenPreviewAssets(),documents:[]});
}
it("matches approved manual references for every skin and facing without multiplying the fitting twice",()=>{
  for(const [beard,heads] of Object.entries(TOKEN_BEARD_HEAD_FITS)) for(const [shape,fit] of Object.entries(heads)) for(let skin=0;skin<4;skin++) for(const view of ["right","left"] as const) {
    const selected={token_headshape:`heads_${skin*4+Number(shape)}`,token_beard:beard,token_mouth:"face_plus_16"};
    const auto=tokenEntity("Auto",skin,selected),manual=tokenEntity("Reference",skin,selected,"idle",{token_beard:fit!});
    auto.appearance!.view=manual.appearance!.view=view;
    const saved=EntitySchema.parse(JSON.parse(JSON.stringify(auto)));
    for(const t of [0,532,1100]) {
      const a=scene(saved,t).visuals.find(v=>v.slotId==="token_beard")!,b=scene(manual,t).visuals.find(v=>v.slotId==="token_beard")!;
      expect(a.worldMatrix).toEqual(b.worldMatrix);
      expect(a.worldBounds).toEqual(b.worldBounds);
    }
    const slot=saved.slots.find(s=>s.slotId==="token_beard")!;
    expect(slot.attachmentOverride.tokenFitMode).toBe("auto");
    expect(tokenFitFromOverride(TOKEN_MODULES.find(m=>m.id===beard)!,slot.attachmentOverride)).toEqual(fit);
  }
});
it("fits legacy defaults automatically, updates auto fitting after a skull change and preserves manual edits",()=>{
  const auto=tokenEntity("Auto",2,{token_headshape:"heads_8",token_beard:"extras_0"});
  const old=structuredClone(auto);old.slots.find(s=>s.slotId==="token_beard")!.attachmentOverride={};
  const beard=(e:typeof auto)=>scene(e).visuals.find(v=>v.slotId==="token_beard")!;
  expect(beard(old).worldMatrix).toEqual(beard(auto).worldMatrix);
  auto.slots.find(s=>s.slotId==="token_headshape")!.itemId="token_item_heads_9";
  const fresh=tokenEntity("Fresh",2,{token_headshape:"heads_9",token_beard:"extras_0"});
  expect(beard(auto).worldMatrix).toEqual(beard(fresh).worldMatrix);
  const fit={x:7,y:-3,scaleX:1.11,scaleY:.91,rotation:5};
  const manual=tokenEntity("Manual",2,{token_headshape:"heads_8",token_beard:"extras_0"},"idle",{token_beard:fit});
  const slot=manual.slots.find(s=>s.slotId==="token_beard")!;
  expect(slot.attachmentOverride.tokenFitMode).toBe("manual");
  expect(tokenFitFromOverride(TOKEN_MODULES.find(m=>m.id==="extras_0")!,slot.attachmentOverride)).toEqual(fit);
  expect(EntitySchema.parse(manual).slots.find(s=>s.slotId==="token_beard")!.attachmentOverride).toEqual(slot.attachmentOverride);
  expect(tokenDefaultBeardFit("extras_0","heads_12")).toEqual(TOKEN_BEARD_FIT_REFERENCES.shortRound);
  const locked=tokenEntity("Manual 100%",2,{token_headshape:"heads_8",token_beard:"extras_0"},"idle",{token_beard:{x:0,y:0,scaleX:1,scaleY:1,rotation:0}});
  expect(beard(locked).worldBounds.maxX-beard(locked).worldBounds.minX).toBeCloseTo(98);
  expect(beard(old).worldBounds.maxX-beard(old).worldBounds.minX).toBeCloseTo(98*1.07);
});
it.skipIf(!process.env.CHIBI_BEARD_REVIEW)("exports approved references and profile metadata",()=>{
  const out=resolve(folder,"beard-fit-review");mkdirSync(out,{recursive:true});
  const assets=tokenPreviewAssets();for(const [id,a] of Object.entries(assets)) a.dataUri="data:image/png;base64,"+readFileSync(resolve(folder,id.replace("token_atlas_","")+".png")).toString("base64");
  const reg=createSvgAssetRegistry("approved-beards"),rows=Object.entries(TOKEN_BEARD_HEAD_FITS).flatMap(([beard,heads])=>Object.keys(heads).flatMap(shape=>[0,1,2,3].map(skin=>({beard,shape:Number(shape),skin}))));
  const cells=rows.flatMap(({beard,shape,skin},row)=>(["right","left"] as const).map((view,col)=>{
    const e=tokenEntity("Approved",skin,{token_headshape:`heads_${skin*4+shape}`,token_beard:beard,token_eyes:"face_plus_2",token_mouth:"face_plus_18",token_hair:"hair_plus_7"});e.appearance!.view=view;e.appearance!.tokenFace={emotion:"neutral",blink:false,mouthMotion:false};
    const template=tokenTemplate(skin),s=evaluateExportScene(e,template,[],items,[],{key:"approved",clip:null,frame:0,timeMs:0},undefined,{assets,documents:[]});
    return `<g transform="translate(${col*300} ${row*310})">${composeFrameSvg(s,{x:-150,y:-250,size:290},290,reg)}<text x="5" y="303" fill="#eee" font-size="12">${beard} / skull ${shape} / skin ${skin} / ${view}</text></g>`;
  })).join("");
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="${rows.length*310}"><rect width="100%" height="100%" fill="#252729"/>${reg.definitions()}${cells}</svg>`;
  writeFileSync(resolve(out,"approved-beards.png"),new Resvg(svg).render().asPng());
  writeFileSync(resolve(folder,"beard-head-fits.json"),JSON.stringify({references:TOKEN_BEARD_FIT_REFERENCES,headFits:TOKEN_BEARD_HEAD_FITS,shapeOrder:["round","oval","square","pointed"]},null,2));
  const project=JSON.parse(readFileSync(resolve(folder,"asset-composer-project.json"),"utf8"));
  refreshTokenPackDefinitions(project);
  writeFileSync(resolve(folder,".beard-project.pending"),JSON.stringify(project));
},120000);
