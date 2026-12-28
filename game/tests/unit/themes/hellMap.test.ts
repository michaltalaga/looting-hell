import { describe, expect, it } from "vitest";
import { FUNNEL } from "../../../src/themes/lootingHell/hellMap/funnel";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";

const ids = (things: readonly { readonly id: string }[]) => things.map(({ id }) => id).toSorted();
const HELL = LOOTING_HELL.hell ?? [];

describe("the painted map of hell", () => {
  it("has a place for every level and every district there is, and for nothing else", () => {
    expect(Object.keys(FUNNEL.levels).toSorted()).toEqual(ids(HELL));
    expect(Object.keys(FUNNEL.districts).toSorted()).toEqual(ids(HELL.flatMap(({ districts }) => districts)));
  });

  it("has a place on every level that can be shut for what opens it", () => {
    for (const { id, barrier } of HELL) expect(id in FUNNEL.levels && "key" in FUNNEL.levels[id as keyof typeof FUNNEL.levels], id).toBe(barrier !== undefined);
  });

  it("has all of them within its picture, their names with room beside them", () => {
    for (const [id, { outline, name }] of Object.entries({ ...FUNNEL.levels, ...FUNNEL.districts })) {
      expect(outline.length, id).toBeGreaterThan(2);
      for (const { x, y } of [...outline, name]) {
        expect(x >= 0 && x <= FUNNEL.wide && y >= 0 && y <= FUNNEL.high, `${id} at ${x}, ${y}`).toBe(true);
      }
    }
  });
});
