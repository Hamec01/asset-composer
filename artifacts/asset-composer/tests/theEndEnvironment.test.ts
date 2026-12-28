// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from "vitest";
import { useStore } from "../src/store";
import { studioCommit } from "../src/lib/studioActions";
import { assetDocument, buildAssetCatalog } from "../src/lib/assetCatalog";
import { evaluateExportScene, composeFrameSvg } from "../src/lib/exportFrames";
vi.mock("../src/data/natureExpansion", async importOriginal => {
  const actual = await importOriginal<typeof import("../src/data/natureExpansion")>();
  return { ...actual, loadNatureBrush: vi.fn(async () => {
    const images = Object.fromEntries(actual.NATURE_BRUSH.assets.map(a => [a.id, "data:image/png;base64,dGVzdA=="]));
    return (project: import("../src/domain/types").Project) => actual.addNatureBrush(project, images);
  }), loadNatureExpansion: vi.fn(async () => {
    const images = Object.fromEntries(actual.NATURE_EXPANSION.assets.map(a => [a.id, "data:image/png;base64,dGVzdA=="]));
    return (project: import("../src/domain/types").Project) => actual.addNatureExpansion(project, images);
  }) };
});
vi.mock("../src/data/fantasyVillage", async importOriginal => {
  const actual = await importOriginal<typeof import("../src/data/fantasyVillage")>();
  return { ...actual, loadFantasyVillage: vi.fn(async () => {
    const images = Object.fromEntries(actual.VILLAGE_PACK.assets.map(a => [a.file, "data:image/png;base64,dGVzdA=="]));
    return (project: import("../src/domain/types").Project) => actual.addFantasyVillage(project, images);
  }) };
});
vi.mock("../src/data/theEndGame", async importOriginal => {
  const actual = await importOriginal<typeof import("../src/data/theEndGame")>();
  return { ...actual, loadTheEndGame: vi.fn(async () => {
    const images = Object.fromEntries(actual.THEEND_GAME.assets.map(a => [a.id, "data:image/png;base64,dGVzdA=="]));
    return (project: import("../src/domain/types").Project) => actual.addTheEndGame(project, images);
  }) };
});
import { ensureEnvironmentAsset, ensureTheEndEnvironment, THEEND_ENVIRONMENT_IDS } from "../src/lib/theEndEnvironment";
import { loadNatureBrush, loadNatureExpansion, NATURE_BRUSH } from "../src/data/natureExpansion";
import { THEEND_GAME } from "../src/data/theEndGame";
beforeEach(() => { useStore.getState().newProject(); vi.clearAllMocks(); });
it("startup catalog includes original and brush nature packs and village assets without clicking import buttons", async () => {
  await Promise.all([ensureTheEndEnvironment(), ensureTheEndEnvironment()]);
  const project = useStore.getState().project;
  const environment = buildAssetCatalog(project).filter(a => a.category === "environment");
  for (const id of THEEND_ENVIRONMENT_IDS) expect(environment.some(a => a.ref.id === id)).toBe(true);
  expect(THEEND_ENVIRONMENT_IDS).toHaveLength(190 + THEEND_GAME.assets.length);
  expect(loadNatureExpansion).toHaveBeenCalledTimes(1);
  const count = project.entities.length;
  await ensureTheEndEnvironment();
  expect(useStore.getState().project.entities).toHaveLength(count);
  expect(loadNatureExpansion).toHaveBeenCalledTimes(1);
});
it("registers packs again when the host switches to another project", async () => {
  await ensureTheEndEnvironment();
  useStore.getState().newProject();
  await ensureTheEndEnvironment();
  expect(useStore.getState().project.entities.filter(e => THEEND_ENVIRONMENT_IDS.includes(e.id))).toHaveLength(190 + THEEND_GAME.assets.length);
});
it("opening a brush asset from the host loads its pack on demand", async () => {
  const asset = NATURE_BRUSH.assets[0];
  await ensureEnvironmentAsset(asset.id);
  const project = useStore.getState().project;
  const entity = project.entities.find(e => e.id === asset.id)!;
  const template = project.templates.find(t => t.id === asset.id)!;
  const drawing = assetDocument(project, { kind: "entity", id: asset.id });
  expect(drawing?.layers[0]).toMatchObject({ kind: "raster", assetId: `${asset.id}_png` });
  expect(drawing?.pivot.y).toBe(asset.sourceRect[1] + asset.pivot[1]);
  const scene = evaluateExportScene(entity, template, [], [], [], { key: asset.id, clip: null, frame: 0, timeMs: 0 },
    undefined, { assets: project.assets!, documents: project.editorMeta.spriteEditorDocuments });
  expect(composeFrameSvg(scene, { x: -600, y: -1000, size: 1200 }, 256)).toContain("data:image/png;base64,");
  await ensureEnvironmentAsset(asset.id);
  expect(loadNatureBrush).toHaveBeenCalledTimes(1);
  expect(loadNatureExpansion).not.toHaveBeenCalled();
});
it("reports loading failure and allows a later rescan to retry", async () => {
  vi.mocked(loadNatureExpansion).mockRejectedValueOnce(new Error("Missing PNG"));
  await expect(ensureTheEndEnvironment()).rejects.toThrow("Missing PNG");
  await ensureTheEndEnvironment();
  expect(useStore.getState().project.entities.filter(e => THEEND_ENVIRONMENT_IDS.includes(e.id))).toHaveLength(190 + THEEND_GAME.assets.length);
});

it("rescan preserves edited names and animation data", async () => {
  await ensureTheEndEnvironment();
  studioCommit("Rename", project => { project.entities.find(e => e.id === THEEND_ENVIRONMENT_IDS[0])!.name = "Авторское дерево"; });
  const before = useStore.getState().project;
  await ensureTheEndEnvironment();
  expect(useStore.getState().project).toBe(before);
  expect(before.entities.find(e => e.id === THEEND_ENVIRONMENT_IDS[0])!.name).toBe("Авторское дерево");
});
