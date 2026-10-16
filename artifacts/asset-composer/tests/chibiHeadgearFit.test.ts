import { it, expect } from "vitest";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { Resvg } from "@resvg/resvg-js";
import { TOKEN_MODULES, tokenEntity, tokenTemplate, tokenItems, tokenPreviewAssets } from "../src/data/chibiTokenPack";
import { evaluateExportScene, composeFrameSvg } from "../src/lib/exportFrames";
import { createSvgAssetRegistry } from "../src/lib/visualRenderer";
import { inverse, multiply, transformPoint, worldBoneToMatrix } from "../src/lib/matrixUtils";
import atlasData from "../public/asset-packs/chibi-tokens-v1/atlases.json";

const folder = resolve("public/asset-packs/chibi-tokens-v1");
const items = tokenItems(), template = tokenTemplate();
const assets = tokenPreviewAssets(), resources = { assets, documents: [] };
const hats = TOKEN_MODULES.filter(m => m.atlas === "helmets_fantasy");
function scene(hat: string, shape: number, view: "left" | "right", age: "adult" | "child" = "adult") {
  const entity = tokenEntity(hat, 0, { token_headshape: `heads_${shape}`, token_eyes: "eyes_fantasy_2", token_nose: "noses_extra_0", token_mouth: "face_plus_16", token_torso: "armor_fantasy_2", token_headgear: hat }, "idle", {}, "male", age);
  entity.appearance!.view = view;
  return evaluateExportScene(entity, template, [], items, [], { key: "fit", clip: null, frame: 0, timeMs: 0 }, undefined, resources);
}

it("preserves facial anatomy and skull alignment under every fantasy helmet in both facings and ages", () => {
  for (const hat of hats) for (const shape of [0, 1, 2, 3]) for (const view of ["right", "left"] as const) for (const age of ["adult", "child"] as const) {
    const rendered = scene(hat.id, shape, view, age);
    for (const visual of rendered.visuals.filter(v => v.boneId === "head")) {
      expect(visual.occlusionMasks?.some(m => m.id.includes("hat-aperture")), `${hat.id}/${shape}/${view}/${age}`).toBeFalsy();
    }
    const bare = scene("", shape, view, age);
    for (const slot of ["token_headshape", "token_eyes", "token_mouth"]) {
      expect(rendered.visuals.find(v => v.slotId === slot)?.worldMatrix).toEqual(bare.visuals.find(v => v.slotId === slot)?.worldMatrix);
    }
    const worn = rendered.visuals.find(v => v.slotId === "token_headgear")!;
    const skull = rendered.visuals.find(v => v.slotId === "token_headshape")!;
    // The cap's X scale follows the actual skull width and the same age/facing matrix.
    const relative = multiply(inverse(skull.worldMatrix), worn.worldMatrix);
    expect(Math.abs(relative[0])).toBeCloseTo(TOKEN_MODULES.find(m => m.id === `heads_${shape}`)!.width / 134, 5);
  }
});

it("renders opaque forehead and cheek pixels instead of holes with the reported knight helmet and wizard hat", () => {
  assets.token_atlas_heads.dataUri = "data:image/png;base64," + readFileSync(resolve(folder, "heads.png")).toString("base64");
  const camera = { x: -160, y: -290, size: 340 }, size = 256;
  for (const id of ["helmets_fantasy_3", "helmets_fantasy_7"]) for (const view of ["right", "left"] as const) for (const age of ["adult", "child"] as const) {
    const rendered = scene(id, 0, view, age);
    const head = rendered.visuals.find(v => v.slotId === "token_headshape")!;
    const pixels = new Resvg(composeFrameSvg({ ...rendered, visuals: [{ ...head, assetResources: assets }] }, camera, size)).render().pixels;
    const headMatrix = worldBoneToMatrix(rendered.skeleton.bones.get("head")!);
    for (const [x, y] of [[0, -95], [35, -60], [30, -25]]) {
      const point = transformPoint(headMatrix, x, y);
      const px = Math.round((point.x-camera.x)/camera.size*size), py = Math.round((point.y-camera.y)/camera.size*size);
      expect(pixels[(py*size+px)*4+3], `${id}/${view}/${age}/${x},${y}`).toBeGreaterThan(240);
    }
  }
});

it("keeps the hood and wizard hat transparent over both eyes and the mouth on all four skull shapes", () => {
  const atlas = atlasData.helmets_fantasy;
  const uri = "data:image/png;base64," + readFileSync(resolve(folder, atlas.file)).toString("base64");
  const pixels = new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="${atlas.width}" height="${atlas.height}"><image href="${uri}" width="${atlas.width}" height="${atlas.height}"/></svg>`).render().pixels;
  for (const index of [4, 7]) for (const shape of [0, 1, 2, 3]) for (const view of ["right", "left"] as const) {
    const rendered = scene(`helmets_fantasy_${index}`, shape, view);
    const hat = rendered.visuals.find(v => v.slotId === "token_headgear")!;
    const headMatrix = worldBoneToMatrix(rendered.skeleton.bones.get("head")!);
    const [ax,ay,aw,ah] = atlas.rects[index];
    for (const [x,y] of [[-10,-66],[30,-66],[12,-29]]) {
      const world = transformPoint(headMatrix,x,y), local = transformPoint(inverse(hat.worldMatrix),world.x,world.y);
      const u = local.x/(hat.localBounds.maxX-hat.localBounds.minX), v = local.y/(hat.localBounds.maxY-hat.localBounds.minY);
      const alpha = u >= 0 && u < 1 && v >= 0 && v < 1 ? pixels[(Math.floor(ay+v*ah)*atlas.width+Math.floor(ax+u*aw))*4+3] : 0;
      expect(alpha, `occlusion: ${index}/${shape}/${view}/${x},${y}`).toBeLessThan(32);
    }
  }
});

it.skipIf(!process.env.CHIBI_HEADGEAR_REVIEW)("exports large headgear fitting sheets for all four skull shapes and both facings", () => {
  for (const [id, a] of Object.entries(assets)) a.dataUri = "data:image/png;base64," + readFileSync(resolve(folder, id.replace("token_atlas_", "") + ".png")).toString("base64");
  for (const view of ["right", "left"] as const) {
    const registry = createSvgAssetRegistry(`headgear-v2-${view}`);
    const cells = [0, 1, 2, 3].flatMap(shape => hats.map((hat, index) => {
      const rendered = scene(hat.id, shape, view);
      return `<g transform="translate(${index * 300} ${shape * 330})">${composeFrameSvg(rendered, { x: -160, y: -275, size: 315 }, 300, registry)}<text x="150" y="320" fill="#ead9b7" text-anchor="middle" font-family="sans-serif" font-size="13">${hat.id} / head ${shape}</text></g>`;
    })).join("");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="2400" height="1320">${registry.definitions()}<rect width="2400" height="1320" fill="#5d626b"/>${cells}</svg>`;
    writeFileSync(resolve(folder, `headgear-v2-${view}.png`), new Resvg(svg).render().asPng());
  }
  const registry = createSvgAssetRegistry("headgear-detail");
  const cells = [0,1].flatMap(shape => [3,4,7].map((index,col) => `<g transform="translate(${col*400} ${shape*400})">${composeFrameSvg(scene(`helmets_fantasy_${index}`,shape,"right"),{x:-150,y:-265,size:285},380,registry)}</g>`)).join("");
  const detail = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800">${registry.definitions()}<rect width="1200" height="800" fill="#353840"/>${cells}</svg>`;
  writeFileSync(resolve(folder,"headgear-fixed-detail.png"),new Resvg(detail).render().asPng());
}, 120000);
