import { describe, expect, it } from "vitest";
import type { DistrictPlace, LevelPlace, NamePlace } from "../../../src/presentation/dom/map/mapPicture";
import { FUNNEL } from "../../../src/themes/lootingHell/hellMap/funnel";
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

  it("hides no name of a level or its districts under the roll below it, nor shows one of the next", () => {
    HELL.reduce((above, { id, districts }) => {
      const { foot, name } = FUNNEL.levels[id as keyof typeof FUNNEL.levels];
      for (const { y } of [name, ...districts.map((district) => FUNNEL.districts[district.id as keyof typeof FUNNEL.districts].name)]) {
        expect(y > above && y < foot, `${id}: ${y} between ${above} and ${foot}`).toBe(true);
      }
      return foot;
    }, 0);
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
