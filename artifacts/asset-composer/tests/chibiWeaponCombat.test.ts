import { it, expect, afterAll } from "vitest";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { Resvg } from "@resvg/resvg-js";
import { TOKEN_WEAPON_COMBAT, TOKEN_WEAPON_ANIMATIONS } from "../src/data/chibiWeaponCombat";
import { TOKEN_ANIMATIONS, tokenRecommendedItem, tokenWeaponAnimationName } from "../src/data/chibiTokenAnimations";
import { TOKEN_MODULES, tokenEntity, tokenTemplate, tokenClips, tokenItems, tokenPreviewAssets } from "../src/data/chibiTokenPack";
import { isTokenCombat, tokenTaskMatches } from "../src/data/chibiWorkAnimations";
import { evaluateExportScene, composeFrameSvg, exportFramePlan, exportCamera } from "../src/lib/exportFrames";
import { resolveClipPose } from "../src/lib/animationRuntime";
import { buildAnimationReview } from "../src/lib/animationReview";
import { setVisualResources } from "../src/lib/visualContent";
import { createSvgAssetRegistry } from "../src/lib/visualRenderer";
import { validateAnimationDepth } from "../src/lib/headClearance";
import { animationMotionSignature } from "../src/lib/animationDuplicates";
import { isTokenTwoHanded } from "../src/lib/chibiEquipment";

const folder = resolve("public/asset-packs/chibi-tokens-v1");
// Retain regression coverage for legacy timing variants as well as the catalog.
const template = tokenTemplate(), clips = tokenClips(template.id, true), items = tokenItems();
const assets = tokenPreviewAssets(), resources = { assets, documents: [] };
const face = { token_eyes: "eyes_fantasy_2", token_nose: "noses_extra_0", token_mouth: "lips_fantasy_0", token_headgear: "helmets_fantasy_3", token_torso: "armor_fantasy_2" };

it("gives all 36 weapons different canonical attacks, retains bindings in saved items and selects the attack on creation", () => {
  const weapons = TOKEN_MODULES.filter(m => m.slot === "token_main" && (m.atlas.startsWith("arsenal_") || m.atlas.startsWith("axes_") || m.atlas === "swords_fantasy" || m.atlas === "weapons"));
  expect(weapons).toHaveLength(36);
  expect(Object.keys(TOKEN_WEAPON_ANIMATIONS).sort()).toEqual(weapons.map(m => m.id).sort());
  const signatures = weapons.map(m => {
    const name = tokenWeaponAnimationName(m.id)!;
    expect(tokenWeaponAnimationName(`token_item_${m.id}`)).toBe(name);
    const clip = TOKEN_ANIMATIONS.find(c => c.name === name)!;
    expect(clip, m.id).toBeDefined();
    expect(clip.loops).toBe(false);
    const entity = tokenEntity(m.name, 0, { token_main: m.id });
    expect(entity.activeAnimationClipId).toBe(`${template.id}__${name}`);
    expect(items.find(i => i.id === `token_item_${m.id}`)!.tags).toContain(`token-weapon-animation:${name}`);
    const saved = JSON.parse(JSON.stringify(entity));
    expect(saved.activeAnimationClipId).toBe(entity.activeAnimationClipId);
    const boundClip = clips.find(c => c.name === name)!;
    for (const view of ["right", "left"] as const) {
      entity.appearance!.view = view;
      for (const spec of exportFramePlan(entity, template, clips, [boundClip.id])) {
        const scene = evaluateExportScene(entity, template, clips, items, [], spec, undefined, resources);
        const head = scene.visuals.find(v => v.anatomicalBody && v.boneId === "head")!.worldBounds;
        const main = scene.visuals.find(v => v.slotId === "token_main")!;
        const b = main.worldBounds, dx = (head.maxX-head.minX)*.12, dy = (head.maxY-head.minY)*.12;
        expect(b.minX < head.maxX-dx && b.maxX > head.minX+dx && b.minY < head.maxY-dy && b.maxY > head.minY+dy, `${m.id}/${view}/${spec.timeMs}`).toBe(false);
      }
    }
    return animationMotionSignature(clip);
  });
  expect(new Set(signatures).size).toBe(weapons.length);
  expect(tokenWeaponAnimationName("weapons_7")).toBeNull();
  expect(tokenEntity("Ручной выбор", 0, { token_main: "weapons_2" }, "idle").activeAnimationClipId).toBe(`${template.id}__idle`);
});

it("keeps six arsenal weapons bound to unique canonical motions and preserves two-handed equipment rules", () => {
  const arsenal = TOKEN_MODULES.filter(m => m.atlas.startsWith("arsenal_"));
  expect(arsenal).toHaveLength(6);
  const signatures = arsenal.map(m => {
    const action = TOKEN_WEAPON_COMBAT.find(a => a.recommended === m.id)!;
    const clip = TOKEN_ANIMATIONS.find(c => c.name === action.name)!;
    expect(clip, m.id).toBeDefined();
    expect(items.some(item => item.id === `token_item_${m.id}`)).toBe(true);
    const entity = tokenEntity(m.name, 0, { token_main: m.id, token_off: "weapons_6" }, action.name);
    expect(entity.activeAnimationClipId).toBe(`${template.id}__${action.name}`);
    expect(!!entity.slots.find(s => s.slotId === "token_off")?.itemId).toBe(!isTokenTwoHanded(`token_item_${m.id}`));
    return animationMotionSignature(clip);
  });
  expect(new Set(signatures).size).toBe(6);
});

it("provides forty distinct attacks/blocks with explicit phases, valid depth and a complete recovery", () => {
  expect(TOKEN_WEAPON_COMBAT).toHaveLength(40);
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
  const weapons = TOKEN_MODULES.filter(m => m.slot === "token_main" && (m.atlas === "weapons" || m.atlas === "swords_fantasy" || m.atlas === "axes_fantasy" || m.atlas === "axes_more_fantasy" || m.atlas.startsWith("arsenal_")));
  for (const a of TOKEN_WEAPON_COMBAT) {
    const clip = clips.find(c => c.name === a.name)!;
    const compatible = a.recommended.startsWith("arsenal_") || a.recommended.startsWith("weapons_") ? weapons.filter(w => w.id === a.recommended)
      : weapons.filter(w => w.atlas !== "weapons" && !w.atlas.startsWith("arsenal_") && (w.atlas === "swords_fantasy") === (a.family === "sword"));
    for (const weapon of compatible) for (const view of ["right", "left"] as const) {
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

const reviewActions = [...TOKEN_WEAPON_COMBAT,
  { name: "bow_attack", label: "Лук · выстрел", recommended: "weapons_0" },
  { name: "spear_attack", label: "Копьё · выпад", recommended: "weapons_1" },
];
for (const a of reviewActions) it.skipIf(!process.env.CHIBI_COMBAT_REVIEW || !!process.env.CHIBI_COMBAT_ONLY && !process.env.CHIBI_COMBAT_ONLY.split(",").includes(a.name))(`review and export ${a.name}`, () => {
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
