// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { Resvg } from "@resvg/resvg-js";
import raceModules from "../public/asset-packs/chibi-tokens-v1/races-v1.json";
import {
  TOKEN_MODULES,
  tokenClips,
  tokenEntity,
  tokenItems,
  tokenPreviewAssets,
  tokenTemplate,
} from "../src/data/chibiTokenPack";
import { evaluateExportScene, composeFrameSvg } from "../src/lib/exportFrames";
import { setVisualResources } from "../src/lib/visualContent";
import { createSvgAssetRegistry } from "../src/lib/visualRenderer";
import { ProjectSchema } from "../src/domain/schema";
import { useStore } from "../src/store";

const packFolder = resolve("public/asset-packs/chibi-tokens-v1");
const outDir = "D:/TheEnd/engine/art-reviews/races-v1";

describe("Modular chibi races (Skeletons, Dwarves, Elves)", () => {
  it("registers all 95 modular race assets and hides flesh body under skeleton torsos", () => {
    expect(raceModules).toHaveLength(95);
    for (const m of raceModules) {
      expect(TOKEN_MODULES.some(t => t.id === m.id), m.id).toBe(true);
    }
    const template = tokenTemplate(0);
    const clips = tokenClips(template.id);
    const items = tokenItems();
    const idle = clips.find(c => c.name === "idle")!;

    const skel = tokenEntity("Скелет-воин", 0, {
      token_headshape: "skeleton_skulls_3",
      token_eyes: "skeleton_eyes_0",
      token_torso: "skeleton_bodies_0",
      token_main: "weapons_2",
      token_off: "weapons_6",
    }, "idle");
    const scene = evaluateExportScene(skel, template, clips, items, [], { key: "skel", clip: idle, frame: 0, timeMs: 0 });
    expect(scene.visuals.some(v => v.id === "part__token_head")).toBe(false);
    expect(scene.visuals.some(v => v.id === "part__token_body")).toBe(false);
    expect(scene.visuals.some(v => v.slotId === "token_headshape")).toBe(true);
    expect(scene.visuals.some(v => v.slotId === "token_torso")).toBe(true);
  });

  it.skipIf(!process.env.RACES_REVIEW)("renders 9-character 3-race showcase on grass and native Asset Composer project", () => {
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
    const idle = clips.find(c => c.name === "idle")!;

    const makeDwarf = (name: string, skin: number, slots: Record<string, string>) => {
      // Dwarves: shorter height (stature = 0.84) + fuller stocky build (fat = 0.52, muscle = 0.38), adult age so full beards render
      const e = tokenEntity(name, skin, slots, "idle", {}, "male", "adult");
      e.appearance = { ...e.appearance!, stature: 0.84, fat: 0.52, muscle: 0.38 };
      return e;
    };

    const roster = [
      // Row 1: Skeletons (with weapons & shields!)
      {
        title: "Скелет · страж",
        sub: "целый череп + бирюза + рёбра + меч",
        ent: tokenEntity("Скелет · страж", 0, {
          token_headshape: "skeleton_skulls_0", token_eyes: "skeleton_eyes_0",
          token_torso: "skeleton_bodies_0", token_main: "weapons_2", token_off: "weapons_6",
        }, "idle"),
      },
      {
        title: "Скелет · треснутый",
        sub: "треснутый череп + угли + плащ + копьё",
        ent: tokenEntity("Скелет · треснутый", 0, {
          token_headshape: "skeleton_skulls_1", token_eyes: "skeleton_eyes_1",
          token_torso: "skeleton_bodies_2", token_main: "artalon_spear", token_off: "materials_bound_shield",
        }, "idle"),
      },
      {
        title: "Скелет · получереп",
        sub: "получереп + зелёный + воин + секира",
        ent: tokenEntity("Скелет · получереп", 0, {
          token_headshape: "skeleton_skulls_3", token_eyes: "skeleton_eyes_2",
          token_torso: "skeleton_bodies_1", token_main: "axes_fantasy_0",
        }, "idle"),
      },
      // Row 2: Dwarves (shorter & stockier!)
      {
        title: "Гном · кузнец",
        sub: "ниже ростом + полнота + косы + молот",
        ent: makeDwarf("Гном · кузнец", 0, {
          token_headshape: "dwarf_heads_0", token_eyes: "dwarf_eyes_0", token_nose: "dwarf_noses_0",
          token_mouth: "lips_more_fantasy_1", token_beard: "dwarf_beards_0", token_hair: "dwarf_hair_1",
          token_torso: "artalon_armor_2", token_main: "artalon_weapons_3",
        }),
      },
      {
        title: "Гном · берсерк",
        sub: "гребень + рыжая борода + секира",
        ent: makeDwarf("Гном · берсерк", 1, {
          token_headshape: "dwarf_heads_1", token_eyes: "dwarf_eyes_2", token_nose: "dwarf_noses_1",
          token_mouth: "lips_more_fantasy_1", token_beard: "dwarf_beards_1", token_hair: "dwarf_hair_0",
          token_torso: "armor_fantasy_3", token_main: "axes_fantasy_3",
        }),
      },
      {
        title: "Гном · старейшина",
        sub: "седая борода + брови + доспех + щит",
        ent: makeDwarf("Гном · старейшина", 1, {
          token_headshape: "dwarf_heads_1", token_eyes: "dwarf_eyes_1", token_nose: "dwarf_noses_3",
          token_mouth: "lips_fantasy_1", token_beard: "dwarf_beards_2", token_brows: "dwarf_brows_0",
          token_hair: "dwarf_hair_2", token_torso: "armor_fantasy_6", token_off: "drakkenholm_tower_shield",
        }),
      },
      // Row 3: Elves (Tolkien pointed ears!)
      {
        title: "Высший эльф",
        sub: "уши Толкина + серебро + венец + меч",
        ent: tokenEntity("Высший эльф", 1, {
          token_headshape: "elf_heads_1", token_eyes: "elf_eyes_1", token_nose: "elf_noses_1",
          token_mouth: "lips_fantasy_1", token_hair: "elf_hair_0", token_circlet: "elf_circlets_1",
          token_torso: "armor_fantasy_7", token_main: "swords_fantasy_1",
        }, "idle"),
      },
      {
        title: "Лесной эльф · лучница",
        sub: "золотые косы + изумрудные глаза + лук",
        ent: tokenEntity("Лесной эльф · лучница", 0, {
          token_headshape: "elf_heads_0", token_eyes: "elf_eyes_0", token_nose: "elf_noses_1",
          token_mouth: "lips_fantasy_0", token_hair: "elf_hair_1", token_circlet: "elf_circlets_3",
          token_torso: "clothes_1", token_main: "weapons_0",
        }, "idle", {}, "female"),
      },
      {
        title: "Эльф · следопыт",
        sub: "полусобранный хвост + тиара + копьё",
        ent: tokenEntity("Эльф · следопыт", 0, {
          token_headshape: "elf_heads_0", token_eyes: "elf_eyes_2", token_nose: "elf_noses_1",
          token_mouth: "lips_fantasy_2", token_hair: "elf_hair_extra_3", token_circlet: "elf_circlets_0",
          token_torso: "armor_fantasy_5", token_main: "artalon_spear",
        }, "idle"),
      },
    ];

    const reg = createSvgAssetRegistry("races-showcase");
    const cam = { x: -200, y: -275, size: 400 };
    const cw = 320, ch = 350;
    const grassBg = `<defs><linearGradient id="meadow" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#3c5234"/><stop offset="55%" stop-color="#4e693c"/><stop offset="100%" stop-color="#3b512e"/></linearGradient></defs>`;
    const cells = roster.map((r, i) => {
      const col = i % 3, row = Math.floor(i / 3);
      const t = tokenTemplate(Number(r.ent.templateId.split("_").at(-1)));
      const cList = tokenClips(t.id);
      const idl = cList.find(c => c.name === "idle")!;
      r.ent.activeAnimationClipId = idl.id;
      const scene = evaluateExportScene(r.ent, t, cList, items, [], { key: `r-${i}`, clip: idl, frame: 0, timeMs: 0 }, undefined, resources);
      return `<g transform="translate(${col * cw} ${row * ch})">
        <rect x="4" y="4" width="${cw - 8}" height="${ch - 8}" rx="10" fill="url(#meadow)" stroke="#24301e" stroke-width="2"/>
        <ellipse cx="${cw / 2}" cy="${Math.round(275 * cw / 400)}" rx="80" ry="18" fill="#1e2b18" opacity="0.42"/>
        ${composeFrameSvg(scene, cam, cw, reg)}
        <rect x="10" y="${ch - 52}" width="${cw - 20}" height="42" rx="6" fill="#171b14" opacity="0.84"/>
        <text x="16" y="${ch - 33}" fill="#f3ebd8" font-family="Segoe UI, sans-serif" font-size="14" font-weight="700">${r.title}</text>
        <text x="16" y="${ch - 16}" fill="#c6bc9e" font-family="Segoe UI, sans-serif" font-size="11.5">${r.sub}</text>
      </g>`;
    }).join("");
    writeFileSync(resolve(outDir, "races-showcase.png"), new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="${cw * 3}" height="${ch * 3}">${grassBg}${reg.definitions()}<rect width="100%" height="100%" fill="#222b1e"/>${cells}</svg>`).render().asPng());

    // Save native Asset Composer project with all 9 characters (templates 0 & 1)
    const t0 = tokenTemplate(0), t1 = tokenTemplate(1);
    const p = structuredClone(useStore.getState().project);
    Object.assign(p, {
      name: "THE END · Расы чиби (Скелеты, Гномы, Эльфы)",
      assets,
      templates: [t0, t1],
      entities: roster.map(r => r.ent),
      animationClips: [...tokenClips(t0.id), ...tokenClips(t1.id)],
      items,
      stateMachines: [],
      spriteDocuments: [],
      activeEntityId: roster[0].ent.id,
    });
    ProjectSchema.parse(p);
    writeFileSync(resolve(outDir, "asset-composer-project.json"), JSON.stringify(p));

    // Render 2nd showcase: new male elf hair + 16 elven clothes/armors + 11 dwarven clothes/armors
    const gearRoster = [
      {
        title: "Эльф (м) · принц",
        sub: "муж. причёска 1 + золотые пластины",
        ent: tokenEntity("Эльф (м) · принц", 1, {
          token_headshape: "elf_heads_1", token_eyes: "elf_eyes_1", token_nose: "elf_noses_1",
          token_mouth: "lips_fantasy_1", token_hair: "elf_hair_male_0", token_torso: "elf_armor_m_0",
          token_main: "swords_fantasy_1",
        }, "idle"),
      },
      {
        title: "Эльф (м) · звездочёт",
        sub: "муж. причёска 2 + мантия звездочёта",
        ent: tokenEntity("Эльф (м) · звездочёт", 0, {
          token_headshape: "elf_heads_0", token_eyes: "elf_eyes_0", token_nose: "elf_noses_1",
          token_mouth: "lips_fantasy_0", token_hair: "elf_hair_male_1", token_torso: "elf_clothes_m_2",
        }, "idle"),
      },
      {
        title: "Эльф (м) · клинок",
        sub: "муж. хвост + сумеречная броня",
        ent: tokenEntity("Эльф (м) · клинок", 0, {
          token_headshape: "elf_heads_0", token_eyes: "elf_eyes_2", token_nose: "elf_noses_1",
          token_mouth: "lips_fantasy_2", token_hair: "elf_hair_male_3", token_torso: "elf_armor_m_3",
          token_main: "swords_fantasy_0",
        }, "idle"),
      },
      {
        title: "Эльфийка · леди",
        sub: "наряд высшей леди + серебряные волосы",
        ent: tokenEntity("Эльфийка · леди", 1, {
          token_headshape: "elf_heads_1", token_eyes: "elf_eyes_1", token_nose: "elf_noses_1",
          token_mouth: "lips_fantasy_0", token_hair: "elf_hair_0", token_circlet: "elf_circlets_1",
          token_torso: "elf_clothes_f_1",
        }, "idle", {}, "female"),
      },
      {
        title: "Эльфийка · валькирия",
        sub: "серебряная кираса валькирии + копьё",
        ent: tokenEntity("Эльфийка · валькирия", 0, {
          token_headshape: "elf_heads_0", token_eyes: "elf_eyes_0", token_nose: "elf_noses_1",
          token_mouth: "lips_fantasy_1", token_hair: "elf_hair_1", token_circlet: "elf_circlets_0",
          token_torso: "elf_armor_f_0", token_main: "artalon_spear",
        }, "idle", {}, "female"),
      },
      {
        title: "Эльфийка · стражница",
        sub: "золотая чешуя + короткая муж. стрижка",
        ent: tokenEntity("Эльфийка · стражница", 0, {
          token_headshape: "elf_heads_0", token_eyes: "elf_eyes_2", token_nose: "elf_noses_1",
          token_mouth: "lips_fantasy_2", token_hair: "elf_hair_male_2", token_torso: "elf_armor_f_1",
          token_main: "weapons_0",
        }, "idle", {}, "female"),
      },
      {
        title: "Гном · кузнец",
        sub: "кожаный фартук кузнеца + молот",
        ent: makeDwarf("Гном · кузнец (новый)", 0, {
          token_headshape: "dwarf_heads_0", token_eyes: "dwarf_eyes_0", token_nose: "dwarf_noses_0",
          token_mouth: "lips_more_fantasy_1", token_beard: "dwarf_beards_0", token_hair: "dwarf_hair_1",
          token_torso: "dwarf_clothes_0", token_main: "artalon_weapons_3",
        }),
      },
      {
        title: "Гном · горный лорд",
        sub: "царская броня с рубином + секира",
        ent: makeDwarf("Гном · горный лорд", 1, {
          token_headshape: "dwarf_heads_1", token_eyes: "dwarf_eyes_1", token_nose: "dwarf_noses_3",
          token_mouth: "lips_fantasy_1", token_beard: "dwarf_beards_2", token_brows: "dwarf_brows_0",
          token_hair: "dwarf_hair_2", token_torso: "dwarf_armor_2_0", token_main: "axes_fantasy_3",
        }),
      },
      {
        title: "Гном · берсерк",
        sub: "кольчуга с шипами и мехом + ирокез",
        ent: makeDwarf("Гном · берсерк (новый)", 1, {
          token_headshape: "dwarf_heads_1", token_eyes: "dwarf_eyes_2", token_nose: "dwarf_noses_1",
          token_mouth: "lips_more_fantasy_1", token_beard: "dwarf_beards_1", token_hair: "dwarf_hair_0",
          token_torso: "dwarf_armor_1_3", token_main: "axes_fantasy_0",
        }),
      },
    ];
    const reg2 = createSvgAssetRegistry("race-gear-showcase");
    const cells2 = gearRoster.map((r, i) => {
      const col = i % 3, row = Math.floor(i / 3);
      const t = tokenTemplate(Number(r.ent.templateId.split("_").at(-1)));
      const cList = tokenClips(t.id);
      const idl = cList.find(c => c.name === "idle")!;
      r.ent.activeAnimationClipId = idl.id;
      const scene = evaluateExportScene(r.ent, t, cList, items, [], { key: `g-${i}`, clip: idl, frame: 0, timeMs: 0 }, undefined, resources);
      return `<g transform="translate(${col * cw} ${row * ch})">
        <rect x="4" y="4" width="${cw - 8}" height="${ch - 8}" rx="10" fill="url(#meadow)" stroke="#24301e" stroke-width="2"/>
        <ellipse cx="${cw / 2}" cy="${Math.round(275 * cw / 400)}" rx="80" ry="18" fill="#1e2b18" opacity="0.42"/>
        ${composeFrameSvg(scene, cam, cw, reg2)}
        <rect x="10" y="${ch - 52}" width="${cw - 20}" height="42" rx="6" fill="#171b14" opacity="0.84"/>
        <text x="16" y="${ch - 33}" fill="#f3ebd8" font-family="Segoe UI, sans-serif" font-size="14" font-weight="700">${r.title}</text>
        <text x="16" y="${ch - 16}" fill="#c6bc9e" font-family="Segoe UI, sans-serif" font-size="11.5">${r.sub}</text>
      </g>`;
    }).join("");
    writeFileSync(resolve(outDir, "race-gear-showcase.png"), new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="${cw * 3}" height="${ch * 3}">${grassBg}${reg2.definitions()}<rect width="100%" height="100%" fill="#222b1e"/>${cells2}</svg>`).render().asPng());
  }, 120000);
});
