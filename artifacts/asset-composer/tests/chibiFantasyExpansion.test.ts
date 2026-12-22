import { it, expect } from "vitest";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { Resvg } from "@resvg/resvg-js";
import atlases from "../public/asset-packs/chibi-tokens-v1/atlases.json";
import { TOKEN_MODULES, tokenItems, tokenEntity, tokenTemplate, tokenClips, tokenPreviewAssets } from "../src/data/chibiTokenPack";
import { enforceTokenEquipment, isTokenTwoHanded } from "../src/lib/chibiEquipment";
import { evaluateExportScene, composeFrameSvg } from "../src/lib/exportFrames";
import { createSvgAssetRegistry } from "../src/lib/visualRenderer";
import { ProjectSchema } from "../src/domain/schema";
import { TOKEN_WEAPON_COMBAT, TOKEN_WEAPON_ANIMATIONS } from "../src/data/chibiWeaponCombat";
import { TOKEN_WEAPON_ART } from "../src/data/chibiWeaponArt";
import { canonicalTokenAnimationName } from "../src/data/chibiTokenAnimations";

const pack = resolve("public/asset-packs/chibi-tokens-v1");
const modules = TOKEN_MODULES.filter(m => m.atlas.endsWith("_fantasy"));
function exportMetadata() {
  // Windows may memory-map imported JSON during Vitest. Publish only after the
  // process exits, using the Python packager, rather than rewriting a mapped file.
  writeFileSync(resolve(pack, `.modules-${process.pid}.pending`), JSON.stringify(TOKEN_MODULES,null,2));
  writeFileSync(resolve(pack, `.fantasy-items-${process.pid}.pending`), JSON.stringify(tokenItems().filter(i => i.tags.some(t => t.endsWith("_fantasy"))),null,2));
  writeFileSync(resolve(pack, `.token-items-${process.pid}.pending`), JSON.stringify(tokenItems(),null,2));
  writeFileSync(resolve(pack, `.weapon-orientation-${process.pid}.pending`), JSON.stringify(TOKEN_WEAPON_ART,null,2));
  writeFileSync(resolve(pack, `.weapon-animations-${process.pid}.pending`), JSON.stringify(Object.fromEntries(Object.keys(TOKEN_WEAPON_ANIMATIONS).map(id => [id, canonicalTokenAnimationName(TOKEN_WEAPON_ANIMATIONS[id])])),null,2));
}

it("registers 96 isolated fantasy modules with portable artwork and valid equipment", () => {
  expect(modules).toHaveLength(96);
  for (const m of modules) {
    const atlas = atlases[m.atlas];
    expect(atlas.rects).toHaveLength(8);
    expect(existsSync(resolve(pack, atlas.file))).toBe(true);
    const [x, y, w, h] = atlas.rects[m.index];
    expect(x).toBeGreaterThanOrEqual(0); expect(y).toBeGreaterThanOrEqual(0);
    expect(w).toBeGreaterThan(0); expect(h).toBeGreaterThan(0);
    expect(x + w).toBeLessThanOrEqual(atlas.width); expect(y + h).toBeLessThanOrEqual(atlas.height);
    expect(tokenTemplate().slots.some(s => s.id === m.slot)).toBe(true);
    expect(tokenTemplate().bones.some(b => b.id === m.bone)).toBe(true);
  }
  for (const index of [2, 6]) {
    const id = `token_item_swords_fantasy_${index}`;
    expect(isTokenTwoHanded(id)).toBe(true);
    const entity = tokenEntity("Воин", 0, { token_main: `swords_fantasy_${index}`, token_off: "weapons_6" });
    expect(enforceTokenEquipment(entity.slots, "token_main").find(s => s.slotId === "token_off")?.itemId).toBeNull();
  }
  expect(isTokenTwoHanded("token_item_swords_fantasy_0")).toBe(false);
});

it.skipIf(!process.env.CHIBI_VALIDATE_PACKAGE)("validates the packaged project and all new item/animation references", () => {
  const project = ProjectSchema.parse(JSON.parse(readFileSync(resolve(pack,"asset-composer-project.json"),"utf8")));
  const bindings = JSON.parse(readFileSync(resolve(pack,"weapon-animations.json"),"utf8"));
  expect(Object.keys(bindings).sort()).toEqual(Object.keys(TOKEN_WEAPON_ANIMATIONS).sort());
  for (const [id, name] of Object.entries(TOKEN_WEAPON_ANIMATIONS)) {
    expect(bindings[id]).toBe(canonicalTokenAnimationName(name));
    expect(project.items.find(i => i.id === `token_item_${id}`)!.tags).toContain(`token-weapon-animation:${bindings[id]}`);
    for (const t of project.templates.filter(t => t.skeletonFamily === "chibi_token_v1"))
      expect(project.animationClips.some(c => c.id === `${t.id}__${bindings[id]}`)).toBe(true);
  }
  expect(project.items.filter(i => i.id.startsWith("token_item_"))).toHaveLength(TOKEN_MODULES.length);
  for (const m of modules) {
    expect(project.items.some(i => i.id === `token_item_${m.id}`)).toBe(true);
    expect(project.assets?.[`token_atlas_${m.atlas}`]?.dataUri).toMatch(/^data:image\/png;base64,/);
  }
  for (const t of project.templates.filter(t => t.skeletonFamily === "chibi_token_v1")) for (const a of TOKEN_WEAPON_COMBAT) {
    expect(project.animationClips.some(c => c.id === `${t.id}__${canonicalTokenAnimationName(a.name)}` && c.templateId === t.id)).toBe(true);
    for (const facing of ["left","right"]) expect(existsSync(resolve(pack,`combat-v2/${a.name}-${facing}-sprites.png`))).toBe(true);
    expect(existsSync(resolve(pack,`combat-v2/${a.name}-review.json`))).toBe(true);
  }
});

it.skipIf(!process.env.CHIBI_FANTASY_EXPORT)("exports module metadata, project resources and static fitting sheets", () => {
  if (process.env.CHIBI_METADATA_ONLY) { exportMetadata(); return; }
  const assets = tokenPreviewAssets();
  for (const [id, a] of Object.entries(assets)) a.dataUri = "data:image/png;base64," + readFileSync(resolve(pack, id.replace("token_atlas_", "") + ".png")).toString("base64");
  const items = tokenItems(), template = tokenTemplate(), clips = tokenClips(template.id);
  const resources = { assets, documents: [] };
  for (const direction of ["right", "left"] as const) {
    const registry = createSvgAssetRegistry(`fantasy-${direction}`);
    const cells = modules.map((m, i) => {
      const selected = { token_eyes: "face_0", token_hair: m.slot === "token_brows" || m.slot === "token_eyes" ? "" : "hair_0", token_torso: "clothes_0", token_nose: "face_8", token_mouth: "face_plus_16", [m.slot]: m.id };
      const entity = tokenEntity(m.name, 0, selected);
      entity.appearance = { ...entity.appearance!, view: direction };
      const scene = evaluateExportScene(entity, template, clips, items, [], { key: m.id, clip: null, frame: 0, timeMs: 0 }, undefined, resources);
      return `<g transform="translate(${i % 8 * 240},${Math.floor(i / 8) * 260})">${composeFrameSvg(scene, { x: -145, y: -255, size: 290 }, 240, registry)}<text x="120" y="250" text-anchor="middle" fill="#ead9b7" font-family="sans-serif" font-size="12">${m.id}</text></g>`;
    }).join("");
    const height = Math.ceil(modules.length / 8) * 260;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="${height}">${registry.definitions()}<rect width="1920" height="${height}" fill="#28272a"/>${cells}</svg>`;
    writeFileSync(resolve(pack, `fantasy-fitting-${direction}.png`), new Resvg(svg).render().asPng());
  }
  const registry = createSvgAssetRegistry("fantasy-heroes");
  const heroes = Array.from({ length: 8 }, (_, i) => {
    const entity = tokenEntity(`Герой ${i + 1}`, i % 4, {
      token_hair: `hair_fantasy_${i}`, token_eyes: `eyes_fantasy_${i}`, token_brows: `brows_fantasy_${i}`,
      token_nose: "face_8", token_mouth: "face_plus_16",
      token_torso: `${i % 2 ? "armor" : "clothes"}_fantasy_${i}`,
      token_circlet: i % 2 ? "" : `jewels_fantasy_${i}`,
      token_headgear: i % 2 ? `helmets_fantasy_${i}` : "", token_main: `swords_fantasy_${i}`,
    });
    const scene = evaluateExportScene(entity, template, clips, items, [], { key: "hero", clip: null, frame: 0, timeMs: 0 }, undefined, resources);
    return `<g transform="translate(${i % 4 * 320},${Math.floor(i / 4) * 320})">${composeFrameSvg(scene, { x: -145, y: -270, size: 330 }, 320, registry)}</g>`;
  }).join("");
  const preview = `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="640">${registry.definitions()}<rect width="1280" height="640" fill="#28272a"/>${heroes}</svg>`;
  writeFileSync(resolve(pack, "fantasy-heroes-preview.png"), new Resvg(preview).render().asPng());
  const newRegistry = createSvgAssetRegistry("lips-axes-heroes");
  const newHeroes = Array.from({length:16},(_,i) => {
    const skin = i%4, t = tokenTemplate(skin), atlas = i<8 ? "axes_fantasy" : "axes_more_fantasy";
    const e = tokenEntity(`Воин ${i+1}`,skin,{token_eyes:`eyes_fantasy_${i%8}`,token_mouth:`${i<8 ? "lips_fantasy" : "lips_more_fantasy"}_${i%8}`,token_nose:"noses_extra_0",token_headgear:i%4===3 ? "" : `helmets_fantasy_${[4,7,3][i%4]}`,token_hair:`hair_fantasy_${i%8}`,token_torso:`armor_fantasy_${i%8}`,token_main:`${atlas}_${i%8}`});
    const scene = evaluateExportScene(e,t,tokenClips(t.id),items,[],{key:"new",clip:null,frame:0,timeMs:0},undefined,resources);
    return `<g transform="translate(${i%4*300} ${Math.floor(i/4)*300})">${composeFrameSvg(scene,{x:-150,y:-275,size:370},300,newRegistry)}</g>`;
  }).join("");
  const newPreview = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1200">${newRegistry.definitions()}<rect width="1200" height="1200" fill="#28272a"/>${newHeroes}</svg>`;
  writeFileSync(resolve(pack,"lips-axes-heroes.png"),new Resvg(newPreview).render().asPng());
  exportMetadata();
}, 120000);
