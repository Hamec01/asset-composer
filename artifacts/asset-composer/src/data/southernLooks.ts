import { tokenEntity } from "./chibiTokenPack";

/** People of Tel'faren and the warriors of Artalon, ready for the game. Heads are baked per look, so a new face or hair needs a new line here. */
type Face = { hair: number; eyes: number; nose: number; lips: number };
interface SouthernLook { id: string; name: string; sex: "male" | "female"; skin: number; torso: string; hat?: number; beard?: string; face: Face }
export const SOUTHERN_LOOKS: SouthernLook[] = [
  { id: "telfaren_nomad", name: "Кочевник Тел'фарена", sex: "male", skin: 2, torso: "telfaren_clothes_0", hat: 0, face: { hair: 6, eyes: 1, nose: 0, lips: 0 } },
  { id: "telfaren_caravaner", name: "Караванщик Оазиса", sex: "male", skin: 0, torso: "telfaren_clothes_1", hat: 1, face: { hair: 2, eyes: 7, nose: 2, lips: 1 } },
  { id: "telfaren_merchant", name: "Купец Харроуделла", sex: "male", skin: 0, torso: "telfaren_clothes_2", beard: "beards_extra_0", face: { hair: 6, eyes: 0, nose: 4, lips: 2 } },
  { id: "telfaren_tracker", name: "Следопыт Ликериана", sex: "male", skin: 0, torso: "telfaren_clothes_3", face: { hair: 5, eyes: 6, nose: 5, lips: 4 } },
  { id: "telfaren_craftsman", name: "Ремесленник Гильденфорта", sex: "male", skin: 2, torso: "telfaren_clothes_5", face: { hair: 2, eyes: 7, nose: 1, lips: 7 } },
  { id: "telfaren_woman", name: "Жительница Тел'фарена", sex: "female", skin: 2, torso: "telfaren_clothes_2", face: { hair: 0, eyes: 0, nose: 5, lips: 1 } },
  { id: "telfaren_oasis_woman", name: "Дева Оазиса", sex: "female", skin: 0, torso: "telfaren_clothes_0", face: { hair: 3, eyes: 4, nose: 3, lips: 3 } },
  { id: "telfaren_mage", name: "Чародейка Четырёх Ветров", sex: "female", skin: 0, torso: "telfaren_clothes_4", hat: 7, face: { hair: 1, eyes: 5, nose: 7, lips: 5 } },
  { id: "telfaren_sailor", name: "Мореходка Арин'Тала", sex: "female", skin: 0, torso: "telfaren_clothes_6", hat: 6, face: { hair: 7, eyes: 2, nose: 3, lips: 6 } },
  { id: "artalon_noble", name: "Дама Арталона", sex: "female", skin: 0, torso: "telfaren_clothes_7", face: { hair: 4, eyes: 3, nose: 6, lips: 0 } },
  { id: "artalon_warrior", name: "Воин Арталона", sex: "male", skin: 0, torso: "artalon_armor_0", hat: 2, face: { hair: 2, eyes: 3, nose: 4, lips: 2 } },
  { id: "artalon_wind_guard", name: "Страж Южных Ветров", sex: "male", skin: 2, torso: "artalon_armor_1", hat: 3, face: { hair: 6, eyes: 1, nose: 0, lips: 4 } },
];

export function southernEntity(id: string) {
  const look = SOUTHERN_LOOKS.find(l => l.id === id);
  if (!look) return undefined;
  const { hair, eyes, nose, lips } = look.face;
  return tokenEntity(look.name, look.skin, {
    token_torso: look.torso, token_hair: `telfaren_hair_${hair}`, token_eyes: `telfaren_eyes_${eyes}`, token_nose: `telfaren_noses_${nose}`, token_mouth: `telfaren_lips_${lips}`,
    ...(look.hat === undefined ? {} : { token_headgear: `telfaren_headgear_${look.hat}` }), ...(look.beard ? { token_beard: look.beard } : {}),
  }, "idle", {}, look.sex, "adult");
}
