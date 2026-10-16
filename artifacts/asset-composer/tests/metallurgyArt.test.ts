// @vitest-environment jsdom
import {it,expect} from 'vitest';
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {Resvg} from '@resvg/resvg-js';
import {armoryArt,armoryLayers,artSvg,ITEM_ART,torchArt,flameArt} from '../src/data/metallurgyArt';
import {extractSpriteShapesFromSvg} from '../src/lib/spriteEditor';

it('keeps native rack drawings editable with distinct occupancy and visible transparent borders',()=>{
  const bodies=['empty','spears','full'].map(s=>armoryArt(s as 'empty'));
  expect(new Set(bodies).size).toBe(3);
  for(const svg of bodies){
    expect(extractSpriteShapesFromSvg(svg).length).toBeGreaterThan(20);
    const r=new Resvg(svg).render(),p=r.pixels;
    expect(p.filter((_,i)=>i%4===3&&p[i]>0).length).toBeGreaterThan(3000);
    for(let x=0;x<128;x++) expect(p[x*4+3]).toBe(0);
  }
});
it.skipIf(!process.env.METALLURGY_ART_EXPORT)('exports native editable artwork and both inventory sizes',()=>{
  const out=resolve('public/asset-packs/metallurgy-v1');mkdirSync(out,{recursive:true});
  for(const [name,body] of Object.entries(ITEM_ART)){
    const svg=artSvg(body());writeFileSync(resolve(out,`${name}.svg`),svg);
    for(const size of [16,32,128])writeFileSync(resolve(out,`${name}-${size}.png`),new Resvg(svg,{fitTo:{mode:'width',value:size}}).render().asPng());
  }
  for(const s of ['empty','spears','full'] as const){
    const svg=armoryArt(s);writeFileSync(resolve(out,`armory_rack_${s}.svg`),svg);
    writeFileSync(resolve(out,`armory_rack_${s}-source.png`),new Resvg(svg,{fitTo:{mode:'width',value:512}}).render().asPng());
    // 32x48: preserve natural aspect, padding transparent instead of stretching.
    const final=`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="48"><svg y="12" width="32" height="36" viewBox="0 0 128 144">${svg}</svg></svg>`;
    writeFileSync(resolve(out,`armory_rack_${s}.png`),new Resvg(final).render().asPng());
  }
  for(let f=0;f<4;f++)writeFileSync(resolve(out,`torch-lit-${f}.svg`),artSvg(torchArt()+flameArt(f)));
  const atlas=`<svg xmlns="http://www.w3.org/2000/svg" width="128" height="48">${Array.from({length:4},(_,f)=>`<svg x="${f*32}" width="32" height="48" viewBox="0 0 128 128" preserveAspectRatio="none">${artSvg(torchArt()+flameArt(f))}</svg>`).join('')}</svg>`;
  writeFileSync(resolve(out,'torch-flame.png'),new Resvg(atlas).render().asPng());
  const painted='data:image/png;base64,'+readFileSync(resolve(out,'armory-painted-editor.png')).toString('base64');
  for(const state of ['empty','spears','full'] as const){
    const overlay=armoryLayers(state).filter(l=>l.id==='weapons'||l.id==='gear').map(l=>l.svg).join('');
    const svg=artSvg(`<image href="${painted}" width="128" height="144"/>${overlay}`,128,144);
    writeFileSync(resolve(out,`armory-painted-${state}.svg`),svg);
    writeFileSync(resolve(out,`armory-painted-${state}.png`),new Resvg(svg,{fitTo:{mode:'width',value:512}}).render().asPng());
    const final=`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="48"><svg y="10" width="32" height="36" viewBox="0 0 128 144">${svg}</svg></svg>`;
    writeFileSync(resolve(out,`armory_rack_${state}.png`),new Resvg(final).render().asPng());
  }
  const forge='data:image/png;base64,'+readFileSync(resolve(out,'forge-idle-editor.png')).toString('base64');
  const glow='<ellipse cx="86" cy="75" rx="5" ry="2" fill="#ff952c" stroke="none"/>';
  const fire=artSvg(glow+`<g transform="translate(78 68) scale(.13)">${flameArt(1)}</g>`);
  writeFileSync(resolve(out,'forge-fire.svg'),fire);
  writeFileSync(resolve(out,'forge-fire.png'),new Resvg(fire,{fitTo:{mode:'width',value:512}}).render().asPng());
  const active=artSvg(`<image href="${forge}" width="128" height="128"/>${glow}<g transform="translate(78 68) scale(.13)">${flameArt(1)}</g>`);
  writeFileSync(resolve(out,'forge-active-editor.png'),new Resvg(active,{fitTo:{mode:'width',value:512}}).render().asPng());
  for(const [name,size,color,opacity] of [['light_radial_warm',128,'#ffe088',.8],['vfx_smoke_puff',24,'#bac1bb',.5],['vfx_ember',4,'#ffb54c',1]] as const){
    const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100"><defs><radialGradient id="g"><stop stop-color="${color}" stop-opacity="${opacity}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient></defs><circle cx="50" cy="50" r="49" fill="url(#g)"/></svg>`;
    writeFileSync(resolve(out,name+'.svg'),svg);writeFileSync(resolve(out,name+'.png'),new Resvg(svg).render().asPng());
  }
},30000);
