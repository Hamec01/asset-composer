import type {Project,VisualContent} from '@/domain/types';
export function registerForestryAtlas(p:Project,name:string,dataUri:string,width:number,height:number){
  const id=`forestry_atlas_${name}`;p.assets??={};p.assets[id]??={id,name,mimeType:'image/png',width,height,dataUri};return id;
}
/** Nested composites clip first to the source window, then place it on a stable ground frame. */
export function forestryWindow(assetId:string,aw:number,ah:number,crop:readonly number[],scale:number,width:number,height:number):VisualContent{
  const [x,y,w,h]=crop,ww=w*scale,hh=h*scale;
  const window:VisualContent={kind:'composite',width:ww,height:hh,children:[{content:{kind:'raster',assetId},matrix:[aw/w,0,0,ah/h,-x*scale,-y*scale],opacity:1}]};
  return {kind:'composite',width,height,children:[{content:window,matrix:[ww/width,0,0,hh/height,(width-ww)/2,height-hh],opacity:1}]};
}
