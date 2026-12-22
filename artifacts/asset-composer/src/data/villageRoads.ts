/** All tiles use a common world-aligned material period and 112px wide ports. */
export const VILLAGE_ROADS = [
  ['ns','Прямая · север–юг','M128 -48V304'],
  ['ew','Прямая · запад–восток','M-48 128H304'],
  ['ne','Поворот · север–восток','M128 -48V80Q128 128 176 128H304'],
  ['es','Поворот · восток–юг','M304 128H176Q128 128 128 176V304'],
  ['sw','Поворот · юг–запад','M128 304V176Q128 128 80 128H-48'],
  ['wn','Поворот · запад–север','M-48 128H80Q128 128 128 80V-48'],
  ['nes','Развилка · север–восток–юг','M128 -48V304M128 128H304'],
  ['esw','Развилка · восток–юг–запад','M-48 128H304M128 128V304'],
  ['swn','Развилка · юг–запад–север','M128 -48V304M128 128H-48'],
  ['wne','Развилка · запад–север–восток','M-48 128H304M128 128V-48'],
  ['cross','Перекрёсток','M128 -48V304M-48 128H304'],
  ['end_n','Окончание · север','M128 -48V128'],
  ['end_e','Окончание · восток','M304 128H128'],
  ['end_s','Окончание · юг','M128 304V128'],
  ['end_w','Окончание · запад','M-48 128H128'],
  ['plaza','Круглая площадка','M128 -48V304M-48 128H304'],
] as const;

export function villageRoadSvg(key: string, texture: string, isometric = false): string {
  const road = VILLAGE_ROADS.find(r => r[0] === key);
  if (!road) throw new Error(`Неизвестный дорожный модуль: ${key}`);
  // Mirrored repetition gives identical samples at opposite tile borders even
  // when the original painted texture itself has imperfect outer seams.
  const tile = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256" overflow="hidden"><defs><image id="stone-source" href="${texture}" width="128" height="128" preserveAspectRatio="none"/><pattern id="stone" width="256" height="256" patternUnits="userSpaceOnUse"><use href="#stone-source"/><use href="#stone-source" transform="translate(256 0) scale(-1 1)"/><use href="#stone-source" transform="translate(0 256) scale(1 -1)"/><use href="#stone-source" transform="translate(256 256) scale(-1 -1)"/></pattern></defs><path d="${road[2]}" fill="none" stroke="#604730" stroke-opacity=".6" stroke-width="120" stroke-linecap="round" stroke-linejoin="round"/><path d="${road[2]}" fill="none" stroke="url(#stone)" stroke-width="112" stroke-linecap="round" stroke-linejoin="round"/>${key === 'plaza' ? '<circle cx="128" cy="128" r="92" fill="#604730" fill-opacity=".6"/><circle cx="128" cy="128" r="88" fill="url(#stone)"/>' : ''}</svg>`;
  return isometric
    ? `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="128" viewBox="0 0 256 128"><g transform="matrix(.5 .25 -.5 .25 128 0)">${tile}</g></svg>`
    : tile;
}
