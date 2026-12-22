// @vitest-environment jsdom
import { expect, it } from "vitest";
import { produce } from "immer";
import { useStore } from "../src/store";
import { composerAssetRevision } from "../src/lib/composerAssetRevision";
import { addFantasyVillage, VILLAGE_PACK } from "../src/data/fantasyVillage";
it("keeps the imported sprite cached across other asset edits, but invalidates its own art", () => {
  useStore.getState().newProject();
  const initial = produce(useStore.getState().project, project => {
    addFantasyVillage(project, Object.fromEntries(VILLAGE_PACK.assets.map(a => [a.file, "data:image/png;base64,old"])));
  });
  const ref = { kind: "entity" as const, id: VILLAGE_PACK.assets[0].id };
  const revision = composerAssetRevision(initial, ref);
  expect(revision.length).toBeLessThanOrEqual(100);
  const other = produce(initial, p => { p.updatedAt++; p.entities[1].name = "Another building"; });
  expect(composerAssetRevision(other, ref)).toBe(revision);
  const reopened = produce(other, p => { p.entities[0].createdAt += 10000; p.entities[0].updatedAt += 10000; });
  expect(composerAssetRevision(reopened, ref)).toBe(revision);
  const edited = produce(other, p => { p.assets[`${ref.id}_png`].dataUri = "data:image/png;base64,new"; });
  expect(composerAssetRevision(edited, ref)).not.toBe(revision);
});
