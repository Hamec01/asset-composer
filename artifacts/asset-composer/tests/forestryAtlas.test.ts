// @vitest-environment jsdom
import {it,expect} from 'vitest';
import {readFileSync,writeFileSync} from 'node:fs';
import {Resvg} from '@resvg/resvg-js';
import {forestryWindow} from '../src/data/forestryAtlas';
import {contentSvg,createSvgAssetRegistry} from '../src/lib/visualRenderer';
import regions from '../public/asset-packs/forestry-buildings-v1/regions.json';

it('preserves the right edge of every stock atlas frame in SVG export',()=>{
  const dataUri='data:image/png;base64,'+readFileSync('public/asset-packs/forestry-buildings-v1/progress.png').toString('base64');
  const assets={atlas:{id:'atlas',name:'atlas',width:1983,height:793,mimeType:'image/png' as const,dataUri}};
  for(let i=5;i<10;i++){
    const [x,y,w,h]=regions.progress.frames[i];
    const width=400,height=400,s=350/396.6,ww=w*s,hh=h*s,left=(width-ww)/2,top=height-hh;
    const content=forestryWindow('atlas',1983,793,[x,y,w,h],s,width,height);
    const reference=`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><svg x="${left}" y="${top}" width="${ww}" height="${hh}" viewBox="${x} ${y} ${w} ${h}" overflow="hidden"><image width="1983" height="793" href="${dataUri}"/></svg></svg>`;
    const expected=new Resvg(reference).render();
    for(const shared of [false,true]){
      const registry=shared?createSvgAssetRegistry(`stock_${i}`):undefined;
      const art=contentSvg(content,width,height,assets,registry);
      const actual=new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400">${registry?.definitions()??''}${art}</svg>`).render();
      if(process.env.FORESTRY_REVIEW){writeFileSync(`${process.env.FORESTRY_REVIEW}/stock-${i}-${shared?'shared':'plain'}.png`,actual.asPng());writeFileSync(`${process.env.FORESTRY_REVIEW}/stock-${i}-reference.png`,expected.asPng());writeFileSync(`${process.env.FORESTRY_REVIEW}/stock-debug.svg`,art.replace(/data:image\/png;base64,[^"]+/g,'PNG'));}
      // Alpha coverage on the right half must not disappear (subpixel rasterization may vary).
      const coverage=(pixels:Uint8Array)=>{let n=0;for(let row=0;row<400;row++)for(let col=200;col<400;col++)if(pixels[(row*400+col)*4+3]>40)n++;return n;};
      expect(coverage(actual.pixels)/coverage(expected.pixels),`frame ${i}, shared ${shared}`).toBeGreaterThan(.97);
    }
  }
},30000);
