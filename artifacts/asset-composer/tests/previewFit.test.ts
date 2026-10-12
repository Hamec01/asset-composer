import {it,expect} from 'vitest';
import {fitPreviewBounds,visiblePreviewBounds} from '../src/lib/previewFit';
import type {EvaluatedVisual} from '../src/domain/types';
it('ignores blank editor layers when fitting artwork',()=>{
  const bounds={minX:-40,minY:-100,maxX:40,maxY:0};
  const visuals=[{svgData:'<svg><g/></svg>',worldBounds:{minX:0,minY:0,maxX:2000,maxY:2000}},{svgData:'<svg><path d="M0 0L1 1"/></svg>',worldBounds:bounds}] as EvaluatedVisual[];
  expect(visiblePreviewBounds(visuals)).toEqual([bounds]);
});
it('fits ground-anchored, tall, wide and offset sprites without cropping',()=>{
  for(const b of [{minX:-500,minY:-1400,maxX:500,maxY:0},{minX:-300,minY:-130,maxX:300,maxY:0},{minX:400,minY:200,maxX:470,maxY:1200}]){
    const f=fitPreviewBounds([b],640,320);
    expect(b.minX*f.scale+f.x).toBeGreaterThanOrEqual(0);expect(b.maxX*f.scale+f.x).toBeLessThanOrEqual(640);
    expect(b.minY*f.scale+f.y).toBeGreaterThanOrEqual(0);expect(b.maxY*f.scale+f.y).toBeLessThanOrEqual(320);
  }
});
