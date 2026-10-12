/** Deterministic interaction model shared by the art review and tests.
 * The game supplies position/occupancy; this module never awards resources.
 */
export function pointInPolygon(point, polygon) {
  let inside=false;
  for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
    const a=polygon[i],b=polygon[j];
    if((a.y>point.y)!==(b.y>point.y)&&point.x<(b.x-a.x)*(point.y-a.y)/(b.y-a.y)+a.x)inside=!inside;
  }
  return inside;
}
export const HUT_INTERIOR=[{x:240,y:650},{x:610,y:440},{x:960,y:655},{x:630,y:875}];
export const HUT_PORTAL={x:887,y:786};
export function classifyActor(point){
  if(pointInPolygon(point,HUT_INTERIOR))return 'inside';
  return point.y < 620 ? 'behind':'front';
}
export function advanceDoor(state,dt,requestOpen){
  const delta=Math.max(0,Math.min(dt,0.1))/0.55;
  const progress=Math.min(1,Math.max(0,state.progress+(requestOpen?delta:-delta)));
  return {progress,phase:progress===0?'closed':progress===1?'open':requestOpen?'opening':'closing'};
}
export function doorRequested(actors){
  return actors.some(p=>Math.hypot(p.x-HUT_PORTAL.x,p.y-HUT_PORTAL.y)<165);
}
// Explicit outside -> threshold -> interior path, then exit and walk behind.
export const REVIEW_PATH=[
  {x:1090,y:910},{x:965,y:840},{x:887,y:786},{x:790,y:735},
  {x:630,y:705},{x:790,y:735},{x:887,y:786},{x:965,y:840},
  {x:1130,y:820},{x:1180,y:530},{x:1050,y:250},{x:430,y:230},
  {x:100,y:530},{x:100,y:920},{x:600,y:1070},{x:1090,y:910},
];

/** Stops approach until the doorway is clear. Door remains open near threshold. */
export function stepWalker(walker,door,dt){
  const target=REVIEW_PATH[walker.next],dx=target.x-walker.x,dy=target.y-walker.y;
  const distance=Math.hypot(dx,dy),step=Math.min(distance,110*Math.max(0,Math.min(dt,0.1)));
  const atDoor=Math.hypot(walker.x-HUT_PORTAL.x,walker.y-HUT_PORTAL.y)<110;
  if(atDoor&&door.progress<0.92)return {...walker,moving:false};
  if(distance<1)return {...walker,next:(walker.next+1)%REVIEW_PATH.length,moving:false};
  return {...walker,x:walker.x+dx/distance*step,y:walker.y+dy/distance*step,moving:true,facing:dx<0?-1:1};
}
