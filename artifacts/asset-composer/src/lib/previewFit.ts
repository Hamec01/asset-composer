import type {AABB,EvaluatedVisual,VisualContent} from '@/domain/types';
function hasArtwork(content:VisualContent|undefined,svg=''):boolean{
  if(content?.kind==='composite')return content.children.some(c=>c.opacity>0&&hasArtwork(c.content));
  if(content&&content.kind!=='vector')return true;
  return /<(?:path|rect|circle|ellipse|polygon|polyline|line|image|text|use)\b/i.test(content?.svgData??svg);
}
/** Empty editing layers and hidden attachments must not shrink the real artwork. */
export function visiblePreviewBounds(visuals:EvaluatedVisual[]):AABB[]{
  return visuals.filter(v=>(v.opacity??1)>0&&hasArtwork(v.content,v.svgData)).map(v=>v.worldBounds);
}
/** Camera-only fit: never mutates sprite/world scale or the ground pivot. */
export function fitPreviewBounds(bounds:AABB[],width:number,height:number,padding=.06){
  const valid=bounds.filter(b=>[b.minX,b.minY,b.maxX,b.maxY].every(Number.isFinite));
  if(!valid.length)return {scale:1,x:width/2,y:height/2};
  const minX=Math.min(...valid.map(b=>b.minX)),minY=Math.min(...valid.map(b=>b.minY));
  const maxX=Math.max(...valid.map(b=>b.maxX)),maxY=Math.max(...valid.map(b=>b.maxY));
  const scale=Math.min(width/Math.max(1,maxX-minX),height/Math.max(1,maxY-minY))*(1-padding*2);
  return {scale,x:width/2-(minX+maxX)/2*scale,y:height/2-(minY+maxY)/2*scale};
}
