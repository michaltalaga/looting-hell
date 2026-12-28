import { describe, expect, it } from "vitest";
import type { DistrictPlace, LevelPlace, NamePlace } from "../../../src/presentation/dom/map/mapPicture";
import { FUNNEL } from "../../../src/themes/lootingHell/hellMap/funnel";
import { RIMS } from "../../../src/themes/lootingHell/hellMap/rims";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";

const ids = (things: readonly { readonly id: string }[]) => things.map(({ id }) => id).toSorted();
const HELL = LOOTING_HELL.hell ?? [];

describe("the painted map of hell", () => {
  it("has a place for every level and every district there is, and for nothing else", () => {
    expect(Object.keys(FUNNEL.levels).toSorted()).toEqual(ids(HELL));
    expect(Object.keys(FUNNEL.districts).toSorted()).toEqual(ids(HELL.flatMap(({ districts }) => districts)));
  });

  it("is unrolled further for each level down, to the end of the picture for the last, which alone leaves no roll", () => {
    const levels = HELL.map(({ id }) => FUNNEL.levels[id as keyof typeof FUNNEL.levels] as LevelPlace);
    const feet = levels.map(({ foot }) => foot);
    expect(feet).toEqual([...new Set(feet)].toSorted((a, b) => a - b));
    expect(feet.at(-1)).toBe(FUNNEL.high);
    expect(levels.map(({ roll }) => roll !== undefined)).toEqual(HELL.map((_, depth) => depth < HELL.length - 1));
  });

  it("is unrolled well past the front edge of every level, for the quill to draw clear of the roll", () => {
    expect(Object.keys(RIMS)).toEqual(HELL.slice(0, -1).map(({ id }) => id));
    for (const [id, rim] of Object.entries(RIMS)) {
      for (const { x, y } of rim) expect(FUNNEL.levels[id as keyof typeof RIMS].foot - y, `${id} at ${x}`).toBeGreaterThan(80);
    }
  });

  it("is drawn on from no lower than any spot of the edge of the level above", () => {
    for (const [depth, rim] of Object.values(RIMS).entries()) {
      const below = FUNNEL.levels[HELL[depth + 1]?.id as keyof typeof FUNNEL.levels];
      expect(below.begins).toBeLessThanOrEqual(Math.min(...rim.map(({ y }) => y)));
    }
  });

  it("hides no name of a level or its districts under the roll below it, nor writes one over the levels above", () => {
    for (const { id, districts } of HELL) {
      const { begins, foot, name } = FUNNEL.levels[id as keyof typeof FUNNEL.levels];
      for (const { y } of [name, ...districts.map((district) => FUNNEL.districts[district.id as keyof typeof FUNNEL.districts].name)]) {
        expect(y > begins && y < foot, `${id}: ${y} between ${begins} and ${foot}`).toBe(true);
      }
    }
  });

  it("has all of them within its picture, their names with room beside them", () => {
    for (const { outline } of Object.values(FUNNEL.districts)) expect(outline.length).toBeGreaterThan(2);
    for (const [id, { outline = [], name }] of Object.entries<{ outline?: DistrictPlace["outline"]; name: NamePlace }>({ ...FUNNEL.levels, ...FUNNEL.districts })) {
      for (const { x, y } of [...outline, name]) {
        expect(x >= 0 && x <= FUNNEL.wide && y >= 0 && y <= FUNNEL.high, `${id} at ${x}, ${y}`).toBe(true);
      }
    }
  });
});
