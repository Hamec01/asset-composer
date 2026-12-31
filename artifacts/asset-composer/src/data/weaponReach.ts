import type { AnimationClip } from "@/domain/types";

/**
 * The law of the held weapon: in a blow or a block the fist on the handle stays by the body, only the blade reaches further. The game keeps the same numbers
 * (engine: MeleeTrace.Hand and MeleeTrace.LungeHand). Units: 100 are a metre; measured from the middle of the body, at the height of the weapon bone.
 */
export const HAND_LIMIT = 45, LUNGE_LIMIT = 60;
/** The weapon bone at rest, beside the body, and the fist on a handle from it: a tenth from the lower end of a weapon. */
const REST = 85, FIST = 8, BULGE = 5;
const BLOW = /attack|slash|thrust|stab|slam|flurry|block|_combo$/, LUNGE = /thrust|lunge|pierce|drive|^spear_attack|^artalon_/;
/** How far the fist may go in this clip; null when it is no blow (work, walking, shooting, lying). */
export function handLimit(name: string): number | null {
  if (/^bow_|bow|shot|knockdown|lying|get_up/.test(name)) return null;
  return name.startsWith("artalon_") || BLOW.test(name) ? LUNGE.test(name) ? LUNGE_LIMIT : HAND_LIMIT : null;
}
/** A fist brought back towards the middle of the body when it is beyond the limit. */
export function held(x: number, y: number, limit: number): readonly [number, number] { const far = Math.hypot(x, y); return far <= limit ? [x, y] : [x * limit / far, y * limit / far]; }
type Placed = { tx: number; ty: number; rotation: number };
export function fistOf(t: Placed) { const a = t.rotation * Math.PI / 180; return { x: REST + t.tx - Math.sin(a) * FIST, y: t.ty + Math.cos(a) * FIST }; }
/** The same clip with the fist kept within its limit. A weapon that turns fast bulges out a little between two points, so the points stand that much closer. */
export function withinReach(clip: AnimationClip): AnimationClip {
  const most = handLimit(clip.name); if (most === null) return clip; const limit = most - BULGE;
  return { ...clip, layers: clip.layers.map(layer => ({ ...layer, tracks: layer.tracks.map(track => track.boneId !== "token_weapon" ? track : { ...track, keyframes: track.keyframes.map(k => {
    const fist = fistOf(k.transform), far = Math.hypot(fist.x, fist.y); if (far <= limit) return k;
    const back = limit / far - 1; return { ...k, transform: { ...k.transform, tx: Math.round((k.transform.tx + fist.x * back) * 100) / 100, ty: Math.round((k.transform.ty + fist.y * back) * 100) / 100 } };
  }) }) })) };
}
