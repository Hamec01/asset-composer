import type { AnimationClip, BoneTransform } from "@/domain/types";

type Pose = Partial<BoneTransform>;
const neutral: BoneTransform = { tx: 0, ty: 0, rotation: 0, scaleX: 1, scaleY: 1 };

function makeClip(
  name: string,
  label: string,
  durationMs: number,
  loops: boolean,
  fractions: readonly number[],
  poses: Record<string, readonly Pose[]>,
  markers: readonly string[],
): AnimationClip {
  return {
    id: `token__${name}`,
    name,
    label,
    skeletonFamily: "chibi_token_v1",
    durationMs,
    fps: 24,
    loops,
    layers: [
      {
        mask: "full_body",
        tracks: Object.entries(poses).map(([boneId, values]) => ({
          boneId,
          keyframes: values.map((p, i) => ({
            timeMs: Math.round(fractions[i] * durationMs),
            easing: "ease_in_out" as const,
            transform: { ...neutral, ...p },
          })),
        })),
      },
    ],
    equipmentDepth: [
      { slotId: "token_main", keyframes: [{ timeMs: 0, slot: "EQUIPMENT_FRONT" }] },
      { slotId: "token_off", keyframes: [{ timeMs: 0, slot: "EQUIPMENT_FRONT" }] },
    ],
    reviewMarkers: fractions.map((f, i) => ({
      label: markers[i] ?? `${i}`,
      timeMs: Math.round(f * durationMs),
    })),
  };
}

// Shared boundary poses so each skill clip joins seamlessly into the next.
// Note: token_offhand is a child of chest (rest tx=-54, ty=-16), so counter-rotate
// by -(root.rotation + chest.rotation) whenever the tower shield must stay upright on the ground.
const readyEnd = {
  root: { tx: 6, ty: 2, rotation: 3 },
  chest: { ty: 3, rotation: 3, scaleY: 0.97 },
  head: { ty: 1, rotation: -4 },
  token_offhand: { tx: 118, ty: -4, rotation: -6 },
  token_weapon: { tx: -6, ty: -14, rotation: 78 },
} as const;

const raiseEnd = {
  root: { tx: -6, ty: -2, rotation: -5 },
  chest: { ty: -2, rotation: -6, scaleY: 1.02 },
  head: { ty: -2, rotation: 5 },
  token_offhand: { tx: 116, ty: -138, rotation: -18 },
  token_weapon: { tx: -26, ty: 22, rotation: 86 },
} as const;

const slamEnd = {
  root: { tx: 10, ty: 3, rotation: 5 },
  chest: { ty: 3, rotation: 4, scaleY: 0.96 },
  head: { ty: 1, rotation: -4 },
  token_offhand: { tx: 122, ty: -8, rotation: -9 },
  token_weapon: { tx: 4, ty: -6, rotation: 110 },
} as const;

const lyingPose = {
  root: { tx: -60, ty: -14, rotation: -86 },
  chest: { ty: 0, rotation: 2, scaleY: 0.98 },
  head: { ty: -2, rotation: 14 },
  token_offhand: { tx: 14, ty: 8, rotation: 16 },
  token_weapon: { tx: -32, ty: 28, rotation: -58 },
} as const;

export const ARTALON_SLAM_IMPACT_MS = 100;
export const ARTALON_FLURRY_THRUST_MS = [100, 300, 500, 700] as const;
export const SPEAR_SHIELD_THRUST_IMPACT_MS = 210;

export const ARTALON_SKILL_ANIMATIONS: AnimationClip[] = [
  makeClip(
    "artalon_ready",
    "Удар арталонца · стойка",
    250,
    false,
    [0, 0.44, 0.78, 1],
    {
      root: [{}, { tx: 2, ty: 1, rotation: 1.5 }, { tx: 5, ty: 3, rotation: 3.5 }, readyEnd.root],
      chest: [{}, { ty: 2, rotation: 1.5, scaleY: 0.98 }, { ty: 4, rotation: 3.5, scaleY: 0.96 }, readyEnd.chest],
      head: [{}, { ty: 1, rotation: -2 }, { ty: 1, rotation: -4.5 }, readyEnd.head],
      token_offhand: [{}, { tx: 56, ty: -8, rotation: -4 }, { tx: 110, ty: -5, rotation: -7 }, readyEnd.token_offhand],
      token_weapon: [{}, { tx: -2, ty: -18, rotation: 42 }, { tx: -5, ty: -15, rotation: 74 }, readyEnd.token_weapon],
    },
    ["Исходная", "Выход щита", "Упор", "Стойка"],
  ),

  makeClip(
    "artalon_raise",
    "Удар арталонца · подъём щита",
    350,
    false,
    [0, 0.34, 0.72, 1],
    {
      root: [readyEnd.root, { tx: 2, ty: 3, rotation: 0 }, { tx: -4, ty: -3, rotation: -4 }, raiseEnd.root],
      chest: [readyEnd.chest, { ty: 3, rotation: -1, scaleY: 0.96 }, { ty: -2, rotation: -5, scaleY: 1.01 }, raiseEnd.chest],
      head: [readyEnd.head, { ty: 1, rotation: 0 }, { ty: -1, rotation: 4 }, raiseEnd.head],
      token_offhand: [readyEnd.token_offhand, { tx: 120, ty: -48, rotation: -10 }, { tx: 118, ty: -124, rotation: -17 }, raiseEnd.token_offhand],
      token_weapon: [readyEnd.token_weapon, { tx: -16, ty: 4, rotation: 82 }, { tx: -24, ty: 18, rotation: 85 }, raiseEnd.token_weapon],
    },
    ["Стойка", "Рывок вверх", "Над головой", "Удержание"],
  ),

  makeClip(
    "artalon_hold",
    "Удар арталонца · удержание",
    1000,
    true,
    [0, 0.16, 0.33, 0.5, 0.67, 0.84, 1],
    {
      root: [
        raiseEnd.root,
        { tx: -6, ty: -1, rotation: -5.5 },
        { tx: -7, ty: 1, rotation: -6 },
        { tx: -7, ty: 2, rotation: -6.5, scaleY: 0.98 },
        { tx: -7, ty: 1, rotation: -6 },
        { tx: -6, ty: 0, rotation: -5.5 },
        raiseEnd.root,
      ],
      chest: [
        raiseEnd.chest,
        { ty: -1, rotation: -6, scaleY: 1.0 },
        { ty: 1, rotation: -6.5, scaleY: 0.98 },
        { ty: 2, rotation: -7, scaleY: 0.96 },
        { ty: 1, rotation: -6.5, scaleY: 0.98 },
        { ty: -1, rotation: -6, scaleY: 1.0 },
        raiseEnd.chest,
      ],
      head: [
        raiseEnd.head,
        { ty: -1, rotation: 5.5 },
        { ty: 0, rotation: 6 },
        { ty: 1, rotation: 6.5 },
        { ty: 0, rotation: 6 },
        { ty: -1, rotation: 5.5 },
        raiseEnd.head,
      ],
      token_offhand: [
        raiseEnd.token_offhand,
        { tx: 119, ty: -136, rotation: -16 },
        { tx: 113, ty: -140, rotation: -20 },
        { tx: 118, ty: -135, rotation: -16.5 },
        { tx: 114, ty: -139, rotation: -19.5 },
        { tx: 118, ty: -137, rotation: -17 },
        raiseEnd.token_offhand,
      ],
      token_weapon: [
        raiseEnd.token_weapon,
        { tx: -27, ty: 23, rotation: 87 },
        { tx: -25, ty: 24, rotation: 85 },
        { tx: -27, ty: 25, rotation: 87 },
        { tx: -25, ty: 24, rotation: 85 },
        { tx: -27, ty: 23, rotation: 86.5 },
        raiseEnd.token_weapon,
      ],
    },
    ["Начало", "Дрожь 1", "Напряжение", "Пик сжатия", "Дрожь 2", "Возврат", "Стык"],
  ),

  makeClip(
    "artalon_slam",
    "Удар арталонца · удар щитом",
    300,
    false,
    [0, 0.16, 1 / 3, 0.55, 0.78, 1],
    {
      root: [
        raiseEnd.root,
        { tx: 2, ty: 0, rotation: 1 },
        { tx: 12, ty: 4, rotation: 6 },
        { tx: 14, ty: 9, rotation: 8, scaleX: 1.04, scaleY: 0.94 },
        { tx: 11, ty: 2, rotation: 4, scaleX: 1.01, scaleY: 0.99 },
        slamEnd.root,
      ],
      chest: [
        raiseEnd.chest,
        { ty: 1, rotation: 1, scaleY: 0.99 },
        { ty: 4, rotation: 5, scaleY: 0.93 },
        { ty: 6, rotation: 6, scaleY: 0.9 },
        { ty: 2, rotation: 3, scaleY: 0.96 },
        slamEnd.chest,
      ],
      head: [
        raiseEnd.head,
        { ty: 0, rotation: -1 },
        { ty: 2, rotation: -5 },
        { ty: 3, rotation: -6 },
        { ty: 1, rotation: -4 },
        slamEnd.head,
      ],
      token_offhand: [
        raiseEnd.token_offhand,
        { tx: 124, ty: -68, rotation: -8 },
        { tx: 126, ty: -9, rotation: -11 },
        { tx: 125, ty: -14, rotation: -14 },
        { tx: 123, ty: -7, rotation: -7 },
        slamEnd.token_offhand,
      ],
      token_weapon: [
        raiseEnd.token_weapon,
        { tx: -12, ty: 14, rotation: 94 },
        { tx: 2, ty: 8, rotation: 102 },
        { tx: 5, ty: -4, rotation: 114 },
        { tx: 4, ty: -6, rotation: 110 },
        slamEnd.token_weapon,
      ],
    },
    ["Удержание", "Рывок вниз", "Удар в землю (0.1 с)", "Проседание", "Пружина", "Готов к уколам"],
  ),

  // 4 rapid downward-forward spear thrusts from behind the planted tower shield (0.2 s each).
  makeClip(
    "artalon_flurry",
    "Удар арталонца · серия уколов",
    800,
    false,
    [0, 0.05, 0.125, 0.25, 0.3125, 0.375, 0.5, 0.5625, 0.625, 0.75, 0.8125, 0.875, 1],
    {
      root: [
        slamEnd.root,
        { tx: 8, ty: 3, rotation: 4 },
        { tx: 14, ty: 4, rotation: 7 },
        { tx: 9, ty: 3, rotation: 4.5 },
        { tx: 8, ty: 3, rotation: 4 },
        { tx: 15, ty: 5, rotation: 8 },
        { tx: 9, ty: 3, rotation: 4.5 },
        { tx: 8, ty: 3, rotation: 4 },
        { tx: 15, ty: 4, rotation: 7.5 },
        { tx: 9, ty: 3, rotation: 4.5 },
        { tx: 8, ty: 3, rotation: 4 },
        { tx: 16, ty: 6, rotation: 8.5 },
        slamEnd.root,
      ],
      chest: [
        slamEnd.chest,
        { ty: 3, rotation: 3, scaleY: 0.96 },
        { ty: 4, rotation: 6, scaleY: 0.95 },
        { ty: 3, rotation: 3.5, scaleY: 0.96 },
        { ty: 3, rotation: 3, scaleY: 0.96 },
        { ty: 5, rotation: 7, scaleY: 0.94 },
        { ty: 3, rotation: 3.5, scaleY: 0.96 },
        { ty: 3, rotation: 3, scaleY: 0.96 },
        { ty: 4, rotation: 6.5, scaleY: 0.95 },
        { ty: 3, rotation: 3.5, scaleY: 0.96 },
        { ty: 3, rotation: 3, scaleY: 0.96 },
        { ty: 5, rotation: 7.5, scaleY: 0.94 },
        slamEnd.chest,
      ],
      head: [
        slamEnd.head,
        { ty: 1, rotation: -3 },
        { ty: 2, rotation: -6 },
        { ty: 1, rotation: -4 },
        { ty: 1, rotation: -3 },
        { ty: 2, rotation: -7 },
        { ty: 1, rotation: -4 },
        { ty: 1, rotation: -3 },
        { ty: 2, rotation: -6.5 },
        { ty: 1, rotation: -4 },
        { ty: 1, rotation: -3 },
        { ty: 3, rotation: -7.5 },
        slamEnd.head,
      ],
      token_offhand: [
        slamEnd.token_offhand,
        { tx: 124, ty: -8, rotation: -7 },
        { tx: 118, ty: -10, rotation: -13 },
        { tx: 123, ty: -8, rotation: -8 },
        { tx: 124, ty: -8, rotation: -7 },
        { tx: 117, ty: -11, rotation: -15 },
        { tx: 123, ty: -8, rotation: -8 },
        { tx: 124, ty: -8, rotation: -7 },
        { tx: 117, ty: -10, rotation: -14 },
        { tx: 123, ty: -8, rotation: -8 },
        { tx: 124, ty: -8, rotation: -7 },
        { tx: 116, ty: -12, rotation: -16 },
        slamEnd.token_offhand,
      ],
      token_weapon: [
        slamEnd.token_weapon,
        { tx: -16, ty: -14, rotation: 106 },
        { tx: 68, ty: 10, rotation: 106 },
        { tx: -12, ty: -12, rotation: 114 },
        { tx: -18, ty: -12, rotation: 118 },
        { tx: 62, ty: 24, rotation: 118 },
        { tx: -12, ty: -14, rotation: 104 },
        { tx: -16, ty: -16, rotation: 102 },
        { tx: 74, ty: 6, rotation: 102 },
        { tx: -12, ty: -10, rotation: 118 },
        { tx: -18, ty: -10, rotation: 122 },
        { tx: 64, ty: 28, rotation: 122 },
        slamEnd.token_weapon,
      ],
    },
    ["Старт", "Замах 1", "Укол 1 (0.1с)", "Возврат 1", "Замах 2", "Укол 2 (0.3с)", "Возврат 2", "Замах 3", "Укол 3 (0.5с)", "Возврат 3", "Замах 4", "Укол 4 (0.7с)", "Конец"],
  ),

  // Standard one-handed spear thrust with shield forward.
  makeClip(
    "spear_shield_thrust",
    "Копьё со щитом · укол",
    500,
    false,
    [0, 0.22, 0.42, 0.64, 1],
    {
      root: [{}, { tx: -3, ty: 1, rotation: -2 }, { tx: 10, ty: 2, rotation: 5 }, { tx: 6, ty: 1, rotation: 3 }, {}],
      chest: [{}, { ty: 1, rotation: -2, scaleY: 0.98 }, { ty: 2, rotation: 5, scaleY: 0.96 }, { ty: 1, rotation: 3, scaleY: 0.98 }, {}],
      head: [{}, { rotation: 2 }, { rotation: -5 }, { rotation: -3 }, {}],
      token_offhand: [{}, { tx: 108, ty: -4, rotation: 4 }, { tx: 112, ty: -6, rotation: -10 }, { tx: 96, ty: -4, rotation: -6 }, {}],
      token_weapon: [{}, { tx: -28, ty: -6, rotation: 84 }, { tx: 76, ty: -8, rotation: 90 }, { tx: 46, ty: -6, rotation: 92 }, {}],
    },
    ["Исходная", "Замах", "Укол (0.21 с)", "Доводка", "Возврат"],
  ),

  // Universal enemy knockdown -> lying -> get_up (works for any weapon or empty hands).
  makeClip(
    "knockdown",
    "Сбит с ног",
    400,
    false,
    [0, 0.225, 0.525, 0.775, 1],
    {
      root: [
        {},
        { tx: -18, ty: -38, rotation: -28 },
        { tx: -42, ty: -46, rotation: -62 },
        { tx: -58, ty: -10, rotation: -88, scaleX: 1.04, scaleY: 0.94 },
        lyingPose.root,
      ],
      chest: [{}, { rotation: -4 }, { rotation: -2 }, { rotation: 4, scaleY: 0.95 }, lyingPose.chest],
      head: [{}, { rotation: 10 }, { rotation: 14 }, { rotation: 6 }, lyingPose.head],
      token_offhand: [{}, { tx: 6, ty: -10, rotation: -14 }, { tx: 10, ty: -4, rotation: 4 }, { tx: 16, ty: 10, rotation: 18 }, lyingPose.token_offhand],
      token_weapon: [{}, { tx: -12, ty: -22, rotation: -22 }, { tx: -26, ty: -12, rotation: -46 }, { tx: -34, ty: 30, rotation: -62 }, lyingPose.token_weapon],
    },
    ["Удар", "Подброс", "Полёт", "Падение", "Лежит"],
  ),

  makeClip(
    "lying",
    "Лежит оглушённый",
    1200,
    true,
    [0, 0.29, 0.54, 0.77, 1],
    {
      root: [
        lyingPose.root,
        { tx: -60, ty: -14, rotation: -84 },
        { tx: -60, ty: -14, rotation: -85 },
        { tx: -60, ty: -14, rotation: -87 },
        lyingPose.root,
      ],
      chest: [
        lyingPose.chest,
        { ty: 0, rotation: 6, scaleY: 1.02 },
        { ty: 0, rotation: 4, scaleY: 1.0 },
        { ty: 0, rotation: 1, scaleY: 0.97 },
        lyingPose.chest,
      ],
      head: [
        lyingPose.head,
        { ty: -5, rotation: 26 },
        { ty: -4, rotation: 22 },
        { ty: -1, rotation: 11 },
        lyingPose.head,
      ],
      token_offhand: [
        lyingPose.token_offhand,
        { tx: 15, ty: 7, rotation: 14 },
        { tx: 14, ty: 8, rotation: 15 },
        { tx: 14, ty: 9, rotation: 17 },
        lyingPose.token_offhand,
      ],
      token_weapon: [
        lyingPose.token_weapon,
        { tx: -30, ty: 26, rotation: -54 },
        { tx: -31, ty: 27, rotation: -56 },
        { tx: -33, ty: 29, rotation: -59 },
        lyingPose.token_weapon,
      ],
    },
    ["Начало", "Приподнимает голову", "Оглушён", "Выдох", "Стык"],
  ),

  makeClip(
    "get_up",
    "Встаёт",
    600,
    false,
    [0, 0.25, 0.53, 0.78, 1],
    {
      root: [
        lyingPose.root,
        { tx: -46, ty: -18, rotation: -56 },
        { tx: -22, ty: -12, rotation: -24, scaleY: 0.92 },
        { tx: -6, ty: 4, rotation: -4, scaleY: 0.96 },
        {},
      ],
      chest: [
        lyingPose.chest,
        { ty: 2, rotation: 12, scaleY: 0.95 },
        { ty: 4, rotation: 10, scaleY: 0.94 },
        { ty: 2, rotation: 3, scaleY: 0.98 },
        {},
      ],
      head: [
        lyingPose.head,
        { ty: -3, rotation: 28 },
        { ty: -1, rotation: 12 },
        { ty: 0, rotation: 2 },
        {},
      ],
      token_offhand: [
        lyingPose.token_offhand,
        { tx: 18, ty: 6, rotation: 12 },
        { tx: 10, ty: 2, rotation: 6 },
        { tx: 4, ty: 0, rotation: 2 },
        {},
      ],
      token_weapon: [
        lyingPose.token_weapon,
        { tx: -24, ty: 18, rotation: -38 },
        { tx: -10, ty: 12, rotation: -16 },
        { tx: -3, ty: 4, rotation: -4 },
        {},
      ],
    },
    ["Лежит", "Переворот", "Опора рукой", "Подъём", "Стойка"],
  ),
];
