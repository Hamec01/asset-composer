import { it, expect, afterAll } from "vitest";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { Resvg } from "@resvg/resvg-js";
import { TOKEN_WEAPON_COMBAT } from "../src/data/chibiWeaponCombat";
import { TOKEN_ANIMATIONS, tokenRecommendedItem } from "../src/data/chibiTokenAnimations";
import { TOKEN_MODULES, tokenEntity, tokenTemplate, tokenClips, tokenItems, tokenPreviewAssets } from "../src/data/chibiTokenPack";
import { isTokenCombat, tokenTaskMatches } from "../src/data/chibiWorkAnimations";
import { evaluateExportScene, composeFrameSvg, exportFramePlan, exportCamera } from "../src/lib/exportFrames";
import { resolveClipPose } from "../src/lib/animationRuntime";
import { buildAnimationReview } from "../src/lib/animationReview";
import { setVisualResources } from "../src/lib/visualContent";
import { createSvgAssetRegistry } from "../src/lib/visualRenderer";
import { validateAnimationDepth } from "../src/lib/headClearance";

const folder = resolve("public/asset-packs/chibi-tokens-v1");
// Retain regression coverage for legacy timing variants as well as the catalog.
const template = tokenTemplate(), clips = tokenClips(template.id, true), items = tokenItems();
const assets = tokenPreviewAssets(), resources = { assets, documents: [] };
const face = { token_eyes: "eyes_fantasy_2", token_nose: "noses_extra_0", token_mouth: "lips_fantasy_0", token_headgear: "helmets_fantasy_3", token_torso: "armor_fantasy_2" };

it("provides thirteen distinct attacks/blocks with explicit phases, valid depth and a complete recovery", () => {
  expect(TOKEN_WEAPON_COMBAT).toHaveLength(13);
  expect(new Set(TOKEN_WEAPON_COMBAT.map(a => JSON.stringify(a.phases))).size).toBeGreaterThanOrEqual(8);
  for (const a of TOKEN_WEAPON_COMBAT) {
    const clip = clips.find(c => c.name === a.name)!;
    expect(isTokenCombat(a.name)).toBe(true); expect(tokenTaskMatches(a.name, "military")).toBe(true);
    expect(tokenRecommendedItem(a.name)).toBe(a.recommended);
    expect(clip.reviewMarkers).toHaveLength(6); expect(clip.loops).toBe(false);
    expect(validateAnimationDepth(clip)).toEqual([]);
    expect(resolveClipPose(clip, 0)).toEqual(resolveClipPose(clip, clip.durationMs));
    expect(resolveClipPose(clip, 0).get("token_weapon")).toMatchObject({tx:0,ty:0,rotation:0});
    for (const track of clip.layers.flatMap(l => l.tracks)) {
      expect(template.bones.some(b => b.id === track.boneId)).toBe(true);
      expect(track.keyframes[0].timeMs).toBe(0); expect(track.keyframes.at(-1)!.timeMs).toBe(clip.durationMs);
    }
  }
});

it("keeps every sword and battle axe outside the face through every exported frame in both facings", () => {
  const weapons = TOKEN_MODULES.filter(m => m.atlas === "swords_fantasy" || m.atlas === "axes_fantasy" || m.atlas === "axes_more_fantasy");
  for (const a of TOKEN_WEAPON_COMBAT) {
    const clip = clips.find(c => c.name === a.name)!;
    for (const weapon of weapons.filter(w => (w.atlas === "swords_fantasy") === (a.family === "sword"))) for (const view of ["right", "left"] as const) {
      const entity = tokenEntity(a.label, 0, { ...face, token_main: weapon.id }, a.name);
      entity.appearance!.view = view;
      for (const spec of exportFramePlan(entity, template, clips, [clip.id])) {
        const scene = evaluateExportScene(entity, template, clips, items, [], spec, undefined, resources);
        const head = scene.visuals.find(v => v.anatomicalBody && v.boneId === "head")!.worldBounds;
        const main = scene.visuals.find(v => v.slotId === "token_main")!;
        expect(main.renderDepth?.slot).toBe("EQUIPMENT_FRONT");
        expect(main.worldMatrix.every(Number.isFinite)).toBe(true);
        const b = main.worldBounds, dx = (head.maxX-head.minX)*.12, dy = (head.maxY-head.minY)*.12;
        const overlap = b.minX < head.maxX-dx && b.maxX > head.minX+dx && b.minY < head.maxY-dy && b.maxY > head.minY+dy;
        expect(overlap, `${a.name}/${weapon.id}/${view}/${spec.timeMs}`).toBe(false);
      }
    }
  }
}, 120000);

for (const a of TOKEN_WEAPON_COMBAT) it.skipIf(!process.env.CHIBI_COMBAT_REVIEW || !!process.env.CHIBI_COMBAT_ONLY && !process.env.CHIBI_COMBAT_ONLY.split(",").includes(a.name))(`review and export ${a.name}`, () => {
  const out = resolve(folder, "combat-v2"); mkdirSync(out, { recursive: true });
  for (const [id, asset] of Object.entries(assets)) if (!asset.dataUri.startsWith("data:")) asset.dataUri = "data:image/png;base64," + readFileSync(resolve(folder, id.replace("token_atlas_", "") + ".png")).toString("base64");
  setVisualResources(resources);
  const clip = clips.find(c => c.name === a.name)!;
  const entity = tokenEntity(a.label, 0, { ...face, token_main: a.recommended }, a.name);
  const review = buildAnimationReview({ entity, template, clips, clip, items, options: { mode: "rig", showEquipment: true, markers: true, depthShading: true } });
  for (const sheet of review.sheets) {
    writeFileSync(resolve(out, `${a.name}-${sheet.facing}.svg`), sheet.svg);
    writeFileSync(resolve(out, `${a.name}-${sheet.facing}.png`), new Resvg(sheet.svg, { fitTo: { mode: "width", value: 960 } }).render().asPng());
  }
  writeFileSync(resolve(out, `${a.name}-review.json`), JSON.stringify(review.report, null, 2));
  for (const view of ["right", "left"] as const) {
    entity.appearance!.view = view;
    const plan = exportFramePlan(entity, template, clips, [clip.id]);
    const scenes = plan.map(spec => evaluateExportScene(entity, template, clips, items, [], spec, undefined, resources));
    const camera = exportCamera(scenes, .12), cols = 8, rows = Math.ceil(plan.length/cols), size = 192;
    const registry = createSvgAssetRegistry(`${a.name}-${view}`);
    const cells = scenes.map((scene,i) => `<g transform="translate(${i%cols*size} ${Math.floor(i/cols)*size})">${composeFrameSvg(scene,camera,size,registry)}</g>`).join("");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${cols*size}" height="${rows*size}">${registry.definitions()}${cells}</svg>`;
    writeFileSync(resolve(out, `${a.name}-${view}-sprites.png`), new Resvg(svg).render().asPng());
    writeFileSync(resolve(out, `${a.name}-${view}-sprites.json`), JSON.stringify({ name:a.name, facing:view, fps:clip.fps, loops:false, durationMs:clip.durationMs, cols, rows, frameWidth:size, frameHeight:size, camera, recommendedItem:a.recommended, frames:plan.map((s,i) => ({x:i%cols*size,y:Math.floor(i/cols)*size,w:size,h:size,timeMs:s.timeMs,rootPivot:{x:-camera.x/camera.size*size,y:-camera.y/camera.size*size}})) },null,2));
  }
}, 120000);
afterAll(() => {
  if (process.env.CHIBI_COMBAT_REVIEW) writeFileSync(resolve(folder,"combat-v2/animations.json"), JSON.stringify(TOKEN_ANIMATIONS,null,2));
});
