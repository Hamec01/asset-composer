/** Composer source sheets -> exact game PNG sheets. Run from asset-composer. */
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Resvg } from '@resvg/resvg-js';

const composer = resolve('public/asset-packs/combat-wounds-v1');
const source = resolve(composer, 'source');
const game = 'C:/theend/engine/assets/combat-wounds-v1';
for (const folder of [composer, source, game]) mkdirSync(folder, { recursive: true });

const specs = [
  ['wound_blood', 96], ['wound_pierce', 64],
  ['wound_cut', 64], ['wound_scrape', 64],
];
const old = '#7D1214', deep = '#4E0A0E', blush = '#C44E42';
const n = v => Number(v.toFixed(2));
function random(seed) { let a = seed >>> 0; return () => { a += 0x6D2B79F5; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function path(points) { return `M${points.map(([x,y]) => `${n(x)} ${n(y)}`).join(' L')} Z`; }
function spot(rng,cx,cy,rx,ry,points=18) {
  const outline=[];
  for(let j=0;j<points;j++) {
    const a=2*Math.PI*j/points, scale=.83+rng()*.3;
    outline.push([cx+Math.cos(a)*rx*scale,cy+Math.sin(a)*ry*scale]);
  }
  return path(outline);
}
function ellipse(x,y,rx,ry,fill=old,opacity=.86) {
  return `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(rx)}" ry="${n(ry)}" fill="${fill}" opacity="${opacity}"/>`;
}
function drop(x,y,length,width,fill=old,opacity=.86) {
  return `<path d="M${n(x-width)} ${n(y)} Q${n(x-width*.8)} ${n(y+length*.58)} ${n(x-width*.45)} ${n(y+length)} Q${n(x)} ${n(y+length+width*.8)} ${n(x+width*.45)} ${n(y+length)} Q${n(x+width*.8)} ${n(y+length*.58)} ${n(x+width)} ${n(y)} Z" fill="${fill}" opacity="${opacity}"/>`;
}
function blood(i) {
  const r=random(71+i*37), cx=48+(r()-.5)*4, cy=44+(r()-.5)*4;
  const rx=25+i%3*3, ry=10+i%2*2;
  let svg=`<path d="${spot(r,cx,cy,rx,ry,21)}" fill="${old}" opacity=".86"/>`;
  svg+=`<path d="${spot(r,cx-3,cy+1,rx*.47,ry*.65,13)}" fill="${deep}" opacity=".61"/>`;
  for(let k=0;k<2+i%3;k++) {
    const x=cx-rx*.65+k*rx*.54+(r()-.5)*3;
    svg+=drop(x,cy+ry*.58,9+r()*12,1.3+r()*1.5,k===0?deep:old,.8);
  }
  for(let k=0;k<4+i%2;k++) {
    const x=cx+(r()-.5)*rx*2.15, y=cy+(r()-.5)*ry*2.4;
    svg+=ellipse(x,y,1+r()*1.6,.8+r()*1.3,old,.7+r()*.2);
  }
  return svg;
}
function pierce(i) {
  const r=random(137+i*43), cx=32+(r()-.5)*3, cy=30+(r()-.5)*3;
  let svg=`<path d="${spot(r,cx,cy,16+i%3,8+i%2*2,16)}" fill="${old}" opacity=".84"/>`;
  svg+=ellipse(cx,cy,4.1+r(),3.6+r(),deep,.94);
  svg+=drop(cx+(r()-.5)*7,cy+6,10+r()*7,1.4+r()*.9,old,.82);
  for(let k=0;k<2;k++) svg+=ellipse(cx+(r()-.5)*33,cy+(r()-.5)*17,1.1,1,old,.75);
  return svg;
}
function cut(i) {
  const r=random(193+i*51), length=34+i%3*3, x=32-length/2, y=30+(r()-.5)*5;
  const y1=y+(r()-.5)*1.5, y2=y+(r()-.5)*1.5;
  let svg=`<path d="M${n(x)} ${n(y1)} Q${n(28)} ${n(y-2-r()*2)} ${n(32)} ${n(y+.5)} Q${n(41)} ${n(y+2+r()*2)} ${n(x+length)} ${n(y2)}" fill="none" stroke="${deep}" stroke-width="2.6" stroke-linecap="round" opacity=".82"/>`;
  svg+=`<path d="M${n(x+3)} ${n(y1+.7)} Q31 ${n(y+.7)} ${n(x+length-2)} ${n(y2+1)}" fill="none" stroke="${old}" stroke-width="1.25" stroke-linecap="round" opacity=".83"/>`;
  for(let k=0;k<1+i%2;k++) {
    const px=x+length*(.27+k*.47)+(r()-.5)*3;
    svg+=drop(px,y+1,4+r()*5,1.1,old,.8);
  }
  return svg;
}
function scrape(i) {
  const r=random(251+i*61), length=33+i%3*3, x=32-length/2, y=22+(r()-.5)*3;
  let svg='';
  const lines=3+i%2;
  for(let k=0;k<lines;k++) {
    const at=y+k*6, start=x+(r()-.5)*3+k%2*2, end=x+length-(r()-.5)*3-(k+1)%2*2;
    const d=`M${n(start)} ${n(at)} Q${n(29)} ${n(at-2+r()*2)} ${n(34)} ${n(at+.5)} Q${n(40)} ${n(at+1.5-r()*2)} ${n(end)} ${n(at+(r()-.5)*2)}`;
    svg+=`<path d="${d}" fill="none" stroke="${blush}" stroke-width="2.8" stroke-linecap="round" opacity=".24"/>`;
    svg+=`<path d="${d}" fill="none" stroke="${k===0?old:blush}" stroke-width="${n(.9+r()*.45)}" stroke-linecap="round" opacity="${n(.48+r()*.15)}"/>`;
  }
  return svg;
}
const renderers={wound_blood:blood,wound_pierce:pierce,wound_cut:cut,wound_scrape:scrape};
const assets=[];
for(const [id,cell] of specs) {
  const width=cell*6;
  const contents=Array.from({length:6},(_,i)=>`<g transform="translate(${i*cell} 0)">${renderers[id](i)}</g>`).join('');
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${cell}" viewBox="0 0 ${width} ${cell}">${contents}</svg>`;
  const src=resolve(source,`${id}.svg`), dest=resolve(composer,`${id}.png`);
  writeFileSync(src,svg+'\n');
  const png=new Resvg(svg,{fitTo:{mode:'original'}}).render().asPng();
  writeFileSync(dest,png); copyFileSync(dest,resolve(game,`${id}.png`));
  assets.push({id,file:`${id}.png`,cellWidth:cell,cellHeight:cell,frames:6,fps:0,pivot:[cell/2,cell/2],playback:'variants',sha256:createHash('sha256').update(png).digest('hex')});
}
const manifest={schemaVersion:1,id:'combat-wounds-v1',name:'THE END · Следы боя',pixelsPerMetre:192,layout:'horizontal',cellPadding:4,assets};
const json=JSON.stringify(manifest,null,2)+'\n';
writeFileSync(resolve(composer,'manifest.json'),json);writeFileSync(resolve(game,'manifest.json'),json);
console.log(`Built ${assets.length} sheets and ${assets.length*6} variants through Composer's resvg renderer`);
