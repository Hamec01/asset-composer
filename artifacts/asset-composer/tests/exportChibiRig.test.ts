// @vitest-environment jsdom
// Builds the modular chibi pack for the THE END engine, only when asked:
//   CHIBI_RIG_EXPORT=1 npx vitest run tests/exportChibiRig.test.ts
// CHIBI_RIG_LOOKS is "id:Имя персонажа,id:Имя" from the pack project (or CHIBI_RIG_PROJECT=<saved project .json>); a "*" after the id bakes all hats.
// CHIBI_RIG_KEEP=1 keeps every other look already in the pack and rebuilds only those of CHIBI_RIG_LOOKS ("south" stands for all of Tel'faren and Artalon, "village" for the villagers).
// CHIBI_RIG_OUT=<folder> writes there instead: several runs may then bake side by side.
// CHIBI_RIG_FIXTURE=<folder> also writes the small parity fixture for the engine checks.
import { describe, expect, it } from "vitest";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { Resvg } from "@resvg/resvg-js";
import { tokenItems, tokenPreviewAssets } from "../src/data/chibiTokenPack";
import { SOUTHERN_LOOKS, southernEntity } from "../src/data/southernLooks";
import { VILLAGE_LOOKS, villageEntity } from "../src/data/villageLooks";
import { setVisualResources } from "../src/lib/visualContent";
import { RIG_AGES, buildRigAnimations, buildRigLookSheet, buildRigManifest, buildRigParity } from "../src/lib/theEndRigPack";

const DEFAULT_LOOKS = "ranger*:Следопыт,knight:Рыцарь,viking:Викинг,citizen:Житель,mage:Маг,paladin:Паладин,scout:Разведчица,trader:Торговец,south,village";
const packFolder = resolve("public/asset-packs/chibi-tokens-v1");
const output = resolve(process.env.CHIBI_RIG_OUT ?? "public/asset-packs/chibi-rig-v1");

describe("chibi rig export", () => {
  it.skipIf(!process.env.CHIBI_RIG_EXPORT)("export", () => {
    const assets = tokenPreviewAssets();
    for (const [key, asset] of Object.entries(assets)) asset.dataUri = "data:image/png;base64," + readFileSync(resolve(packFolder, key.replace("token_atlas_", "") + ".png")).toString("base64");
    const resources = { assets, documents: [] };
    setVisualResources(resources);
    const project = JSON.parse(readFileSync(process.env.CHIBI_RIG_PROJECT ?? resolve(packFolder, "asset-composer-project.json"), "utf8"));
    const items = tokenItems();
    mkdirSync(resolve(output, "looks"), { recursive: true });
    const requests = (process.env.CHIBI_RIG_LOOKS ?? DEFAULT_LOOKS).split(",").flatMap(pair => pair === "south" ? SOUTHERN_LOOKS.map(l => `${l.id}:${l.name}`) : pair === "village" ? VILLAGE_LOOKS.map(l => `${l.id}:${l.name}`) : [pair]).map(pair => {
      const [rawId, name] = pair.split(":");
      const entity = southernEntity(rawId.replace("*", "")) ?? villageEntity(rawId.replace("*", "")) ?? project.entities.find((e: { name: string }) => e.name === name);
      if (!entity) throw new Error(`В проекте нет персонажа «${name}».`);
      return { id: rawId.replace("*", ""), entity, allHats: rawId.endsWith("*") };
    });
    const looks = requests.map(request => {
      const sheet = buildRigLookSheet(request, items, resources);
      writeFileSync(resolve(output, `looks/${request.id}.png`), new Resvg(sheet.svg).render().asPng());
      writeFileSync(resolve(output, `looks/${request.id}-mouths.png`), new Resvg(sheet.mouthSvg).render().asPng());
      return sheet;
    });
    const manifest = buildRigManifest(items, resources, looks);
    if (process.env.CHIBI_RIG_KEEP) {
      const before = JSON.parse(readFileSync(resolve(output, "manifest.json"), "utf8")).looks as typeof manifest.looks, made = new Map(manifest.looks.map(l => [l.id, l]));
      manifest.looks = [...before.map(l => made.get(l.id) ?? l), ...manifest.looks.filter(l => !before.some(b => b.id === l.id))];
    }
    writeFileSync(resolve(output, "manifest.json"), JSON.stringify(manifest));
    for (const age of RIG_AGES) writeFileSync(resolve(output, `animations-${age}.json`), JSON.stringify(buildRigAnimations(age)));
    if (process.env.CHIBI_RIG_FIXTURE) {
      const fixture = resolve(process.env.CHIBI_RIG_FIXTURE);
      mkdirSync(fixture, { recursive: true });
      const clips = ["idle", "walk", "sword_attack", "death", "axe_attack", "bow_attack"];
      const knight = requests.find(r => r.id === "knight")!, ranger = requests.find(r => r.id === "ranger")!;
      writeFileSync(resolve(fixture, "manifest.json"), JSON.stringify({ ...buildRigManifest(items, resources, looks.filter(l => l.id === "knight" || l.id === "ranger")) }));
      for (const age of ["adult"] as const) writeFileSync(resolve(fixture, `animations-${age}.json`), JSON.stringify(buildRigAnimations(age, clips)));
      writeFileSync(resolve(fixture, "parity.json"), JSON.stringify({ knight: buildRigParity(knight.entity, clips, items, resources), ranger: buildRigParity(ranger.entity, clips, items, resources) }));
    }
    expect(looks.length).toBe(requests.length);
  }, 900000);
});
