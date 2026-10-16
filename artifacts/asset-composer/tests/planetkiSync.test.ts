// @vitest-environment jsdom
import { it } from 'vitest';
import { exportPlanetki } from '../scripts/planetki-export';

it.skipIf(!process.env.PLANETKI_SYNC_TARGET)('exports current authoring catalog into an explicitly selected Godot project', async()=>{
  await exportPlanetki(process.env.PLANETKI_SYNC_TARGET!);
}, 1800000);
