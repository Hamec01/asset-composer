import { describe, expect, it } from "vitest";
import { tokenWeaponAnimationName } from "../src/data/chibiTokenAnimations";
import { DEFAULT_SWORD, SWORD_SHEET, composeSword, designOf, paintPart, putSword, swordBlow, swordItem, swordParts, swordWord, visibleBox, type Pixels } from "../src/lib/smithSword";
import type { Project } from "../src/domain/types";

function box(width: number, height: number, x: number, y: number, w: number, h: number, tone: [number, number, number]): Pixels {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) data.set([...tone, 255], (j * width + i) * 4);
  return { width, height, data };
}
const grey: [number, number, number] = [150, 150, 150], leather: [number, number, number] = [130, 70, 35];
const parts = { blade: box(320, 1200, 130, 500, 60, 640, grey), guard: box(480, 400, 80, 140, 320, 72, grey), hilt: box(240, 560, 100, 40, 40, 176, leather) };

describe("a sword of parts", () => {
  it("has the numbers agreed for the game", () => {
    const low = swordBlow({ ...DEFAULT_SWORD, length: 0, width: 0, guardSize: 0 }), high = swordBlow({ ...DEFAULT_SWORD, length: 4, width: 4, guardSize: 4 });
    expect([low.reach, low.harm, low.block].map(n => +n.toFixed(3))).toEqual([1.7, .88, .42]); expect([high.reach, high.harm, high.block].map(n => +n.toFixed(3))).toEqual([2.1, 1.12, .58]);
    expect(high.seconds).toBeCloseTo(.984 * 1.08 * 1.1 * 1.03, 5);
    expect(swordWord(DEFAULT_SWORD)).toBe("arming-bar-leather_brown"); expect(swordWord({ ...DEFAULT_SWORD, length: 4, width: 0 })).toBe("arming-bar-leather_brown-402");
    expect(swordWord({ ...DEFAULT_SWORD, guardSize: 4, colors: { blade: "#5F84B4", guard: null, hilt: "#8e2f2a" } })).toBe("arming-bar-leather_brown-224-c5f84b4_x_8e2f2a");
  });
  it("stretches the blade and the guard from their joints and leaves the pommel where it was", () => {
    const plain = visibleBox(composeSword(parts, DEFAULT_SWORD)), large = visibleBox(composeSword(parts, { ...DEFAULT_SWORD, length: 4, guardSize: 4 })), small = visibleBox(composeSword(parts, { ...DEFAULT_SWORD, length: 0, guardSize: 0 }));
    expect(large.y).toBeLessThan(plain.y); expect(small.y).toBeGreaterThan(plain.y); expect(large.width).toBeGreaterThan(plain.width); expect(small.width).toBeLessThan(plain.width);
    expect(large.y + large.height).toBe(plain.y + plain.height); expect(large.x).toBeGreaterThanOrEqual(0); expect(large.x + large.width).toBeLessThanOrEqual(SWORD_SHEET.width / 2);
  });
  it("goes to a blade twice as long and wide and to a guard of a third, and the old notches mean what they meant", () => {
    const of = (d: Partial<typeof DEFAULT_SWORD>) => visibleBox(composeSword(parts, { ...DEFAULT_SWORD, ...d })), plain = of({}), long = of({ length: 9, width: 9 }), small = of({ guardSize: -3, guardDepth: -3 });
    expect((SWORD_SHEET.joint / 2 - long.y) / (SWORD_SHEET.joint / 2 - plain.y)).toBeCloseTo(2, 1); expect(small.width / plain.width).toBeCloseTo(.3, 1); expect(small.y).toBe(plain.y);
    expect(swordWord({ ...DEFAULT_SWORD, length: 9, width: 9, guardSize: -3, guardDepth: -2 })).toBe("arming-bar-leather_brown-99cb"); expect(swordWord({ ...DEFAULT_SWORD, guardDepth: 4 })).toBe("arming-bar-leather_brown-2224");
    expect(swordBlow({ ...DEFAULT_SWORD, guardDepth: -3 })).toEqual(swordBlow(DEFAULT_SWORD)); expect(swordBlow({ ...DEFAULT_SWORD, guardSize: -3 }).block).toBeCloseTo(.3, 5);
  });
  it("paints grey metal and coloured winding, keeps gold, dark lines and cover", () => {
    const blade = box(4, 1, 0, 0, 4, 1, grey); blade.data.set([210, 160, 50, 255], 4); blade.data.set([10, 10, 10, 255], 8); blade.data[15] = 90;
    const done = paintPart(blade, "blade", "#b8693f").data;
    expect(done[0]).toBeGreaterThan(done[2] + 40); expect([...done.slice(4, 7)]).toEqual([210, 160, 50]); expect(Math.max(...done.slice(8, 11))).toBeLessThan(30); expect(done[15]).toBe(90);
    const hilt = box(2, 1, 0, 0, 2, 1, leather); hilt.data.set(grey, 4); const blue = paintPart(hilt, "hilt", "#33507f").data;
    expect(blue[2]).toBeGreaterThan(blue[0]); expect([...blue.slice(4, 7)]).toEqual(grey); expect(paintPart(blade, "blade", null)).toBe(blade);
  });
  it("is kept in the project as a weapon of the chibi and opened again with its design", () => {
    const design = { ...DEFAULT_SWORD, guardSize: 3, colors: { ...DEFAULT_SWORD.colors, blade: "#b8693f" } }, item = swordItem("smith_sword_a", "Клык", design, "asset_a", { x: 100, y: 60, width: 80, height: 620 });
    const project = { items: [], assets: {} } as unknown as Project, asset = { id: "asset_a", name: "Клык", mimeType: "image/png" as const, width: 80, height: 620, dataUri: "data:image/png;base64,AAAA" };
    putSword(project, item, asset); putSword(project, { ...item, name: "Клык 2" }, asset);
    expect(project.items.map(i => i.name)).toEqual(["Клык 2"]); expect(designOf(project.items[0])).toEqual(design); expect(designOf({ tags: ["меч"] })).toBeNull();
    expect(item.allowedSlots).toEqual(["token_main"]); expect(item.tags).toContain("user_drawn"); expect(tokenWeaponAnimationName(item.id)).toBe(tokenWeaponAnimationName("weapons_2"));
  });
  it("takes new parts from the pack by themselves", () => {
    expect(swordParts({ assets: [{ id: "blade_newest", file: "blade_newest.png", category: "blade" }, { id: "blade_viking", file: "blade_viking.png", category: "blade" }, { id: "blade_knife", file: "blade_knife.png", category: "blade" }, { id: "anvil", file: "anvil.png", category: "forge" }] })).toEqual([
      { id: "knife", kind: "blade", name: "Нож", file: "blade_knife.png", cm: 22, unique: false }, { id: "viking", kind: "blade", name: "Северный", file: "blade_viking.png", cm: 78, unique: false },
      { id: "newest", kind: "blade", name: "newest", file: "blade_newest.png", cm: 0, unique: false, unknown: true }]);
  });
  it("strikes by the length of the blade as the game does", () => {
    const of = (blade: string) => { const b = swordBlow({ ...DEFAULT_SWORD, blade }); return [+b.reach.toFixed(2), +b.harm.toFixed(2), +b.seconds.toFixed(2), b.twoHanded]; };
    expect(of("arming")).toEqual([1.9, 1, .98, false]); expect(of("knife")).toEqual([1.2, .66, .67, false]); expect(of("great_plain")).toEqual([2.23, 1.71, 1.42, true]);
  });
});
