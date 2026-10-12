import {advanceDoor,doorRequested,classifyActor,stepWalker,REVIEW_PATH,HUT_INTERIOR,HUT_PORTAL} from './interaction.js';
const $=id=>document.getElementById(id),canvas=$('scene'),ctx=canvas.getContext('2d');
async function image(url){const i=new Image();i.src=url;await i.decode();return i;}
try {
const [base,roof,door,anatomy,clothes,hair,face,atlases]=await Promise.all([
  image('woodcutter-base-v2.png'),image('woodcutter-roof-v2-draft.png'),image('door-frames-draft.png'),
  ...['anatomy','clothes','hair','face'].map(f=>image('../chibi-tokens-v1/'+f+'.png')),
  fetch('../chibi-tokens-v1/atlases.json').then(r=>{if(!r.ok)throw Error('Нет атласа чиби');return r.json();}),
]);
let walker={...REVIEW_PATH[0],next:1,facing:-1,moving:false},doorState={progress:0,phase:'closed'},paused=false,last=0,time=0;
function reset(){walker={...REVIEW_PATH[0],next:1,facing:-1,moving:false};doorState={progress:0,phase:'closed'};time=0;}
$('pause').onclick=()=>{paused=!paused;$('pause').textContent=paused?'Продолжить':'Пауза';};$('restart').onclick=reset;
function region(img,atlas,index,x,y,w,h){ctx.drawImage(img,...atlases[atlas].rects[index],x,y,w,h);}
function actor(){ctx.save();ctx.translate(walker.x,walker.y);ctx.scale(walker.facing*0.75,0.75);if(walker.moving)ctx.translate(0,-Math.abs(Math.sin(time*8))*5);region(anatomy,'anatomy',4,-62,-88,124,92);region(clothes,'clothes',1,-65,-87,130,91);region(anatomy,'anatomy',0,-67,-220,134,156);region(face,'face',0,-23,-151,65,25);region(hair,'hair',0,-74.5,-226.5,149,139);ctx.restore();}
function foreground(){ctx.save();ctx.beginPath();ctx.moveTo(690,570);ctx.lineTo(1030,400);ctx.lineTo(1120,780);ctx.lineTo(770,955);ctx.closePath();ctx.clip();ctx.drawImage(base,0,0,1254,1254);ctx.restore();}
function roofLayer(){if(!$('roof').checked)return;ctx.save();/* Registered three-point affine placement; same transform every frame. */ctx.transform(0.806,-0.064,-0.02,0.622,69,119);ctx.drawImage(roof,0,0,1254,1254);ctx.restore();}
function doorLayer(){
  // One rigid leaf: no independently generated poses, no changing hinge/panel shape.
  // Projection of a vertical hinged rectangle into the isometric ground plane.
  const angle=doorState.progress*Math.PI/2,dx=110*Math.cos(angle)+55*Math.sin(angle),dy=-55*Math.cos(angle)+80*Math.sin(angle);
  ctx.save();ctx.transform(dx/380,dy/380,0,250/840,820,590);
  ctx.drawImage(door,40,10,400,850,0,0,380,840);ctx.restore();
}
function draw(){ctx.clearRect(0,0,1254,1254);const zone=classifyActor(walker);
  if(zone==='behind')actor();ctx.drawImage(base,0,0,1254,1254);
  if(zone==='inside'){actor();foreground();}
  doorLayer();roofLayer();if(zone==='front')actor();
  if($('debug').checked){ctx.save();ctx.strokeStyle='#82d4f4';ctx.lineWidth=3;ctx.beginPath();HUT_INTERIOR.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.stroke();ctx.strokeStyle='#f5cd75';ctx.beginPath();REVIEW_PATH.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.stroke();ctx.beginPath();ctx.arc(HUT_PORTAL.x,HUT_PORTAL.y,110,0,Math.PI*2);ctx.stroke();ctx.restore();}
  $('status').textContent=`Персонаж: ${{front:'перед зданием',inside:'внутри — под крышей',behind:'за зданием'}[zone]} · Дверь: ${{closed:'закрыта',opening:'открывается',open:'открыта',closing:'закрывается'}[doorState.phase]}`;
}
function frame(t){const dt=last?Math.min((t-last)/1000,0.1):0;last=t;if(!paused){time+=dt;doorState=advanceDoor(doorState,dt,doorRequested([walker]));walker=stepWalker(walker,doorState,dt);}draw();requestAnimationFrame(frame);}requestAnimationFrame(frame);
}catch(e){$('status').textContent='Не удалось загрузить сцену: '+e.message;console.error(e);}
