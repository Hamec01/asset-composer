import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { natureWindClips } from '../src/data/natureAnimations';
import specs from '../public/asset-packs/nature-expansion-v1/specs.json';

it('provides two looping wind strengths for all 35 plants with a stationary ground pivot', () => {
  const clips = specs.flatMap(([key,,group], i) => natureWindClips(`nature_v1_${key}`, group, i));
  expect(clips).toHaveLength(70);
  for (const clip of clips) {
    const keys = clip.layers[0].tracks[0].keyframes;
    expect(keys[0].transform).toEqual(keys.at(-1)!.transform);
    expect(keys[0].timeMs).toBe(0);
    expect(keys.at(-1)!.timeMs).toBe(clip.durationMs);
    expect(keys.some(k => k.transform.rotation !== 0)).toBe(true);
    for (const key of keys) expect([key.transform.tx,key.transform.ty,key.transform.scaleX,key.transform.scaleY]).toEqual([0,0,1,1]);
  }
  expect(natureWindClips('nature_v1_granite', 'props', 1)).toEqual([]);
  expect(natureWindClips('nature_v1_snow_range', 'mountains', 1)).toEqual([]);
});

it('ships the same editable wind clips as Composer', () => {
  const packaged = JSON.parse(readFileSync('public/asset-packs/nature-expansion-v1/animations.json','utf8'));
  const expected = specs.flatMap(([key,,group], i) => natureWindClips(`nature_v1_${key}`,group,i));
  expect(packaged.clips).toEqual(expected);
});
