// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { Resvg } from "@resvg/resvg-js";
import races from "../public/asset-packs/chibi-tokens-v1/races-v1.json";
import atlases from "../public/asset-packs/chibi-tokens-v1/atlases.json";
import { TOKEN_MODULES, tokenClips, tokenEntity, tokenItems, tokenPreviewAssets, tokenTemplate } from "../src/data/chibiTokenPack";
import { composeFrameSvg, evaluateExportScene } from "../src/lib/exportFrames";
import { setVisualResources } from "../src/lib/visualContent";
import { createSvgAssetRegistry } from "../src/lib/visualRenderer";

const pack = resolve("public/asset-packs/chibi-tokens-v1");

/** RACE_SHEET=<json> draws a sheet of chibis: {"out":…,"columns":…,"cells":[{"name","skin","sex","slots","clip","frame","dwarf"}]}. */
describe("race parts on their heads", () => {
  it("cuts every part and its layers from inside its own sheet", () => {
    const sheets = atlases as Record<string, { width: number; height: number; rects: number[][] }>;
    for (const m of races as { id: string; atlas: string; index: number; layers?: { index: number }[] }[]) for (const index of [m.index, ...(m.layers ?? []).map(l => l.index)]) {
      const sheet = sheets[m.atlas], rect = sheet.rects[index]; expect(rect, m.id).toBeDefined();
      const png = readFileSync(resolve(pack, `${m.atlas}.png`)); expect([png.readUInt32BE(16), png.readUInt32BE(20)], m.atlas).toEqual([sheet.width, sheet.height]);
      expect(rect[0] + rect[2] <= sheet.width && rect[1] + rect[3] <= sheet.height, m.id).toBe(true);
    }
  });
  it("shows the ear of the head above the hair and hangs long hair behind the body", () => {
    const items = tokenItems(), parts = (id: string) => items.find(i => i.id === `token_item_${id}`)!.parts!;
    for (const id of ["elf_heads_0", "elf_heads_3", "dwarf_heads_2"]) expect(parts(id).map(p => p.zOffset)).toEqual([0, 105]);
    for (const id of ["elf_hair_0", "elf_hair_extra_2", "elf_hair_male_1", "dwarf_hair_3"]) expect(parts(id).map(p => p.zOffset)).toEqual([0, -220]);
    expect(items.find(i => i.id === "token_item_elf_mouths_0")!.allowedSlots).toEqual(["token_mouth"]);
  });
  it("paints a dwarf's nose in the skin of the head it sits on", () => {
    const items = tokenItems(), drawn = (skin: number, head: string) => {
      const e = tokenEntity("нос", skin, { token_headshape: head, token_nose: "dwarf_noses_1" }, "idle", {}, "male", "adult"), t = tokenTemplate(skin), clips = tokenClips(t.id);
      return JSON.stringify(evaluateExportScene(e, t, clips, items, [], { key: "n", clip: clips.find(c => c.name === "idle")!, frame: 0, timeMs: 0 }, undefined, { assets: tokenPreviewAssets(), documents: [] }).visuals.find(v => v.slotId === "token_nose")!.content);
    };
    const looks = [0, 1, 2, 3].map(n => drawn(n, `dwarf_heads_${n}`)); expect(new Set(looks).size).toBe(4);
    expect(drawn(0, "dwarf_heads_2")).toBe(looks[2]); expect(drawn(0, "heads_13")).toBe(looks[3]);
  });
  it.skipIf(!process.env.RACE_SHEET)("draws the sheet asked for", () => {
    const asked = JSON.parse(readFileSync(process.env.RACE_SHEET!, "utf8")); const assets = tokenPreviewAssets();
    const used = new Set<string>(asked.cells.flatMap((c: any) => Object.values(c.slots).map((id: any) => TOKEN_MODULES.find(m => m.id === id)?.atlas)));
    for (const [key, a] of Object.entries(assets)) {
      const file = resolve(pack, a.dataUri.split("/").at(-1)!);
      if (/anatomy|base|hand|palm/.test(key) || /eyes|face|mouth|expr|plus/.test(key) || [...used].some(u => u && key.includes(u))) { if (existsSync(file)) a.dataUri = "data:image/png;base64," + readFileSync(file).toString("base64"); }
      else delete assets[key];
    }
    const resources = { assets, documents: [] }; setVisualResources(resources); const items = tokenItems(), reg = createSvgAssetRegistry("fits");
    const w = asked.cell ?? 240, cols = asked.columns ?? 6, cam = asked.cam ?? { x: -130, y: -250, size: 270 };
    const cells = asked.cells.map((c: any, i: number) => {
      const e = tokenEntity(c.name, c.skin ?? 0, c.slots, "idle", {}, c.sex ?? "male", "adult"); if (c.dwarf) e.appearance = { ...e.appearance!, stature: .84, fat: .52, muscle: .38 };
      const t = tokenTemplate(c.skin ?? 0), clips = tokenClips(t.id), clip = clips.find(k => k.name === (c.clip ?? "idle"))!; e.activeAnimationClipId = clip.id;
      const scene = evaluateExportScene(e, t, clips, items, [], { key: `f${i}`, clip, frame: c.frame ?? 0, timeMs: c.timeMs ?? 0 }, undefined, resources);
      return `<g transform="translate(${i % cols * w} ${Math.floor(i / cols) * w})"><rect width="${w - 3}" height="${w - 3}" fill="#4e693c"/>${composeFrameSvg(scene, cam, w, reg)}<text x="5" y="13" fill="#fff" font-family="Segoe UI" font-size="11">${c.name}</text></g>`;
    }).join("");
    writeFileSync(asked.out, new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="${cols * w}" height="${Math.ceil(asked.cells.length / cols) * w}">${reg.definitions()}${cells}</svg>`, { font: { loadSystemFonts: true } }).render().asPng());
    expect(cells.length).toBeGreaterThan(0);
  }, 100000);
});
