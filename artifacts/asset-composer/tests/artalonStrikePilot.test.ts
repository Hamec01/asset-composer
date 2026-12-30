// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { Resvg } from "@resvg/resvg-js";
import {
  TOKEN_MODULES,
  tokenClips,
  tokenEntity,
  tokenItems,
  tokenPreviewAssets,
  tokenTemplate,
} from "../src/data/chibiTokenPack";
import {
  ARTALON_FLURRY_THRUST_MS,
  ARTALON_SLAM_IMPACT_MS,
  SPEAR_SHIELD_THRUST_IMPACT_MS,
} from "../src/data/artalonSkillAnimations";
import { isTokenTwoHanded } from "../src/lib/chibiEquipment";
import { resolveClipPose } from "../src/lib/animationRuntime";
import { validateAnimationDepth } from "../src/lib/headClearance";
import { evaluateExportScene, composeFrameSvg } from "../src/lib/exportFrames";
import { buildAnimationReview } from "../src/lib/animationReview";
import { setVisualResources } from "../src/lib/visualContent";
import { createSvgAssetRegistry } from "../src/lib/visualRenderer";
import { ProjectSchema } from "../src/domain/schema";
import { useStore } from "../src/store";

const packFolder = resolve("public/asset-packs/chibi-tokens-v1");
const outDir = "D:/TheEnd/engine/art-reviews/artalon-strike-pilot";
const fxDir = "D:/TheEnd/engine/assets/skill-fx-v1";

const warriorSlots = {
  token_torso: "artalon_armor_0",
  token_headgear: "telfaren_headgear_2",
  token_hair: "telfaren_hair_2",
  token_eyes: "telfaren_eyes_3",
  token_nose: "telfaren_noses_4",
  token_mouth: "telfaren_lips_2",
};

describe("Artalon strike pilot & step 2", () => {
  it("registers one-handed spear, tower shield and all 9 skill/knockdown clips with exact continuity", () => {
    const shield = TOKEN_MODULES.find(m => m.id === "artalon_tower_shield");
    const spear = TOKEN_MODULES.find(m => m.id === "artalon_spear");
    expect(shield).toBeDefined();
    expect(spear).toBeDefined();
    expect(shield!.height).toBeGreaterThanOrEqual(125);
    expect(shield!.height).toBeLessThanOrEqual(135);
    expect(isTokenTwoHanded("token_item_artalon_spear")).toBe(false);

    const template = tokenTemplate(0);
    const clips = tokenClips(template.id);
    const items = tokenItems();
    const byName = (n: string) => clips.find(c => c.name === n)!;
    const ready = byName("artalon_ready");
    const raise = byName("artalon_raise");
    const hold = byName("artalon_hold");
    const slam = byName("artalon_slam");
    const flurry = byName("artalon_flurry");
    const thrust = byName("spear_shield_thrust");
    const knockdown = byName("knockdown");
    const lying = byName("lying");
    const getUp = byName("get_up");
    const idle = byName("idle");

    expect(ready.durationMs).toBe(250);
    expect(raise.durationMs).toBe(350);
    expect(hold.durationMs).toBe(1000);
    expect(hold.loops).toBe(true);
    expect(slam.durationMs).toBe(300);
    expect(flurry.durationMs).toBe(800);
    expect(thrust.durationMs).toBe(500);
    expect(knockdown.durationMs).toBe(400);
    expect(lying.durationMs).toBe(1200);
    expect(lying.loops).toBe(true);
    expect(getUp.durationMs).toBe(600);
    expect(ARTALON_SLAM_IMPACT_MS).toBe(100);
    expect(ARTALON_FLURRY_THRUST_MS).toEqual([100, 300, 500, 700]);
    expect(SPEAR_SHIELD_THRUST_IMPACT_MS).toBe(210);

    const allNine = [ready, raise, hold, slam, flurry, thrust, knockdown, lying, getUp];
    for (const c of allNine) {
      expect(validateAnimationDepth(c)).toEqual([]);
    }

    // Exact continuity across clip boundaries and seamless loops
    for (const boneId of ["root", "chest", "head", "token_offhand", "token_weapon"]) {
      expect(resolveClipPose(ready, ready.durationMs).get(boneId)).toEqual(resolveClipPose(raise, 0).get(boneId));
      expect(resolveClipPose(raise, raise.durationMs).get(boneId)).toEqual(resolveClipPose(hold, 0).get(boneId));
      expect(resolveClipPose(hold, hold.durationMs).get(boneId)).toEqual(resolveClipPose(hold, 0).get(boneId));
      expect(resolveClipPose(hold, hold.durationMs).get(boneId)).toEqual(resolveClipPose(slam, 0).get(boneId));
      expect(resolveClipPose(slam, slam.durationMs).get(boneId)).toEqual(resolveClipPose(flurry, 0).get(boneId));
      expect(resolveClipPose(knockdown, knockdown.durationMs).get(boneId)).toEqual(resolveClipPose(lying, 0).get(boneId));
      expect(resolveClipPose(lying, lying.durationMs).get(boneId)).toEqual(resolveClipPose(lying, 0).get(boneId));
      expect(resolveClipPose(lying, lying.durationMs).get(boneId)).toEqual(resolveClipPose(getUp, 0).get(boneId));
      expect(resolveClipPose(getUp, getUp.durationMs).get(boneId)).toEqual(resolveClipPose(idle, 0).get(boneId) ?? { tx: 0, ty: 0, rotation: 0, scaleX: 1, scaleY: 1 });
    }

    // Works with tower shield + spear AND empty-handed enemy for knockdown/lying/get_up
    const warrior = tokenEntity("Арталонец", 0, { ...warriorSlots, token_main: "artalon_spear", token_off: "artalon_tower_shield" }, "artalon_ready");
    const unarmed = tokenEntity("Враг без оружия", 1, { token_torso: "clothes_0", token_eyes: "face_0", token_mouth: "mouth_male_thin" }, "knockdown");
    for (const view of ["right", "left"] as const) {
      warrior.appearance!.view = view;
      unarmed.appearance!.view = view;
      for (const c of allNine) {
        warrior.activeAnimationClipId = c.id;
        const s = evaluateExportScene(warrior, template, clips, items, [], { key: c.name, clip: c, frame: 0, timeMs: c.durationMs * 0.5 });
        expect(s.visuals.some(v => v.slotId === "token_main")).toBe(true);
        expect(s.visuals.some(v => v.slotId === "token_off")).toBe(true);
      }
      for (const c of [knockdown, lying, getUp]) {
        unarmed.activeAnimationClipId = c.id;
        const s = evaluateExportScene(unarmed, template, clips, items, [], { key: c.name, clip: c, frame: 0, timeMs: c.durationMs * 0.5 });
        expect(s.visuals.length).toBeGreaterThan(0);
      }
    }
  });

  it.skipIf(!process.env.ARTALON_PILOT_REVIEW)("renders live VFX composite, flurry/knockdown strips, X-Ray and updated project", () => {
    mkdirSync(outDir, { recursive: true });
    const assets = tokenPreviewAssets();
    for (const [, a] of Object.entries(assets)) {
      const file = a.dataUri.split("/").at(-1)!;
      a.dataUri = "data:image/png;base64," + readFileSync(resolve(packFolder, file)).toString("base64");
    }
    const resources = { assets, documents: [] };
    setVisualResources(resources);

    const template = tokenTemplate(0);
    const clips = tokenClips(template.id);
    const items = tokenItems();

    const towerWarrior = tokenEntity("Гильденфорт · ростовой щит и копьё", 0, {
      ...warriorSlots,
      token_main: "artalon_spear",
      token_off: "artalon_tower_shield",
    }, "artalon_ready");
    const roundWarrior = tokenEntity("Гильденфорт · круглый щит (образец)", 0, {
      ...warriorSlots,
      token_main: "artalon_spear",
      token_off: "weapons_6",
    }, "idle");
    const enemy = tokenEntity("Враг · падение / лежит / встаёт", 1, {
      token_torso: "armor_fantasy_3",
      token_headgear: "helmets_0",
      token_eyes: "face_5",
      token_mouth: "mouth_male_thin",
      token_main: "weapons_2",
      token_off: "weapons_6",
    }, "knockdown");

    const grassBg = `<defs>
      <linearGradient id="meadow" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#3c5234"/>
        <stop offset="55%" stop-color="#4e693c"/>
        <stop offset="100%" stop-color="#3b512e"/>
      </linearGradient>
    </defs>`;
    const cam = { x: -210, y: -275, size: 420 };

    // 1. Live VFX + Warrior composite sheet (shield_hold_dust, shield_slam_wave frames, spear_flurry)
    const waveB64 = readFileSync(resolve(fxDir, "shield_slam_wave.png")).toString("base64");
    const holdB64 = readFileSync(resolve(fxDir, "shield_hold_dust.png")).toString("base64");
    const flurryB64 = readFileSync(resolve(fxDir, "spear_flurry.png")).toString("base64");

    const regFx = createSvgAssetRegistry("artalon-vfx");
    const fxW = 380, fxH = 340;
    const fxShots: { title: string; clipName: string; timeMs: number; fx: "hold" | "wave" | "flurry"; fxFrame: number }[] = [
      { title: "artalon_hold + shield_hold_dust (кадр 3)", clipName: "artalon_hold", timeMs: 350, fx: "hold", fxFrame: 2 },
      { title: "artalon_slam 0.1с + shield_slam_wave (кадр 1)", clipName: "artalon_slam", timeMs: 100, fx: "wave", fxFrame: 0 },
      { title: "artalon_slam 0.18с + shield_slam_wave (кадр 3)", clipName: "artalon_slam", timeMs: 180, fx: "wave", fxFrame: 2 },
      { title: "artalon_slam 0.28с + shield_slam_wave (кадр 5)", clipName: "artalon_slam", timeMs: 280, fx: "wave", fxFrame: 4 },
      { title: "artalon_flurry (укол 1) + shield_slam_wave (кадр 7)", clipName: "artalon_flurry", timeMs: 100, fx: "wave", fxFrame: 6 },
      { title: "artalon_flurry (укол 3) + spear_flurry (след 3)", clipName: "artalon_flurry", timeMs: 500, fx: "flurry", fxFrame: 2 },
    ];
    towerWarrior.appearance!.view = "right";
    const fxCells = fxShots.map((shot, i) => {
      const col = i % 3, row = Math.floor(i / 3);
      const clip = clips.find(c => c.name === shot.clipName)!;
      towerWarrior.activeAnimationClipId = clip.id;
      const scene = evaluateExportScene(towerWarrior, template, clips, items, [], { key: `fx-${i}`, clip, frame: 0, timeMs: shot.timeMs }, undefined, resources);
      const gx = col * fxW, gy = row * fxH;
      const footY = Math.round((275 / 420) * fxW); // where root y=0 lands
      const clipId = `fxclip_${i}`;
      let fxLayerUnder = "";
      let fxLayerOver = "";
      if (shot.fx === "wave") {
        // Scale 640px wave to fit nicely around 3m radius in preview (~360px wide)
        const dw = 360, dh = 360;
        const dx = fxW / 2 - dw / 2 + 28;
        const dy = footY - dh / 2;
        fxLayerOver = `<clipPath id="${clipId}"><rect x="${dx}" y="${dy}" width="${dw}" height="${dh}"/></clipPath>
          <g clip-path="url(#${clipId})"><image x="${dx - shot.fxFrame * dw}" y="${dy}" width="${dw * 9}" height="${dh}" href="data:image/png;base64,${waveB64}"/></g>`;
      } else if (shot.fx === "hold") {
        const dw = 220, dh = 220;
        const dx = fxW / 2 - dw / 2;
        const dy = footY - dh * (192 / 256);
        fxLayerOver = `<clipPath id="${clipId}"><rect x="${dx}" y="${dy}" width="${dw}" height="${dh}"/></clipPath>
          <g clip-path="url(#${clipId})"><image x="${dx - shot.fxFrame * dw}" y="${dy}" width="${dw * 8}" height="${dh}" href="data:image/png;base64,${holdB64}"/></g>`;
      } else if (shot.fx === "flurry") {
        const dw = 180, dh = 54;
        const dx = fxW / 2 + 25;
        const dy = footY - 82;
        fxLayerOver = `<g transform="translate(${dx} ${dy}) rotate(14)">
          <clipPath id="${clipId}"><rect x="0" y="0" width="${dw}" height="${dh}"/></clipPath>
          <g clip-path="url(#${clipId})"><image x="${-shot.fxFrame * dw}" y="0" width="${dw * 4}" height="${dh}" href="data:image/png;base64,${flurryB64}"/></g>
        </g>`;
      }
      return `<g transform="translate(${gx} ${gy})">
        <rect x="4" y="4" width="${fxW - 8}" height="${fxH - 8}" rx="10" fill="url(#meadow)" stroke="#24301e" stroke-width="2"/>
        <ellipse cx="${fxW / 2}" cy="${footY + 4}" rx="90" ry="20" fill="#1e2b18" opacity="0.4"/>
        ${fxLayerUnder}
        ${composeFrameSvg(scene, cam, fxW, regFx)}
        ${fxLayerOver}
        <rect x="10" y="${fxH - 36}" width="${fxW - 20}" height="28" rx="6" fill="#171b14" opacity="0.84"/>
        <text x="16" y="${fxH - 18}" fill="#f3ebd8" font-family="Segoe UI, sans-serif" font-size="13" font-weight="600">${shot.title}</text>
      </g>`;
    }).join("");
    const fxSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${fxW * 3}" height="${fxH * 2}">${grassBg}${regFx.definitions()}<rect width="100%" height="100%" fill="#222b1e"/>${fxCells}</svg>`;
    writeFileSync(resolve(outDir, "vfx-preview.png"), new Resvg(fxSvg).render().asPng());

    // 2. Step 2 animations strip (artalon_flurry, spear_shield_thrust, knockdown, lying, get_up)
    const step2Seq: { ent: typeof towerWarrior; clip: string; ms: number; label: string }[] = [
      { ent: towerWarrior, clip: "artalon_flurry", ms: 100, label: "flurry укол 1 (0.1с)" },
      { ent: towerWarrior, clip: "artalon_flurry", ms: 300, label: "flurry укол 2 (0.3с)" },
      { ent: towerWarrior, clip: "artalon_flurry", ms: 500, label: "flurry укол 3 (0.5с)" },
      { ent: towerWarrior, clip: "artalon_flurry", ms: 700, label: "flurry укол 4 (0.7с)" },
      { ent: towerWarrior, clip: "spear_shield_thrust", ms: 110, label: "thrust замах" },
      { ent: towerWarrior, clip: "spear_shield_thrust", ms: 210, label: "thrust укол (0.21с)" },
      { ent: enemy, clip: "knockdown", ms: 160, label: "knockdown полёт" },
      { ent: enemy, clip: "knockdown", ms: 400, label: "knockdown упал" },
      { ent: enemy, clip: "lying", ms: 350, label: "lying оглушён (жив)" },
      { ent: enemy, clip: "get_up", ms: 160, label: "get_up переворот" },
      { ent: enemy, clip: "get_up", ms: 320, label: "get_up опора" },
      { ent: enemy, clip: "get_up", ms: 600, label: "get_up встал (=idle)" },
    ];
    for (const view of ["right", "left"] as const) {
      const reg2 = createSvgAssetRegistry(`step2-${view}`);
      const w = 260, h = 300;
      const body = step2Seq.map((s, i) => {
        const col = i % 6, row = Math.floor(i / 6);
        const clip = clips.find(c => c.name === s.clip)!;
        s.ent.appearance!.view = view;
        s.ent.activeAnimationClipId = clip.id;
        const scene = evaluateExportScene(s.ent, template, clips, items, [], { key: `s2-${view}-${i}`, clip, frame: 0, timeMs: s.ms }, undefined, resources);
        return `<g transform="translate(${col * w} ${row * h})">
          <rect x="3" y="3" width="${w - 6}" height="${h - 6}" rx="8" fill="url(#meadow)" stroke="#24301e"/>
          <ellipse cx="${w / 2}" cy="${Math.round(275 * w / 420)}" rx="68" ry="15" fill="#1b2616" opacity="0.45"/>
          ${composeFrameSvg(scene, cam, w, reg2)}
          <rect x="8" y="${h - 32}" width="${w - 16}" height="24" rx="5" fill="#161a13" opacity="0.82"/>
          <text x="14" y="${h - 15}" fill="#f3ebd8" font-family="Segoe UI, sans-serif" font-size="12.5">${s.label} · ${view}</text>
        </g>`;
      }).join("");
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w * 6}" height="${h * 2}">${grassBg}${reg2.definitions()}<rect width="100%" height="100%" fill="#222b1e"/>${body}</svg>`;
      writeFileSync(resolve(outDir, `flurry-and-knockdown-${view}.png`), new Resvg(svg).render().asPng());
    }

    // 3. Full All-Cities Artalon Showcase on grass (Gildenfort Legionary, Gildenfort Officer, Drakkenholm, Harrowdell)
    const gildenfortLegionary = tokenEntity("Легионер Гильденфорта · ростовой щит", 0, {
      ...warriorSlots,
      token_torso: "artalon_cuirass",
      token_headgear: "artalon_helm",
      token_main: "artalon_spear",
      token_off: "artalon_tower_shield",
    }, "idle");
    const gildenfortOfficer = tokenEntity("Офицер Гильденфорта", 0, {
      ...warriorSlots,
      token_torso: "artalon_officer_cuirass",
      token_headgear: "artalon_officer_helm",
      token_main: "artalon_officer_spear",
      token_off: "artalon_round_shield",
    }, "idle");
    const drakkenholmWarrior = tokenEntity("Кузнечный легионер Драккенхольма", 0, {
      ...warriorSlots,
      token_torso: "artalon_armor_2",
      token_headgear: "drakkenholm_mask_helm",
      token_main: "artalon_weapons_3",
      token_off: "drakkenholm_tower_shield",
    }, "idle");
    const harrowdellWarrior = tokenEntity("Воин порта Харроуделла", 0, {
      ...warriorSlots,
      token_torso: "artalon_armor_6",
      token_headgear: "telfaren_headgear_6",
      token_main: "artalon_spear",
      token_off: "harrowdell_shield",
    }, "idle");

    const regShow = createSvgAssetRegistry("artalon-all-cities");
    const shW = 320, shH = 360;
    const showShots: { title: string; sub: string; ent: typeof gildenfortLegionary; clip: string; ms: number; view: "right" | "left" }[] = [
      { title: "Гильденфорт · легионер", sub: "artalon_cuirass + helm + tower_shield", ent: gildenfortLegionary, clip: "idle", ms: 0, view: "right" },
      { title: "Гильденфорт · офицер", sub: "officer_cuirass + officer_helm + round", ent: gildenfortOfficer, clip: "idle", ms: 0, view: "right" },
      { title: "Драккенхольм · кузнецы", sub: "artalon_armor_2 + mask_helm + tower", ent: drakkenholmWarrior, clip: "idle", ms: 0, view: "right" },
      { title: "Харроуделл · порт", sub: "artalon_armor_6 + harrowdell_shield", ent: harrowdellWarrior, clip: "idle", ms: 0, view: "right" },
      { title: "Драккенхольм · удар щитом", sub: "artalon_slam (0.1с) с ростовым щитом", ent: drakkenholmWarrior, clip: "artalon_slam", ms: 100, view: "right" },
      { title: "Офицер · профиль влево", sub: "spear_shield_thrust (0.21с) LEFT", ent: gildenfortOfficer, clip: "spear_shield_thrust", ms: 210, view: "left" },
    ];
    const showBody = showShots.map((s, i) => {
      const col = i % 3, row = Math.floor(i / 3);
      const clip = clips.find(c => c.name === s.clip)!;
      s.ent.appearance!.view = s.view;
      s.ent.activeAnimationClipId = clip.id;
      const scene = evaluateExportScene(s.ent, template, clips, items, [], { key: `show-${i}`, clip, frame: 0, timeMs: s.ms }, undefined, resources);
      return `<g transform="translate(${col * shW} ${row * shH})">
        <rect x="4" y="4" width="${shW - 8}" height="${shH - 8}" rx="10" fill="url(#meadow)" stroke="#24301e" stroke-width="2"/>
        <ellipse cx="${shW / 2}" cy="${Math.round(275 * shW / 420)}" rx="84" ry="18" fill="#1e2b18" opacity="0.42"/>
        ${composeFrameSvg(scene, cam, shW, regShow)}
        <rect x="10" y="${shH - 52}" width="${shW - 20}" height="42" rx="6" fill="#171b14" opacity="0.84"/>
        <text x="16" y="${shH - 33}" fill="#f3ebd8" font-family="Segoe UI, sans-serif" font-size="14" font-weight="700">${s.title}</text>
        <text x="16" y="${shH - 16}" fill="#c6bc9e" font-family="Segoe UI, sans-serif" font-size="12">${s.sub}</text>
      </g>`;
    }).join("");
    writeFileSync(resolve(outDir, "artalon-all-cities-showcase.png"), new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="${shW * 3}" height="${shH * 2}">${grassBg}${regShow.definitions()}<rect width="100%" height="100%" fill="#222b1e"/>${showBody}</svg>`).render().asPng());

    // 4. Updated native Asset Composer project with all three cities + enemy + all 9 clips
    for (const ent of [gildenfortLegionary, gildenfortOfficer, drakkenholmWarrior, harrowdellWarrior, towerWarrior, roundWarrior, enemy]) {
      ent.appearance!.view = "right";
    }
    gildenfortLegionary.activeAnimationClipId = `${template.id}__artalon_slam`;
    const p = structuredClone(useStore.getState().project);
    Object.assign(p, {
      name: "THE END · Арталон · все три города и Удар арталонца",
      assets,
      templates: [template],
      entities: [gildenfortLegionary, gildenfortOfficer, drakkenholmWarrior, harrowdellWarrior, towerWarrior, roundWarrior, enemy],
      animationClips: clips,
      items,
      stateMachines: [],
      spriteDocuments: [],
      activeEntityId: gildenfortLegionary.id,
    });
    ProjectSchema.parse(p);
    writeFileSync(resolve(outDir, "asset-composer-project.json"), JSON.stringify(p));
  }, 120000);
});
