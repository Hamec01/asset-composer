import { fistOf, handLimit } from "../src/data/weaponReach";
import { TOKEN_WEAPON_ART, tokenWeaponArtPoint } from "../src/data/chibiWeaponArt";
import { TOKEN_ANIMATIONS_BEFORE_REACH } from "../src/data/chibiTokenAnimations";
import { refreshTokenPackDefinitions } from "../src/data/chibiTokenPack";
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
    expect(resolveClipPose(clip, 0).get("token_weapon")).toMatchObject({rotation:0});
    for (const track of clip.layers.flatMap(l => l.tracks)) {
      expect(template.bones.some(b => b.id === track.boneId)).toBe(true);
      expect(track.keyframes[0].timeMs).toBe(0); expect(track.keyframes.at(-1)!.timeMs).toBe(clip.durationMs);
    }
  }
});

it("keeps the fist on the handle by the body through every exported frame of every blow and block", () => {
  // The owner's law: 45 in a blow and a block, 60 in a lunge; only the blade reaches further (src/data/weaponReach.ts).
  const blows = clips.filter(c => handLimit(c.name) !== null && c.layers.some(l => l.tracks.some(t => t.boneId === "token_weapon"))); expect(blows.length).toBeGreaterThanOrEqual(55);
  for (const clip of blows) for (let ms = 0; ms <= clip.durationMs; ms += 1000 / clip.fps) {
    const pose = resolveClipPose(clip, ms).get("token_weapon")!, fist = fistOf(pose);
    expect(Math.hypot(fist.x, fist.y), `${clip.name}/${Math.round(ms)}`).toBeLessThanOrEqual(handLimit(clip.name)!);
  }
  for (const a of TOKEN_WEAPON_COMBAT) expect(handLimit(a.name), a.name).not.toBeNull();
  for (const name of ["bow_attack", "longbow_shoot", "axe_chop", "walk", "idle", "knockdown"]) expect(handLimit(name), name).toBeNull();
});
it("has the handle of every striking weapon at the bone the fist is on", () => {
  for (const id of new Set([...TOKEN_WEAPON_COMBAT.map(a => a.recommended), ...TOKEN_MODULES.filter(m => /^(axes_|arsenal_|artalon_weapons_)/.test(m.id)).map(m => m.id)])) {
    const m = TOKEN_MODULES.find(m => m.id === id)!, [gx] = tokenWeaponArtPoint(id, TOKEN_WEAPON_ART[id].grip); expect(Math.abs(m.x + (gx - .5) * m.width), id).toBeLessThan(9);
  }
});
it("gives a saved project the pack's own blow again and leaves an authored one", () => {
  const old = structuredClone(TOKEN_ANIMATIONS_BEFORE_REACH.find(c => c.name === "iron_sword_attack_slash")!); Object.assign(old, { templateId: template.id, id: `${template.id}__${old.name}` });
  const own = structuredClone(old); own.id = `${template.id}__mace_attack_smash`; own.name = "mace_attack_smash"; own.layers[0].tracks[0].keyframes[1].transform.tx = 3;
  const project = { templates: [], items: [], entities: [], animationClips: [old, own] } as unknown as Parameters<typeof refreshTokenPackDefinitions>[0]; refreshTokenPackDefinitions(project);
  expect(project.animationClips[0].layers).toEqual(clips.find(c => c.name === old.name)!.layers); expect(project.animationClips[1].layers).toEqual(own.layers);
});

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
