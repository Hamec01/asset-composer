import type { AnimationClip } from "@/domain/types";

const neutral = {tx:0,ty:0,rotation:0,scaleX:1,scaleY:1};
/** Compare motion, independent of labels, total duration and inert bone tracks.
 * Looping, easing, masks, depth, IK and attachment/deformation changes matter.
 * Times use normalized milliseconds (rounding introduced by tempo variants).
 */
export function animationMotionSignature(clip: AnimationClip): string {
  const {id, name, label, templateId, reviewMarkers, durationMs, fps, ...motion} = clip;
  const layers = motion.layers.map(l => ({...l, tracks:l.tracks.filter(t =>
    t.keyframes.some(k => Object.entries(neutral).some(([key,value]) => k.transform[key as keyof typeof neutral] !== value)))
    .toSorted((a,b)=>a.boneId.localeCompare(b.boneId))})).filter(l=>l.tracks.length);
  function stable(value: unknown, key=""): unknown {
    if(typeof value === "number") return /^(timeMs|startMs|endMs)$/.test(key) ? Math.round(value/durationMs*1000)/1000 : value;
    if(Array.isArray(value)) return value.map(v=>stable(v));
    if(value && typeof value === "object") return Object.fromEntries(Object.entries(value).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>[k,stable(v,k)]));
    return value;
  }
  return JSON.stringify(stable({...motion,layers}));
}

export function deduplicateAnimations(clips: AnimationClip[]) {
  const unique: AnimationClip[] = [], aliases: Record<string,string> = {};
  const signatures = new Map<string,AnimationClip>();
  for(const clip of clips) {
    const key=animationMotionSignature(clip), original=signatures.get(key);
    if(original) aliases[clip.name]=original.name;
    else {signatures.set(key,clip);unique.push(clip);}
  }
  return {unique,aliases};
}
