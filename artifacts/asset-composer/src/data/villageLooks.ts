import { tokenEntity } from "./chibiTokenPack";

/** Plain people of a northern village, so that no two neighbours look the same. Heads are baked per look, so a new face or hair needs a new line here. */
interface VillageLook { id: string; name: string; sex: "male" | "female"; skin: number; torso: string; hair: string; eyes: string; nose: string; mouth: string; brows?: string; beard?: string; mark?: [string, string] }
export const VILLAGE_LOOKS: VillageLook[] = [
  { id: "village_man_0", name: "Селянин в зелёном жилете", sex: "male", skin: 0, torso: "clothes_fantasy_0", hair: "hair_plus_3", eyes: "face_1", nose: "noses_extra_1", mouth: "mouth_male_wide", beard: "beards_extra_1" },
  { id: "village_man_1", name: "Селянин в синем камзоле", sex: "male", skin: 1, torso: "clothes_fantasy_1", hair: "hair_extra_1", eyes: "face_2", nose: "noses_extra_3", mouth: "mouth_male_thin", beard: "beards_extra_2" },
  { id: "village_man_2", name: "Селянин в бирюзовой куртке", sex: "male", skin: 2, torso: "clothes_fantasy_5", hair: "hair_plus_7", eyes: "face_extra_0", nose: "noses_extra_4", mouth: "mouth_male_wide", beard: "extras_7" },
  { id: "village_man_3", name: "Подмастерье", sex: "male", skin: 0, torso: "work_clothes_2", hair: "hair_fantasy_1", eyes: "face_plus_6", nose: "noses_extra_5", mouth: "mouth_male_thin", mark: ["token_freckles", "face_14"] },
  { id: "village_man_4", name: "Селянин в плаще охотника", sex: "male", skin: 1, torso: "work_clothes_6", hair: "hair_extra_7", eyes: "face_plus_2", nose: "noses_extra_6", mouth: "mouth_scar", beard: "beards_extra_5" },
  { id: "village_man_5", name: "Старый рыбак", sex: "male", skin: 0, torso: "work_clothes_7", hair: "hair_plus_4", eyes: "face_extra_7", nose: "face_8", mouth: "mouth_male_thin", brows: "face_plus_15", beard: "extras_2" },
  { id: "village_man_6", name: "Земледелец", sex: "male", skin: 2, torso: "work_clothes_8", hair: "hair_plus_0", eyes: "face_extra_2", nose: "noses_extra_2", mouth: "mouth_peasant", beard: "beards_extra_6" },
  { id: "village_man_7", name: "Селянин в кожаном фартуке", sex: "male", skin: 1, torso: "work_clothes_10", hair: "hair_6", eyes: "face_3", nose: "noses_extra_1", mouth: "mouth_male_wide", brows: "face_15", beard: "beards_extra_0" },
  { id: "village_man_8", name: "Седой каменотёс", sex: "male", skin: 0, torso: "work_clothes_11", hair: "hair_fantasy_4", eyes: "face_4", nose: "noses_extra_6", mouth: "mouth_peasant", brows: "brows_fantasy_4", beard: "beards_extra_7" },
  { id: "village_man_9", name: "Рыжий селянин", sex: "male", skin: 0, torso: "work_clothes_3", hair: "hair_extra_2", eyes: "face_6", nose: "noses_extra_0", mouth: "mouth_male_wide", beard: "extras_3", mark: ["token_freckles", "face_extra_29"] },
  { id: "village_woman_0", name: "Селянка в терракотовой тунике", sex: "female", skin: 0, torso: "clothes_fantasy_6", hair: "hair_5", eyes: "face_plus_5", nose: "noses_extra_0", mouth: "mouth_female_bow", mark: ["token_freckles", "face_14"] },
  { id: "village_woman_1", name: "Селянка в зелёном платье", sex: "female", skin: 1, torso: "clothes_fantasy_3", hair: "hair_plus_2", eyes: "face_extra_5", nose: "noses_extra_7", mouth: "mouth_full_rose" },
  { id: "village_woman_2", name: "Хозяйка в белом фартуке", sex: "female", skin: 0, torso: "work_clothes_9", hair: "hair_extra_5", eyes: "face_plus_4", nose: "noses_extra_5", mouth: "mouth_full_soft" },
  { id: "village_woman_3", name: "Гончарка", sex: "female", skin: 2, torso: "work_clothes_12", hair: "hair_fantasy_3", eyes: "eyes_fantasy_0", nose: "noses_extra_0", mouth: "mouth_female_thin" },
  { id: "village_woman_4", name: "Ткачиха", sex: "female", skin: 1, torso: "work_clothes_13", hair: "hair_plus_6", eyes: "face_plus_1", nose: "noses_extra_7", mouth: "mouth_female_bow", mark: ["token_mole", "face_extra_30"] },
  { id: "village_woman_5", name: "Травница", sex: "female", skin: 0, torso: "work_clothes_15", hair: "hair_7", eyes: "face_extra_7", nose: "noses_extra_3", mouth: "mouth_female_thin", brows: "face_plus_14" },
  { id: "village_woman_6", name: "Селянка в тунике", sex: "female", skin: 2, torso: "clothes_1", hair: "hair_3", eyes: "face_extra_2", nose: "noses_extra_5", mouth: "mouth_full_rose" },
  { id: "village_woman_7", name: "Селянка в рубахе с жилетом", sex: "female", skin: 0, torso: "clothes_0", hair: "hair_fantasy_2", eyes: "face_1", nose: "noses_extra_0", mouth: "mouth_full_soft", mark: ["token_freckles", "face_extra_28"] },
];

export function villageEntity(id: string) {
  const l = VILLAGE_LOOKS.find(l => l.id === id);
  if (!l) return undefined;
  return tokenEntity(l.name, l.skin, {
    token_torso: l.torso, token_hair: l.hair, token_eyes: l.eyes, token_nose: l.nose, token_mouth: l.mouth,
    ...(l.brows ? { token_brows: l.brows } : {}), ...(l.beard ? { token_beard: l.beard } : {}), ...(l.mark ? { [l.mark[0]]: l.mark[1] } : {}),
  }, "idle", {}, l.sex, "adult");
}
