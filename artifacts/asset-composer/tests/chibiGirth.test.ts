import { describe, expect, it } from "vitest";
import { evaluateExportScene } from "@/lib/exportFrames";
import { tokenClips, tokenEntity, tokenItems, tokenTemplate, TOKEN_MODULES } from "@/data/chibiTokenPack";

const template = tokenTemplate(0), clips = tokenClips(template.id), clip = clips.find(c => c.name === "idle")!;
const dress = TOKEN_MODULES.find(m => m.slot === "token_torso")!.id;
function widths(slimness: number, fat: number, slots: Record<string, string>) {
  const entity = tokenEntity("girth", 0, slots, "idle"); entity.appearance = { ...entity.appearance!, slimness, fat };
  const scene = evaluateExportScene(entity, template, clips, tokenItems(), [], { key: "g", clip, frame: 0, timeMs: 0 });
  const wide = (test: (id: string) => boolean) => { const v = scene.visuals.find(v => test(v.id))!; return v.worldBounds.maxX - v.worldBounds.minX; };
  return { body: wide(id => id === "part__token_body" || id.startsWith("slot__token_torso")), head: wide(id => id.includes("token_head")) };
}
describe("fullness of a painted chibi", () => {
  for (const [what, slots] of [["body", {}], ["clothes", { token_torso: dress }]] as const)
    it(`${what} narrow and widen, the head stays`, () => {
      const plain = widths(0, 0, slots), thin = widths(1, 0, slots), stout = widths(0, 1, slots);
      expect(thin.body / plain.body).toBeCloseTo(.76, 1); expect(stout.body / plain.body).toBeCloseTo(1.24, 1);
      expect(thin.head).toBeCloseTo(plain.head, 5);
    });
});
