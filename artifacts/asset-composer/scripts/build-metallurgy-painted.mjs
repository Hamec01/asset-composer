// Authoring/export only. Runtime wiring and acceptance belong to the next agent.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {Resvg} from '@resvg/resvg-js';
import {flameArt} from '../src/data/metallurgyArt.ts';

const pack=resolve('public/asset-packs/metallurgy-v1'),out=resolve(pack,'painted');
mkdirSync(out,{recursive:true});
const uri=file=>'data:image/png;base64,'+readFileSync(file).toString('base64');
const image=(file,x,y,w,h)=>`<image href="${uri(file)}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMax meet"/>`;
const svg=(w,h,body)=>`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;
function exportArt(name,w,h,body,pixelWidth=w){
  const text=svg(w,h,body);writeFileSync(resolve(out,name+'.svg'),text);
  writeFileSync(resolve(out,name+'.png'),new Resvg(text,{fitTo:{mode:'width',value:pixelWidth}}).render().asPng());
}

// One shared torch drawing and flame cycle for both equipment slots.
const handle=image(resolve(out,'icons/torch-source.png'),43,42,42,140);
exportArt('torch-unlit',128,192,handle);
for(let frame=0;frame<4;frame++)exportArt(`torch-lit-${frame}`,128,192,handle+flameArt(frame));
const torchFrames=Array.from({length:4},(_,f)=>`<svg x="${f*32}" y="0" width="32" height="48" viewBox="0 0 128 192">${handle+flameArt(f)}</svg>`).join('');
exportArt('torch-lit-atlas',128,48,torchFrames);
exportArt('torch-unlit-32x48',32,48,`<svg width="32" height="48" viewBox="0 0 128 192">${handle}</svg>`);

// The rack reuses the existing painted spear, shield and short sword, not new weapons.
const base=image(resolve(pack,'armory-painted-editor.png'),0,0,128,144);
const spears=[39,59,79].map(x=>image(resolve(out,'reinforced_spear-reused.png'),x-4,70,8,55)).join('');
const gear=image(resolve(out,'short_sword-reused.png'),35,84,13,42)+image(resolve(out,'reinforced_shield-reused.png'),69,84,37,40);
for(const [state,body] of [['empty',base],['spears',base+spears],['full',base+spears+gear]]){
  exportArt(`armory-rack-${state}-painted`,128,144,body,512);
  exportArt(`armory-rack-${state}-32x48`,32,48,`<svg y="10" width="32" height="36" viewBox="0 0 128 144">${body}</svg>`);
}

// Smoke comes from the existing four-frame forestry source, with a fixed window.
const smokeUri=uri(resolve(out,'smoke-light-reused.png'));
const forge=image(resolve(pack,'forge-idle-editor.png'),0,0,128,128);
const fire=image(resolve(pack,'forge-fire.png'),0,0,128,128);
let activeFrames='';
for(let f=0;f<4;f++){
  const smoke=`<svg x="76" y="-1" width="24" height="25" viewBox="${f*24} 0 24 24"><image href="${smokeUri}" width="96" height="24"/></svg>`;
  const body=forge+fire+smoke;
  exportArt(`forge-active-${f}`,128,128,body,512);
  activeFrames+=`<svg x="${f*96}" width="96" height="96" viewBox="0 0 128 128">${body}</svg>`;
}
exportArt('forge-active-atlas',384,96,activeFrames);

const contract={status:'art-production-awaiting-other-agent-validation',integration:false,testsRunThisStage:false,
 torch:{file:'torch-lit-atlas.png',unlit:'torch-unlit-32x48.png',frameSize:[32,48],frames:4,fps:10,loop:true,grip:[16,38],sourceFacing:'right',left:'mirror once about grip',slots:['weapon','shield'],sameCycleForBothSlots:true,source:'icons/torch-source.png; existing metallurgy flameArt'},
 rack:{states:Object.fromEntries(['empty','spears','full'].map(s=>[s,`armory-rack-${s}-32x48.png`])),frameSize:[32,48],pivot:[16,46],note:'Painted rack base and reused painted weapons. Final socket fitting/depth is delegated.'},
 forge:{file:'forge-active-atlas.png',frames:4,frameSize:[96,96],fps:5,loop:true,canvasPivot:[48,94],smokeSource:'forestry-buildings-v1/smoke.png',note:'Cold building and fire reused. Chimney smoke placement requires world acceptance.'},
 existingParts:{bellows:'../chibi-tokens-v1/work_tools.png / index 10',anvil:'../chibi-tokens-v1/work_stations.png / index 0',quenchTub:'../chibi-tokens-v1/work_stations.png / index 1'},
 canonicalActions:{forge_work:'anvil_hammer',bellows_pump:'knead_dough',quench_water:'gather',cover_charcoal:'scythe_harvest',rake_charcoal:'scythe_harvest'},
 markers:{anvil_hammer:{proposal:true,normalizedContact:.6,effects:['vfx_ember'],anchor:'actual hammer/anvil contact, never screen-estimated'},quench_water:{proposal:true,effect:'existing smoke puff tinted pale as steam',anchor:'actual tub water surface'}}};
writeFileSync(resolve(out,'animation-art-contract.json'),JSON.stringify(contract,null,2));
console.log('Exported painted torch, rack compositions and forge smoke frames from existing art. No tests or game integration run.');
