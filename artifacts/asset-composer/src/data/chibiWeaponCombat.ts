import type { AnimationClip, BoneTransform } from "@/domain/types";

type Pose = Partial<BoneTransform>;
type Factory = (name: string, label: string, duration: number, loops: boolean, poses: Record<string, Pose[]>, fractions?: number[]) => AnimationClip;
type WeaponPose = readonly [number, number, number];
export interface TokenWeaponCombat {
  name: string; label: string; family: "sword" | "axe"; duration: number;
  phases: readonly WeaponPose[]; recommended: string; block?: boolean;
}
const guard: WeaponPose = [0, 0, 0];
// tx/ty are offsets of the existing floating weapon bone, not invented hands.
// Large windups travel outside the oversized chibi head before the blade turns.
export const TOKEN_WEAPON_COMBAT: TokenWeaponCombat[] = [
  { name: "sword_attack_overhead", label: "Меч · рубящий сверху", family: "sword", duration: 1100, recommended: "swords_fantasy_1", phases: [guard, [125,-55,-30], [135,-85,-45], [45,12,105], [35,30,125], guard] },
  { name: "sword_attack_diagonal", label: "Меч · диагональный удар", family: "sword", duration: 920, recommended: "swords_fantasy_3", phases: [guard, [95,-25,-24], [125,-50,-38], [65,38,135], [35,55,150], guard] },
  { name: "sword_attack_thrust", label: "Меч · колющий выпад", family: "sword", duration: 850, recommended: "swords_fantasy_4", phases: [guard, [15,5,65], [20,0,90], [100,-5,90], [110,-2,90], guard] },
  { name: "sword_attack_rising", label: "Меч · восходящий удар", family: "sword", duration: 1050, recommended: "swords_fantasy_6", phases: [guard, [60,70,130], [90,85,145], [100,-40,30], [90,-60,-5], guard] },
  { name: "sword_block_high", label: "Меч · верхний блок", family: "sword", duration: 1150, recommended: "swords_fantasy_2", block: true, phases: [guard, [70,-135,80], [75,-145,90], [63,-140,97], [65,-130,85], guard] },
  { name: "sword_block_side", label: "Меч · боковое парирование", family: "sword", duration: 900, recommended: "swords_fantasy_0", block: true, phases: [guard, [40,3,20], [45,0,25], [30,8,35], [40,4,20], guard] },
  { name: "sword_block_low", label: "Меч · нижний блок", family: "sword", duration: 1000, recommended: "swords_fantasy_5", block: true, phases: [guard, [45,85,75], [65,90,90], [55,94,100], [40,80,75], guard] },
  { name: "axe_attack_overhead", label: "Боевой топор · тяжёлый удар сверху", family: "axe", duration: 1450, recommended: "axes_more_fantasy_0", phases: [guard, [125,-55,-30], [135,-85,-45], [45,12,105], [35,30,125], guard] },
  { name: "axe_attack_cleave", label: "Боевой топор · широкий рассекатель", family: "axe", duration: 1250, recommended: "axes_fantasy_3", phases: [guard, [95,-25,-24], [125,-50,-38], [65,38,135], [35,55,150], guard] },
  { name: "axe_attack_hook", label: "Боевой топор · зацеп и оттяжка", family: "axe", duration: 1400, recommended: "axes_fantasy_4", phases: [guard, [105,0,-20], [130,-35,-35], [70,35,120], [5,65,135], guard] },
  { name: "axe_block_high", label: "Боевой топор · верхний блок", family: "axe", duration: 1250, recommended: "axes_more_fantasy_7", block: true, phases: [guard, [70,-135,80], [75,-145,90], [63,-140,97], [65,-130,85], guard] },
  { name: "axe_block_shaft", label: "Боевой топор · блок древком", family: "axe", duration: 1100, recommended: "axes_more_fantasy_1", block: true, phases: [guard, [50,10,65], [55,6,80], [40,15,90], [45,10,65], guard] },
  { name: "axe_block_low", label: "Боевой топор · нижний отвод", family: "axe", duration: 1150, recommended: "axes_fantasy_2", block: true, phases: [guard, [45,85,75], [65,90,90], [55,94,100], [40,80,75], guard] },
];

export function createTokenWeaponCombat(factory: Factory): AnimationClip[] {
  return TOKEN_WEAPON_COMBAT.map(action => {
    const fractions = action.block ? [0,.20,.34,.46,.70,1] : [0,.25,.40,.49,.68,1];
    const heavy = action.family === "axe";
    const rotations = action.block ? [0,-2,-3,-6,-2,0] : [0,-3,-5,heavy ? 8 : 5,3,0];
    const result = factory(action.name, action.label, action.duration, false, {
      root: rotations.map((rotation, i) => ({ rotation, ty: i === 3 ? (action.block ? 2 : 3) : 0 })),
      chest: rotations.map(rotation => ({ rotation: rotation * .35 })),
      head: rotations.map(rotation => ({ rotation: -rotation * .7 })),
      token_weapon: action.phases.map(([tx,ty,rotation]) => ({ tx,ty,rotation })),
    }, fractions);
    result.reviewMarkers = fractions.map((f,i) => ({ label: (action.block
      ? ["Готовность", "Подъём защиты", "Блок установлен", "Принятие удара", "Стабилизация", "Возврат"]
      : ["Готовность", "Замах", "Вершина", "Контакт", "Доводка", "Возврат"])[i], timeMs: Math.round(f*action.duration) }));
    return result;
  });
}
