import type { Project } from '@/domain/types';
import manifest from '../../public/asset-packs/theend-game-v1/manifest.json';
import { addNatureAssets, loadNatureImages } from './natureExpansion';

/** Sprites of the game itself: rooms, materials, veins, mountain pieces, effects.
 * The pack is written by engine/tools/sync-composer-sprites.py of THE END; do not edit it by hand. */
export const THEEND_GAME = manifest;
const PATH = `${import.meta.env.BASE_URL}asset-packs/theend-game-v1/`;
const sections = new Map(manifest.assets.map(a => [a.id, a.section]));
/** Sections in the order of the pack, with how many sprites each has. */
export const THEEND_GAME_SECTIONS = [...new Set(manifest.assets.map(a => a.section))]
  .map(name => ({ name, count: manifest.assets.filter(a => a.section === name).length }));

/** Add-only, like the nature packs: what the author changed stays. */
export function addTheEndGame(project: Project, images: Record<string, string>) {
  addNatureAssets(project, images, manifest.assets, true, asset => sections.get(asset.id) ?? 'Игра');
}

export async function loadTheEndGame() {
  const images = await loadNatureImages(manifest.assets, PATH);
  return (project: Project) => addTheEndGame(project, images);
}
