import type { AttachmentOverride, Entity, Item } from "@/domain/types";

export interface BeardFit { x:number; y:number; scaleX:number; scaleY:number; rotation:number }
export const TOKEN_BEARD_FIT_REFERENCES = {
  jawWide:{x:0,y:0,scaleX:1.26,scaleY:1.32,rotation:0},
  jawOffset:{x:8,y:9,scaleX:.99,scaleY:1.19,rotation:0},
  shortRound:{x:0,y:4,scaleX:1.07,scaleY:1.23,rotation:0},
} satisfies Record<string,BeardFit>;
/** Shape index is independent of skin: round/oval/square/pointed = 0/1/2/3. */
export const TOKEN_BEARD_HEAD_FITS: Record<string,Partial<Record<number,BeardFit>>> = {
  extras_0:{0:TOKEN_BEARD_FIT_REFERENCES.shortRound},
};
export function tokenDefaultBeardFit(id:string,headId?:string|null): BeardFit|undefined {
  const shape=headId?.match(/^(?:token_item_)?heads_(\d+)$/);
  return TOKEN_BEARD_HEAD_FITS[id.replace(/^token_item_/,"")]?.[shape?Number(shape[1])%4:0];
}
export function isAutomaticTokenBeardFit(override:Partial<AttachmentOverride>): boolean {
  return override.tokenFitMode==="auto" || override.tokenFitMode!=="manual" && !override.anchorId && !override.bindMode &&
    (override.scaleX??1)===1 && (override.scaleY??1)===1 && (override.offsetX??0)===0 && (override.offsetY??0)===0 && (override.rotation??0)===0;
}
export function automaticTokenBeardOverride(entity:Entity,item:Item,override:Partial<AttachmentOverride>): Partial<AttachmentOverride> {
  if(!isAutomaticTokenBeardFit(override)) return override;
  const fit=tokenDefaultBeardFit(item.id,entity.slots.find(s=>s.slotId==="token_headshape")?.itemId);
  if(!fit) return override.tokenFitMode==="auto"?{tokenFitMode:"auto"}:override;
  const part=item.parts?.[0];if(!part || part.editorDocumentId || part.source) return override;
  const cx=part.localTransform.x+part.metrics.viewBoxWidth/2,cy=part.localTransform.y+part.metrics.viewBoxHeight/2;
  return {...override,tokenFitMode:"auto",scaleX:fit.scaleX,scaleY:fit.scaleY,rotation:fit.rotation,
    offsetX:cx+fit.x-cx*fit.scaleX,offsetY:cy+fit.y-cy*fit.scaleY};
}
