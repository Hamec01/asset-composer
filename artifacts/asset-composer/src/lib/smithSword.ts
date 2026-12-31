import type { Item, Project, VisualAsset } from "@/domain/types";
import { TOKEN_LICENSE } from "@/data/chibiTokenPack";
import { SMITH_PARTS } from "./smithParts";

/**
 * A sword put together of a blade, a guard and a hilt (smith-v1), sized and coloured part by part.
 * Sheet, joints and limits repeat the game's own (engine: SmithSwords.cs, SmithPictures.cs): what is made here can be forged there.
 */
export const SMITH_PATH = `${import.meta.env.BASE_URL}asset-packs/smith-v1/`;
export const SWORD_SHEET = { width: 640, height: 2300, joint: 1940, shrunk: 2, sleeve: 44 } as const;
const POINTS_PER_UNIT = 6.7, HAND_AT = SWORD_SHEET.joint + 110, HAND_UNDER = 8.3;
export const SWORD_ITEM_PREFIX = "smith_sword_", SWORD_ANIMATION = "iron_sword_attack_slash";
const DESIGN_TAG = "smith-design:";

export type SwordPartKind = "blade" | "guard" | "hilt";
/** Unique: closed at a smith's in the game until it is learned. Unknown: the game has no row for it yet and will not take it. */
export interface SwordPart { id: string; kind: SwordPartKind; name: string; file: string; cm: number; unique: boolean; unknown?: boolean }
/** Notches: 2 as the part is drawn, how far each goes is in NOTCH_RANGE; guardDepth is the breadth of the guard along the sword. A colour of null: as painted. */
export interface SwordDesign { blade: string; guard: string; hilt: string; length: number; width: number; guardSize: number; guardDepth: number; tier: number; colors: Record<SwordPartKind, string | null> }
export const MIDDLE = 2;
export const NOTCH_RANGE = { length: [0, 9], width: [0, 9], guardSize: [-3, 4], guardDepth: [-3, 4] } as const satisfies Record<string, readonly [number, number]>;
export const DEFAULT_SWORD: SwordDesign = { blade: "arming", guard: "bar", hilt: "leather_brown", length: MIDDLE, width: MIDDLE, guardSize: MIDDLE, guardDepth: MIDDLE, tier: 2, colors: { blade: null, guard: null, hilt: null } };
const rows = Object.keys(SMITH_PARTS), order = (id: string, kind: SwordPartKind) => { const at = rows.indexOf(`${kind}_${id}`); return at < 0 ? rows.length : at; };
/** The parts the pack holds; a new part of the artist's comes by itself. */
export function swordParts(manifest: { assets?: { id: string; file: string; category?: string; name?: string }[] }): SwordPart[] {
  return (manifest.assets ?? []).flatMap(a => a.category === "blade" || a.category === "guard" || a.category === "hilt"
    ? [{ id: a.id.slice(a.category.length + 1), kind: a.category as SwordPartKind, name: SMITH_PARTS[a.id]?.[0] ?? a.name ?? a.id.slice(a.category.length + 1).replaceAll("_", " "), file: a.file, cm: SMITH_PARTS[a.id]?.[1] ?? 0, unique: SMITH_PARTS[a.id]?.[2] ?? false, ...(SMITH_PARTS[a.id] ? {} : { unknown: true }) }] : [])
    .sort((a, b) => order(a.id, a.kind) - order(b.id, b.kind));
}

// ---------- The numbers, the same as the game's ----------
const share = (notch: number) => (notch - MIDDLE) / MIDDLE;
const guardShare = (notch: number) => notch >= 0 ? 1 + .25 * share(notch) : .75 + .15 * notch;
/** In the picture: a blade up to twice as long and as wide, a guard down to a third. */
export const swordStretch = (d: SwordDesign) => ({ longer: d.length <= 4 ? 1 + .15 * share(d.length) : 1.15 + .17 * (d.length - 4), wider: d.width <= 4 ? 1 + .2 * share(d.width) : 1.2 + .16 * (d.width - 4), guard: guardShare(d.guardSize), deeper: guardShare(d.guardDepth) });
/** One sign for a notch: 0 to 9, and a, b, c for one, two, three below 0. */
const sign = (notch: number) => notch < 0 ? "abc"[-1 - notch] : String(notch);
/** What the length of the blade alone makes of the ordinary sword's blow (engine: SmithSwords.Blade). */
export function bladeBlow(cm: number) {
  const short = Math.max(0, 70 - cm), long = Math.max(0, cm - 80), twoHanded = cm >= 105;
  return { reach: 1 + (long * .0095 - short * .0145) / 1.9, harm: (1 + long * .004 - short * .007) * (twoHanded ? 1.5 : 1), time: (1 + long * .004 - short * .0066) * (twoHanded ? 1.27 : 1), twoHanded };
}
export function swordBlow(d: SwordDesign) {
  const blade = bladeBlow(SMITH_PARTS[`blade_${d.blade}`]?.[1] ?? 70);
  return { reach: (1.9 + .2 * share(d.length)) * blade.reach, harm: (1 + .12 * share(d.width)) * blade.harm, block: .5 + .08 * share(d.guardSize), twoHanded: blade.twoHanded,
    seconds: .984 * blade.time * (1 + .08 * share(d.length)) * (1 + .1 * share(d.width)) * (1 + .03 * share(d.guardSize)) };
}
/** How well it is forged, the game's own steps (engine: SmithGoods): harm of the blow and price go by it. */
export const SWORD_TIERS = ["Грубый", "Обычный", "Добротный", "Отличный", "Мастерский", "Шедевр"] as const;
/** The word the game knows the sword by: "sabre-bar-scale-402-c5f84b4_x_x"; notches in the middle and parts as painted are left out (engine: SmithSwords.Paint). */
export function swordWord(d: SwordDesign) {
  const fit = [d.length, d.width, d.guardSize, ...(d.guardDepth === MIDDLE ? [] : [d.guardDepth])].map(sign).join("");
  const paint = (["blade", "guard", "hilt"] as const).map(kind => d.colors[kind]?.slice(1).toLowerCase() ?? "x").join("_");
  return `${d.blade}-${d.guard}-${d.hilt}${fit === "222" ? "" : `-${fit}`}${paint === "x_x_x" ? "" : `-c${paint}`}`;
}

// ---------- The picture ----------
export interface Pixels { width: number; height: number; data: Uint8ClampedArray }
/** Paints a part: a blade and a guard by their grey metal, the gold stays; a hilt by its winding, the metal of the pommel stays. Dark lines stay dark. */
export function paintPart(source: Pixels, kind: SwordPartKind, color: string | null): Pixels {
  if (!color || !/^#[0-9a-f]{6}$/i.test(color)) return source;
  const { data } = source, tone = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16));
  const count = data.length / 4, tinted = new Float32Array(count); let coloured = 0, seen = 0;
  for (let i = 0; i < count; i++) {
    const at = i * 4; if (data[at + 3] < 8) continue;
    const top = Math.max(data[at], data[at + 1], data[at + 2]), low = Math.min(data[at], data[at + 1], data[at + 2]);
    tinted[i] = Math.min(1, Math.max(0, ((top ? (top - low) / top : 0) - .12) / .16));
    if (top > 50) { seen++; if (tinted[i] > .5) coloured++; }
  }
  // A hilt of grey scales has no coloured winding: there the grey is the winding.
  const byColour = kind === "hilt" && coloured > seen * .4;
  let sum = 0, weight = 0; const light = (at: number) => data[at] * .3 + data[at + 1] * .59 + data[at + 2] * .11;
  for (let i = 0; i < count; i++) {
    if (!data[i * 4 + 3]) continue; if (!byColour) tinted[i] = 1 - tinted[i];
    const l = light(i * 4); if (l > 40) { sum += l * tinted[i]; weight += tinted[i]; }
  }
  const mean = weight ? sum / weight : 128, out = new Uint8ClampedArray(data);
  for (let i = 0; i < count; i++) {
    const w = tinted[i], at = i * 4; if (!w || !data[at + 3]) continue; const l = light(at) / mean;
    for (let c = 0; c < 3; c++) {
      // Up to the middle light the colour itself, above it runs towards white, so that a highlight stays one.
      const v = l <= 1 ? tone[c] * l : tone[c] + (255 - tone[c]) * Math.min(1, (l - 1) * .8);
      out[at + c] = data[at + c] * (1 - w) + v * w;
    }
  }
  return { width: source.width, height: source.height, data: out };
}
/** Hilt, blade and guard one over another, each stretched from its joint; half the size of the sheet. */
export function composeSword(parts: Record<SwordPartKind, Pixels>, design: SwordDesign): Pixels {
  const { width: W, height: H, joint, shrunk, sleeve } = SWORD_SHEET, sheet = new Float32Array(W * H * 4), k = swordStretch(design), axis = W / 2;
  function lay(p: Pixels, jx: number, jy: number, across: (x: number) => number, down: (y: number) => number) {
    const columns = Array.from({ length: W }, (_, x) => across(x - axis) + jx), sum = [0, 0, 0, 0];
    const add = (from: number, part: number) => { if (part <= 0 || !p.data[from + 3]) return; const a = p.data[from + 3] / 255 * part; for (let c = 0; c < 3; c++) sum[c] += p.data[from + c] / 255 * a; sum[3] += a; };
    for (let y = 0; y < H; y++) {
      const v = down(y - joint) + jy; if (v < 0 || v > p.height - 1) continue;
      const v0 = Math.floor(v), fv = v - v0, v1 = Math.min(v0 + 1, p.height - 1);
      for (let x = 0; x < W; x++) {
        const u = columns[x]; if (u < 0 || u > p.width - 1) continue;
        const u0 = Math.floor(u), fu = u - u0, u1 = Math.min(u0 + 1, p.width - 1); sum[0] = sum[1] = sum[2] = sum[3] = 0;
        add((v0 * p.width + u0) * 4, (1 - fu) * (1 - fv)); add((v0 * p.width + u1) * 4, fu * (1 - fv)); add((v1 * p.width + u0) * 4, (1 - fu) * fv); add((v1 * p.width + u1) * 4, fu * fv);
        if (sum[3] <= 0) continue; const to = (y * W + x) * 4; for (let c = 0; c < 4; c++) sheet[to + c] = sum[c] + sheet[to + c] * (1 - sum[3]);
      }
    }
  }
  lay(parts.hilt, 120, 0, x => x, y => y);
  lay(parts.blade, 160, 1100, x => x / k.wider, y => y < 0 ? y / k.longer : y);
  // The sleeve in the middle of the guard hides both joints: a larger guard leaves it as drawn, a smaller one is made smaller whole.
  const middling = sleeve * Math.min(1, k.guard / .75);
  lay(parts.guard, 240, 160, x => Math.sign(x) * (Math.abs(x) <= middling ? Math.abs(x) * sleeve / middling : sleeve + (Math.abs(x) - middling) / k.guard), y => y / k.deeper);
  const w = W / shrunk, h = H / shrunk, data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let r = 0, g = 0, b = 0, a = 0;
    for (let j = 0; j < shrunk; j++) for (let i = 0; i < shrunk; i++) { const at = ((y * shrunk + j) * W + x * shrunk + i) * 4; r += sheet[at]; g += sheet[at + 1]; b += sheet[at + 2]; a += sheet[at + 3]; }
    if (a <= 0) continue; const to = (y * w + x) * 4; data[to] = r / a * 255; data[to + 1] = g / a * 255; data[to + 2] = b / a * 255; data[to + 3] = a / (shrunk * shrunk) * 255;
  }
  return { width: w, height: h, data };
}
export interface Crop { x: number; y: number; width: number; height: number }
export function visibleBox(p: Pixels): Crop {
  let left = p.width, top = p.height, right = -1, bottom = -1;
  for (let y = 0; y < p.height; y++) for (let x = 0; x < p.width; x++) if (p.data[(y * p.width + x) * 4 + 3] > 0) { left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y); }
  return right < 0 ? { x: 0, y: 0, width: 1, height: 1 } : { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
}

// ---------- The thing in the project ----------
/** A weapon of the chibi, held where the ordinary sword is held. Box: the part of the sheet its picture holds. */
export function swordItem(id: string, name: string, design: SwordDesign, assetId: string, box: Crop): Item {
  const unit = POINTS_PER_UNIT / SWORD_SHEET.shrunk, width = box.width / unit, height = box.height / unit;
  return {
    id, name, description: "Собран из клинка, гарды и рукояти кузни", category: "weapon_main",
    compatibility: { skeletonFamilies: ["chibi_token_v1"], species: [], viewProfiles: ["side_view"] }, allowedSlots: ["token_main"], fitProfile: "standard",
    paletteChannels: [], hasOwnAnimation: false, animationClipId: null, anchorRules: {}, svgLayers: [], coordinateMode: "bone_local",
    parts: [{ id: `part_${id}`, boneId: "token_weapon", content: { kind: "composite", width, height, children: [{ content: { kind: "raster", assetId }, matrix: [1, 0, 0, 1, 0, 0], opacity: 1 }] },
      metrics: { viewBoxX: 0, viewBoxY: 0, viewBoxWidth: width, viewBoxHeight: height, visualMinX: 0, visualMinY: 0, visualWidth: width, visualHeight: height },
      pivot: { x: 0, y: 0, preset: "custom" }, coordinateMode: "bone_local", zOffset: 0,
      localTransform: { x: (box.x - SWORD_SHEET.width / SWORD_SHEET.shrunk / 2) / unit, y: box.y / unit - HAND_AT / POINTS_PER_UNIT + HAND_UNDER, rotation: 0, scaleX: 1, scaleY: 1 } }],
    licenseMeta: { ...TOKEN_LICENSE },
    tags: ["чиби", "меч", "кузня", "user_drawn", `token-weapon-animation:${SWORD_ANIMATION}`, DESIGN_TAG + JSON.stringify(design)],
  };
}
/** The design a saved sword was made by, to open it again; null for any other thing. */
export function designOf(item: Pick<Item, "tags">): SwordDesign | null {
  const tag = item.tags.find(t => t.startsWith(DESIGN_TAG)); if (!tag) return null;
  try { const d = JSON.parse(tag.slice(DESIGN_TAG.length)) as SwordDesign; return { ...DEFAULT_SWORD, ...d, colors: { ...DEFAULT_SWORD.colors, ...d.colors } }; } catch { return null; }
}
export function putSword(p: Project, item: Item, asset: VisualAsset) {
  p.assets = { ...p.assets, [asset.id]: asset };
  const at = p.items.findIndex(i => i.id === item.id); if (at >= 0) p.items[at] = item; else p.items.push(item);
}
