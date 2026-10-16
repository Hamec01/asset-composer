import { it, expect } from 'vitest';
import { Resvg } from '@resvg/resvg-js';
import { scaleSvgToFit } from '../src/lib/svgUtils';

it('exports self-closing hidden SVG attachments as valid transparent images',()=>{
  const svg=scaleSvgToFit('<svg xmlns="http://www.w3.org/2000/svg" viewBox="-80 -150 160 160"/>',160,160,'v2_vector');
  const rendered=new Resvg(svg).render();
  expect(rendered.width).toBe(160);
  expect(rendered.pixels.every(value=>value===0)).toBe(true);
});
