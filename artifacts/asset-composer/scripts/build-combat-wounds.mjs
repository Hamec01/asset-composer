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
  ['bruise_face', 64], ['bruise_body', 96],
  ['wound_chop_face', 64], ['wound_chop_body', 96],
  ['blood_clothes_extra', 96], ['blood_face', 64],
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
function bruise(i, cell) {
  const r=random(311+i*79+cell), cx=cell/2+(r()-.5)*3, cy=cell/2+(r()-.5)*4;
  const rx=(cell===64?16:25)+(i%3)*1.5, ry=(cell===64?10:17)+(i%2)*2;
  const outer=i%2?'#8C5264':'#965D53', middle='#6A4059', dark='#54425F';
  let svg=`<path d="${spot(r,cx,cy,rx,ry,23)}" fill="${outer}" opacity=".20"/>`;
  svg+=`<path d="${spot(r,cx-2,cy+1,rx*.74,ry*.7,17)}" fill="${middle}" opacity=".26"/>`;
  svg+=`<path d="${spot(r,cx+(i%2?4:-4),cy+(i%3-1)*2,rx*.37,ry*.43,13)}" fill="${dark}" opacity=".31"/>`;
  for(let k=0;k<4+i%3;k++) svg+=ellipse(cx+(r()-.5)*rx*1.65,cy+(r()-.5)*ry*1.55,1.3+r()*2,1+r()*1.7,i%2?middle:outer,.14+r()*.13);
  return svg;
}
function chop(i, cell) {
  const r=random(401+i*71+cell), face=cell===64, cx=cell/2, cy=cell/2;
  const len=face?31+i%3*2:50+i%3*3, tilt=(i%2?1:-1), x1=cx-len*.47, x2=cx+len*.47;
  const y1=cy-tilt*(face?8:13)+(r()-.5)*3, y2=cy+tilt*(face?8:13)+(r()-.5)*3;
  const d=`M${n(x1)} ${n(y1)} L${n(cx-5)} ${n(cy-2*tilt)} L${n(cx+1)} ${n(cy+2*tilt)} L${n(x2)} ${n(y2)}`;
  let svg=`<path d="${d}" fill="none" stroke="#A04A43" stroke-width="${face?7:10}" stroke-linejoin="round" stroke-linecap="round" opacity=".22"/>`;
  svg+=`<path d="${d}" fill="none" stroke="${old}" stroke-width="${face?4:6}" stroke-linejoin="round" stroke-linecap="round" opacity=".83"/>`;
  svg+=`<path d="${d}" fill="none" stroke="${deep}" stroke-width="${face?1.8:2.6}" stroke-linejoin="round" stroke-linecap="round" opacity=".94"/>`;
  const count=face?1+i%2:2+i%3;
  for(let k=0;k<count;k++) {
    const x=cx-len*.3+k*len*.25+(r()-.5)*3, y=cy+tilt*(x-cx)*.48+3;
    svg+=drop(x,y,face?3+r()*4:7+r()*8,face?.8:1.4,old,.72);
  }
  return svg;
}
function clothesBlood(i) {
  const r=random(503+i*83), cx=48, cy=44;
  let svg='';
  if(i===0 || i===4) {
    svg+=`<path d="${spot(r,cx,cy,i===0?19:28,i===0?9:10,21)}" fill="${old}" opacity=".81"/>`;
    svg+=`<path d="${spot(r,cx-5,cy+1,10,5,14)}" fill="${deep}" opacity=".5"/>`;
    for(let k=0;k<(i===0?2:4);k++) svg+=drop(29+k*(i===0?25:12),cy+7,7+r()*16,1.3+r()*1.4,k%2?old:deep,.76);
  } else if(i===1) {
    for(let k=0;k<4;k++) {
      const x=27+k*14+(r()-.5)*3;
      svg+=`<path d="${spot(r,x,34+r()*5,5+r()*3,7+r()*4,13)}" fill="${k%2?deep:old}" opacity=".72"/>`;
      svg+=drop(x,44+r()*3,15+r()*19,1.4+r()*1.6,old,.79);
    }
  } else if(i===2) {
    const d='M20 60 Q35 47 49 43 Q63 37 75 28';
    svg+=`<path d="${d}" fill="none" stroke="${old}" stroke-width="10" stroke-linecap="round" opacity=".68"/>`;
    svg+=`<path d="${d}" fill="none" stroke="${deep}" stroke-width="3" stroke-linecap="round" opacity=".57"/>`;
    svg+=drop(50,45,13,1.5,old,.72);
  } else if(i===3) {
    for(const [x,y,rx,ry] of [[30,39,12,8],[62,47,10,7],[45,32,5,4]]) {
      svg+=`<path d="${spot(r,x,y,rx,ry,15)}" fill="${old}" opacity=".76"/>`;
    }
    svg+=drop(31,45,18,1.5,deep,.72)+drop(63,52,10,1.4,old,.74);
  } else {
    for(const [x,y,rx,ry] of [[29,40,8,7],[50,32,9,6],[66,51,7,5]]) svg+=`<path d="${spot(r,x,y,rx,ry,13)}" fill="${old}" opacity=".73"/>`;
    svg+=drop(30,46,16,1.5,old,.75)+drop(65,55,9,1.2,deep,.7);
  }
  const dots=i===5?13:8;
  for(let k=0;k<dots;k++) {
    const x=22+r()*53, y=22+r()*45;
    svg+=ellipse(x,y,.8+r()*1.7,.8+r()*1.4,old,.5+r()*.3);
  }
  return svg;
}
function faceBlood(i) {
  const r=random(619+i*97), cx=32+(r()-.5)*4, cy=29+(r()-.5)*3;
  let svg='';
  if(i===0 || i===4) {
    svg+=`<path d="${spot(r,cx,cy,i===0?13:8,5,17)}" fill="${old}" opacity=".7"/>`;
    svg+=drop(cx+(i===4?2:-4),cy+4,i===4?17:8,1.1,deep,.72);
  } else if(i===1) {
    svg+=`<path d="${spot(r,22,29,6,4,13)}" fill="${old}" opacity=".7"/>`;
    svg+=`<path d="${spot(r,42,34,8,4,13)}" fill="${old}" opacity=".75"/>`;
    svg+=drop(43,37,8,1,old,.7);
  } else if(i===2) {
    const d='M16 39 Q28 31 48 24';
    svg+=`<path d="${d}" fill="none" stroke="${old}" stroke-width="4.7" stroke-linecap="round" opacity=".67"/>`;
    svg+=`<path d="${d}" fill="none" stroke="${deep}" stroke-width="1.3" stroke-linecap="round" opacity=".45"/>`;
  } else if(i===3) {
    for(const [x,y,s] of [[19,30,3],[28,25,4],[38,31,5],[49,23,2],[34,41,2]]) svg+=ellipse(x,y,s,s*.65,old,.62);
  } else {
    svg+=`<path d="${spot(r,31,30,15,4,17)}" fill="${old}" opacity=".63"/>`;
    svg+=drop(23,33,8,1,old,.7)+drop(41,32,11,.9,old,.67);
  }
  for(let k=0;k<3;k++) svg+=ellipse(18+r()*29,20+r()*23,.7+r()*1,.7+r()*.8,old,.54);
  return svg;
}
const renderers={
  wound_blood:blood,wound_pierce:pierce,wound_cut:cut,wound_scrape:scrape,
  bruise_face:i=>bruise(i,64),bruise_body:i=>bruise(i,96),
  wound_chop_face:i=>chop(i,64),wound_chop_body:i=>chop(i,96),
  blood_clothes_extra:clothesBlood,blood_face:faceBlood,
};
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
