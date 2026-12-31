import type { AnimationClip, BoneTransform } from "@/domain/types";

type Pose = Partial<BoneTransform>;
type Factory = (name: string, label: string, duration: number, loops: boolean, poses: Record<string, Pose[]>, fractions?: number[]) => AnimationClip;
type WeaponPose = readonly [number, number, number];
export interface TokenWeaponCombat {
  name: string; label: string; family: "sword" | "axe" | "polearm" | "mace"; duration: number;
  phases: readonly WeaponPose[]; recommended: string; block?: boolean;
}
const guard: WeaponPose = [0, 0, 0];
// tx/ty are offsets of the existing floating weapon bone, not invented hands.
// They tell the way of the hand; how far it goes from the body is held by weaponReach.ts.
export const TOKEN_WEAPON_COMBAT: TokenWeaponCombat[] = [
  { name: "iron_sword_attack_slash", label: "Меч · боковая рубка", family: "sword", duration: 900, recommended: "weapons_2", phases: [guard, [85,-15,10], [125,-35,-20], [135,20,95], [75,50,140], guard] },
  { name: "great_sword_attack_crash", label: "Двуручный меч · тяжёлое рассечение", family: "sword", duration: 1480, recommended: "weapons_3", phases: [guard, [125,-35,-25], [160,-80,-60], [130,15,85], [90,80,150], guard] },
  { name: "wood_axe_attack_chop", label: "Топор · размашистая рубка", family: "axe", duration: 1160, recommended: "weapons_4", phases: [guard, [85,-25,-15], [130,-65,-40], [145,5,80], [80,70,120], guard] },
  { name: "mace_attack_smash", label: "Булава · удар с отскоком", family: "mace", duration: 1320, recommended: "weapons_5", phases: [guard, [100,-35,-20], [135,-65,-50], [125,55,130], [110,15,75], guard] },
  { name: "shortsword_attack_cut", label: "Короткий железный меч · короткая подсечка", family: "sword", duration: 760, recommended: "swords_fantasy_0", phases: [guard, [35,25,45], [75,48,85], [90,10,120], [40,40,145], guard] },
  { name: "heavy_sword_attack_hew", label: "Двуручный тяжёлый меч · обрушение", family: "sword", duration: 1580, recommended: "swords_fantasy_2", phases: [guard, [130,-45,-15], [155,-95,-50], [110,0,70], [60,75,145], guard] },
  { name: "falchion_attack_draw", label: "Фальшион · рубка с протяжкой", family: "sword", duration: 1120, recommended: "swords_fantasy_5", phases: [guard, [90,-5,-15], [140,-35,-30], [100,40,115], [30,70,135], guard] },
  { name: "runeblade_attack_reverse", label: "Рунический клинок · обратный разрез", family: "sword", duration: 1180, recommended: "swords_fantasy_7", phases: [guard, [70,55,125], [115,80,160], [150,10,65], [75,-45,10], guard] },
  { name: "iron_axe_attack_split", label: "Железная секира · раскалывающий удар", family: "axe", duration: 1280, recommended: "axes_fantasy_0", phases: [guard, [95,-50,-20], [145,-100,-55], [105,-5,60], [65,60,125], guard] },
  { name: "crescent_axe_attack_arc", label: "Топор-полумесяц · круговой срез", family: "axe", duration: 1140, recommended: "axes_fantasy_1", phases: [guard, [85,45,105], [145,60,145], [155,-15,40], [100,-50,5], guard] },
  { name: "pick_axe_attack_pierce", label: "Топор с клевцом · пробивающий выпад", family: "axe", duration: 1220, recommended: "axes_fantasy_2", phases: [guard, [65,25,55], [90,10,80], [175,15,95], [95,45,120], guard] },
  { name: "executioner_axe_attack_drop", label: "Секира палача · отвесная рубка", family: "axe", duration: 1750, recommended: "axes_fantasy_5", phases: [guard, [140,-65,-10], [165,-120,-35], [145,-20,45], [100,90,165], guard] },
  { name: "northern_axe_attack_backhand", label: "Северный топор · обратный взмах", family: "axe", duration: 1190, recommended: "axes_fantasy_6", phases: [guard, [80,70,155], [135,85,175], [160,-10,55], [110,-65,-15], guard] },
  { name: "black_axe_attack_cross", label: "Чернёная секира · двойное рассечение", family: "axe", duration: 1680, recommended: "axes_fantasy_7", phases: [guard, [140,-40,-35], [115,65,135], [155,-40,15], [90,75,150], guard] },
  { name: "poleaxe_attack_drive", label: "Полэкс · толчок остриём", family: "axe", duration: 1380, recommended: "axes_more_fantasy_1", phases: [guard, [95,30,45], [135,20,85], [205,5,90], [140,55,120], guard] },
  { name: "sun_axe_attack_lift", label: "Солнечная секира · восходящая рубка", family: "axe", duration: 1330, recommended: "axes_more_fantasy_2", phases: [guard, [100,65,125], [150,100,165], [165,-20,35], [125,-75,-25], guard] },
  { name: "moon_axe_attack_sweep", label: "Лунный топор · низкий полукруг", family: "axe", duration: 1270, recommended: "axes_more_fantasy_3", phases: [guard, [95,40,60], [155,80,100], [170,70,135], [100,20,170], guard] },
  { name: "orc_axe_attack_drag", label: "Топор орка · зацеп с рывком", family: "axe", duration: 1520, recommended: "axes_more_fantasy_4", phases: [guard, [125,-20,-25], [175,-40,-40], [150,60,130], [45,95,160], guard] },
  { name: "tribal_axe_attack_snap", label: "Племенной топор · короткий хлёст", family: "axe", duration: 880, recommended: "axes_more_fantasy_5", phases: [guard, [75,-10,-10], [120,-35,-45], [125,25,95], [85,50,125], guard] },
  { name: "rune_axe_attack_feint", label: "Руническая секира · финт и удар", family: "axe", duration: 1440, recommended: "axes_more_fantasy_6", phases: [guard, [135,5,65], [95,25,35], [170,30,100], [115,65,145], guard] },
  { name: "royal_axe_attack_turn", label: "Королевская секира · разворот лезвия", family: "axe", duration: 1640, recommended: "axes_more_fantasy_7", phases: [guard, [130,50,110], [170,30,155], [185,-35,30], [135,65,125], guard] },
  { name: "halberd_attack_hook", label: "Алебарда · зацеп с оттяжкой", family: "polearm", duration: 1550, recommended: "arsenal_halberd_0", phases: [guard, [115,-15,35], [150,-20,65], [135,30,100], [40,65,115], guard] },
  { name: "morningstar_attack_crush", label: "Моргенштерн · сокрушающая дуга", family: "mace", duration: 1420, recommended: "arsenal_morningstar_0", phases: [guard, [105,-40,-25], [140,-70,-55], [85,30,110], [45,65,155], guard] },
  { name: "zweihander_attack_sweep", label: "Цвайхендер · широкий взмах", family: "sword", duration: 1650, recommended: "arsenal_zweihander_0", phases: [guard, [120,10,25], [155,35,50], [130,5,110], [60,-15,155], guard] },
  { name: "estoc_attack_lunge", label: "Эсток · глубокий выпад", family: "sword", duration: 980, recommended: "arsenal_estoc_0", phases: [guard, [25,18,72], [40,12,88], [145,8,92], [120,12,88], guard] },
  { name: "yatagan_attack_drawcut", label: "Ятаган · режущая протяжка", family: "sword", duration: 1080, recommended: "arsenal_yatagan_0", phases: [guard, [80,50,120], [115,65,140], [130,-15,45], [55,25,75], guard] },
  { name: "flamberge_attack_cross", label: "Фламберг · перекрёстный удар", family: "sword", duration: 1500, recommended: "arsenal_flamberge_0", phases: [guard, [115,-30,-20], [150,-55,-35], [95,45,130], [130,-10,35], guard] },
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

/** Every offensive weapon has an explicit default attack; blocks remain optional. */
export const TOKEN_WEAPON_ANIMATIONS: Record<string, string> = {
  weapons_0: "bow_attack", weapons_1: "spear_attack", weapons_2: "iron_sword_attack_slash",
  weapons_3: "great_sword_attack_crash", weapons_4: "wood_axe_attack_chop", weapons_5: "mace_attack_smash",
  swords_fantasy_0: "shortsword_attack_cut", swords_fantasy_1: "sword_attack_overhead",
  swords_fantasy_2: "heavy_sword_attack_hew", swords_fantasy_3: "sword_attack_diagonal",
  swords_fantasy_4: "sword_attack_thrust", swords_fantasy_5: "falchion_attack_draw",
  swords_fantasy_6: "sword_attack_rising", swords_fantasy_7: "runeblade_attack_reverse",
  ...Object.fromEntries(TOKEN_WEAPON_COMBAT.filter(a => !a.block && (a.recommended.startsWith("axes_") || a.recommended.startsWith("arsenal_"))).map(a => [a.recommended, a.name])),
};

/** Weapons of Artalon and Tel'faren strike with the actions of the weapons they are closest to. */
export const SOUTHERN_WEAPON_ANIMATIONS: Record<string, string> = {
  artalon_weapons_0: "sword_attack_diagonal", artalon_weapons_1: "great_sword_attack_crash", artalon_weapons_2: "spear_attack", artalon_weapons_3: "pick_axe_attack_pierce",
  artalon_weapons_4: "yatagan_attack_drawcut", artalon_weapons_5: "poleaxe_attack_drive", artalon_weapons_6: "shortsword_attack_cut", artalon_weapons_7: "falchion_attack_draw",
};

export function createTokenWeaponCombat(factory: Factory): AnimationClip[] {
  return TOKEN_WEAPON_COMBAT.map(action => {
    const fractions = action.block ? [0,.20,.34,.46,.70,1] : [0,.25,.40,.49,.68,1];
    const heavy = action.family !== "sword" || ["arsenal_zweihander_0", "arsenal_flamberge_0", "swords_fantasy_2", "weapons_3"].includes(action.recommended);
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
