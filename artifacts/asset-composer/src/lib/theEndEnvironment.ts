import type { Project } from "@/domain/types";
import { NATURE_BRUSH, NATURE_EXPANSION, loadNatureBrush, loadNatureExpansion } from "@/data/natureExpansion";
import { VILLAGE_PACK, loadFantasyVillage } from "@/data/fantasyVillage";
import { THEEND_GAME, loadTheEndGame } from "@/data/theEndGame";
import { useStore } from "@/store";
import { studioCommit } from "./studioActions";

type Edit = (project: Project) => void;
const packs = [
  { ids: NATURE_EXPANSION.assets.map(a => a.id), load: loadNatureExpansion },
  { ids: NATURE_BRUSH.assets.map(a => a.id), load: loadNatureBrush },
  { ids: VILLAGE_PACK.assets.map(a => a.id), load: loadFantasyVillage },
  { ids: THEEND_GAME.assets.map(a => a.id), load: loadTheEndGame },
];
export const THEEND_ENVIRONMENT_IDS = packs.flatMap(pack => pack.ids);
export function missingEnvironmentPacks(project: Project) {
  const entities = new Set(project.entities.map(e => e.id));
  return packs.filter(pack => pack.ids.some(id => !entities.has(id)));
}
/** Opening an environment asset from the native library only needs its own pack. */
export async function ensureEnvironmentAsset(id: string) {
  const project = useStore.getState().project;
  if (project.entities.some(entity => entity.id === id)) return;
  const pack = packs.find(candidate => candidate.ids.includes(id));
  if (!pack) return;
  const edit = await pack.load();
  studioCommit("Загрузить окружение для TheEnd", edit);
}
let pending: Promise<void> | null = null;
/** Catalog requests must wait for registration, not require sidebar clicks.
 * Read the current project after loading so switching projects cannot restore an old snapshot.
 * Existing pack importers are add-only and retain authored art, pivots and animations.
 */
export function ensureTheEndEnvironment(): Promise<void> {
  if (pending) return pending;
  if (!missingEnvironmentPacks(useStore.getState().project).length) return Promise.resolve();
  pending = (async () => {
    const edits: Edit[] = [];
    for (const pack of missingEnvironmentPacks(useStore.getState().project)) edits.push(await pack.load());
    studioCommit("Загрузить окружение для TheEnd", project => {
      for (const edit of edits) edit(project);
    });
    // A project switch while decoding may introduce another missing pack.
  })().finally(() => { pending = null; });
  return pending.then(() => missingEnvironmentPacks(useStore.getState().project).length ? ensureTheEndEnvironment() : undefined);
}
