import { describe, expect, it } from "vitest";
import type { MapPicture } from "../../../src/presentation/dom/map/mapPicture";
import type { Spot } from "../../../src/presentation/space/spot";
import { NINE_LEVELS } from "../../../src/themes/lootingHell/hellMap/nineLevels";
import { RIMS } from "../../../src/themes/lootingHell/hellMap/rims";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";

const MAP: MapPicture = NINE_LEVELS;
const HELL = LOOTING_HELL.hell ?? [];
const LEVELS = Object.values(MAP.levels);
const FOLDS = LEVELS.flatMap(({ fold, foot }) => (fold ? [{ ...fold, foot }] : []));
const EDGES = Object.values(RIMS) as readonly (readonly Spot[])[];
const isRising = (numbers: readonly number[]) => numbers.every((number, index) => index === 0 || number > (numbers[index - 1] as number));

describe("the painted map of hell", () => {
  it("has a place for every level, in the order they lie in, and for every district there is, and for nothing else", () => {
    expect(Object.keys(MAP.levels)).toEqual(HELL.map(({ id }) => id));
    expect(Object.keys(MAP.districts).toSorted()).toEqual(HELL.flatMap(({ districts }) => districts.map(({ id }) => id)).toSorted());
  });

  it("is folded up below every level but the last, with which it lies open to its end", () => {
    expect(FOLDS).toHaveLength(HELL.length - 1);
    expect(LEVELS.at(-1)).toMatchObject({ foot: MAP.high });
    expect(LEVELS.at(-1)?.fold).toBeUndefined();
  });

  it("gets longer with every fold undone by just what lay folded over the sheet, as a real one does", () => {
    for (const [at, { top, foot }] of FOLDS.entries()) expect(FOLDS[at + 1]?.foot ?? MAP.high, `fold ${at}`).toBe(2 * foot - top);
  });

  it("hides nothing of a level under what is folded over it", () => {
    expect(Object.keys(RIMS)).toEqual(HELL.slice(0, -1).map(({ id }) => id));
    for (const [depth, { top }] of FOLDS.entries()) {
      const lowest = Math.max(...(EDGES[depth] ?? []).map(({ y }) => y));
      expect(top, HELL[depth]?.id).toBeGreaterThan(lowest + 30);
    }
  });

  it("has every seal on the flap it holds, whole and clear of the folds undone before, as wax doesn't bend", () => {
    const { size, over } = MAP.wax;
    for (const [at, { top, foot }] of FOLDS.entries()) {
      expect(over).toBeGreaterThan(0);
      expect(top - over + size, `seal ${at}`).toBeLessThanOrEqual(foot);
      if (at > 0) expect(top - over, `seal ${at}`).toBeGreaterThan(FOLDS[at - 1]?.foot ?? 0);
    }
  });

  it("has a seal of its own for every way, by its picture and by its sign, and one that tells none of them", () => {
    const seals = FOLDS.map(({ seal }) => seal);
    expect(new Set([...seals.map(({ url }) => url), MAP.wax.sootyUrl]).size).toBe(FOLDS.length + 1);
    expect(new Set(seals.map(({ sign }) => sign.join("\n"))).size).toBe(FOLDS.length);
    for (const { sign } of seals) {
      expect(new Set(sign.map((row) => row.length)).size, "rows of one length").toBe(1);
      expect(sign.join("")).toMatch(/^[#o.]+$/);
    }
  });

  it("is drawn on from no lower than any spot of the edge of the level above", () => {
    expect(isRising(LEVELS.map(({ begins }) => begins))).toBe(true);
    for (const [depth, edge] of EDGES.entries()) expect(LEVELS[depth + 1]?.begins).toBeLessThanOrEqual(Math.min(...edge.map(({ y }) => y)));
  });

  it("has the marks of its districts where the level is that they are in, and all names and marks clear of what is folded", () => {
    for (const [depth, { districts }] of HELL.entries()) {
      const { begins, foot, fold, name } = LEVELS[depth]!;
      for (const { id } of districts) expect(MAP.districts[id]!.mark.y, id).toBeGreaterThan(begins);
      for (const { y } of [name, ...districts.map(({ id }) => MAP.districts[id]!.mark)]) expect(y).toBeLessThan((fold?.top ?? foot) - MAP.wax.over);
    }
  });

  it("has all of them within its picture, and no two marks so near that one is taken for the other", () => {
    const isWithin = ({ x, y }: Spot) => x >= 0 && x <= MAP.wide && y >= 0 && y <= MAP.high;
    for (const [id, { name }] of Object.entries(MAP.levels)) expect(isWithin(name) && name.x + name.wide <= MAP.wide, id).toBe(true);
    const districts = Object.entries(MAP.districts);
    for (const [id, { outline, mark }] of districts) {
      expect(outline.length).toBeGreaterThan(2);
      expect([...outline, mark].every(isWithin), id).toBe(true);
      for (const [other, { mark: { x, y } }] of districts) if (other !== id) expect(Math.hypot(x - mark.x, y - mark.y), `${id} and ${other}`).toBeGreaterThan(130);
    }
  });
});
