import type { Project } from '@/domain/types';
import { addResourcePack, RESOURCE_CATALOG } from './resourcePack';

const SIZE=1254, CELL=SIZE/4;
/** Atlas frames retain alpha and are clipped, never stretched to a different aspect. */
export function paintedFrame(uri:string,index:number,width=130,height=130,y=-130) {
  const x=(index%4)*CELL,top=Math.floor(index/4)*CELL;
  const s=Math.min(width,height)/CELL, left=-CELL*s/2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-80 -150 160 160"><defs><clipPath id="frame"><rect x="${left}" y="${y}" width="${CELL*s}" height="${CELL*s}"/></clipPath></defs><g clip-path="url(#frame)"><image href="${uri}" x="${left-x*s}" y="${y-top*s}" width="${SIZE*s}" height="${SIZE*s}"/></g></svg>`;
}
export function applyPaintedResourcePack(p:Project,foliage:string,stone:string) {
  addResourcePack(p);
  const empty='<svg xmlns="http://www.w3.org/2000/svg" viewBox="-80 -150 160 160"/>';
  for(const r of RESOURCE_CATALOG) {
    const id=`composer_resource_${r.id}`,t=p.templates.find(t=>t.id===id)!;
    const body=t.boneParts!.find(b=>b.id==='body')!,effect=t.boneParts!.find(b=>b.id==='effect')!;
    let intact:string,damaged:string,depleted:string;
    if(r.kind==='fire') {
      intact=paintedFrame(foliage,6,135,105,-100);damaged=intact;depleted=intact;
      body.attachments={intact,damaged,depleted,cold:intact,embers:paintedFrame(foliage,7,135,105,-100)};
      const flame=paintedFrame(foliage,8,70,100,-127),flameB=paintedFrame(foliage,9,70,100,-127);
      effect.svgData=flame;effect.attachments={hidden:empty,flame,flameB};
      // Replace only the built-in fire attachment cadence, not user bone tracks.
      for(const clip of p.animationClips.filter(c=>c.templateId===id&&['burn','extinguish'].includes(c.name))) {
        const track=clip.attachments?.find(a=>a.boneId==='effect');
        if(track)track.keyframes=clip.name==='burn'?[0,150,300,450,600,750,900,1050,1200].map((timeMs,i)=>({timeMs,name:i%2?'flameB':'flame'})):[{timeMs:0,name:'flame'},{timeMs:200,name:'flameB'},{timeMs:400,name:'flame'},{timeMs:600,name:'hidden'}];
      }
    } else {
      if(r.kind==='bush') {
        const index=r.id==='bush_berries_red'?0:r.id==='bush_berries_blue'?2:4;
        intact=paintedFrame(foliage,index);damaged=intact;depleted=paintedFrame(foliage,index+1);
      } else {
        const mapping:Record<string,[string,number]>={rock_round_boulder:[foliage,10],rock_mossy:[foliage,12],rock_limestone:[foliage,14],rock_flat_slabs:[stone,0],rock_cliff_group:[stone,2],rock_snow_boulder:[stone,4],rock_red_stone:[stone,6],rock_small_pebbles:[stone,11]};
        const [uri,index]=mapping[r.id];
        intact=paintedFrame(uri,index);damaged=paintedFrame(uri,r.id==='rock_small_pebbles'?index:index+1);
        depleted=paintedFrame(stone,r.id==='rock_limestone'?9:r.id==='rock_red_stone'?10:r.id==='rock_small_pebbles'?11:8,110,65,-65);
      }
      body.attachments={intact,damaged,depleted};effect.svgData=empty;
      effect.attachments={hidden:empty,hit:paintedFrame(stone,r.id==='rock_limestone'?13:r.id==='rock_red_stone'?14:12,55,55,-95)};
    }
    body.svgData=intact;
    t.description='Рисованный набор в стиле дуба, сосны и берёзы. Сбор, повреждение и разрушение управляются клипами; запас ресурса контролирует игра.';
  }
}

export async function loadPaintedResourcePack() {
  const images=await Promise.all(['foliage-fire','stone'].map(async name=>{
    const response=await fetch(`${import.meta.env.BASE_URL}asset-packs/composer-resources-v2/${name}.png`);
    if(!response.ok)throw new Error(`Не удалось загрузить ${name}`);
    const blob=await response.blob();
    return await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(new Error(`Не удалось прочитать ${name}`));reader.readAsDataURL(blob);});
  }));
  return (p:Project)=>applyPaintedResourcePack(p,images[0],images[1]);
}
