import { describe, expect, it } from "vitest";
import { lineUp } from "../../../../src/presentation/afterBattle/lineUp";
import type { LinedUp } from "../../../../src/presentation/afterBattle/lineUp";
import { FIRST_ROW } from "../../../../src/presentation/gate/gateGround";

const WIDE = 16 / 9;
const TALL = 390 / 844;
/** Nobody comes nearer to another than this, in metres. */
const ROOM = 1.1;

/** `fallen` who fell and `standing` who didn't, the leader the last of each. */
const band = (fallen: number, standing: number): readonly LinedUp[] => [
  ...Array.from({ length: fallen }, (_, index) => ({ id: `fallen ${index}`, fell: true, leads: false })),
  ...Array.from({ length: standing }, (_, index) => ({ id: `standing ${index}`, fell: false, leads: index === standing - 1 })),
];
const spotsOf = (fallen: number, standing: number, aspect: number) => [...lineUp(band(fallen, standing), aspect).spots].map(([id, spot]) => ({ id, ...spot }));

describe("lining up after a battle", () => {
  it.each([[0, 6], [3, 3], [9, 11], [6, 0]])("finds room for all of %i fallen and %i on their feet, in a wide picture and in a tall one", (fallen, standing) => {
    for (const aspect of [WIDE, TALL]) {
      const spots = spotsOf(fallen, standing, aspect);
      expect(spots).toHaveLength(fallen + standing);
      const gaps = spots.flatMap((one, index) => spots.slice(index + 1).map((other) => Math.hypot(one.x - other.x, one.z - other.z)));
      expect(Math.min(...gaps)).toBeGreaterThan(ROOM);
      const { halfWide } = lineUp(band(fallen, standing), aspect);
      expect(Math.max(...spots.map(({ x }) => Math.abs(x)))).toBeLessThan(halfWide);
    }
  });

  it("lays the fallen before everybody on their feet, from the first row on", () => {
    const spots = spotsOf(7, 5, WIDE);
    const fallen = spots.filter(({ id }) => id.startsWith("fallen")).map(({ z }) => z);
    const standing = spots.filter(({ id }) => id.startsWith("standing")).map(({ z }) => z);
    expect(Math.min(...fallen)).toBe(FIRST_ROW);
    expect(Math.max(...fallen)).toBeLessThan(Math.min(...standing));
  });

  it("gives the leader the middle of the first row on their feet", () => {
    const spots = spotsOf(2, 5, WIDE);
    const leader = spots.find(({ id }) => id === "standing 4");
    expect(leader?.x).toBe(0);
    expect(leader?.z).toBe(Math.min(...spots.filter(({ id }) => id.startsWith("standing")).map(({ z }) => z)));
  });

  it("has the chest stand before everybody, where it hides none of the fallen behind it", () => {
    for (const fallen of [0, 1, 2, 3, 5]) {
      const { spots, chest } = lineUp(band(fallen, 4), WIDE);
      const first = [...spots].filter(([id, { z }]) => id.startsWith("fallen") && z === FIRST_ROW).map(([, { x }]) => Math.abs(x - chest.x));
      expect(chest.z).toBeLessThan(FIRST_ROW - 1);
      expect(Math.min(...first, Infinity), `${fallen} fallen`).toBeGreaterThan(1);
    }
  });

  it("leaves room for the pile and whoever waits there, one on each side of the chest and both before everybody", () => {
    for (const fallen of [0, 1, 2, 3, 5]) {
      const { spots, chest, pile, client } = lineUp(band(fallen, 4), WIDE);
      expect(pile.x).toBeLessThan(chest.x - ROOM);
      expect(client.x).toBeGreaterThan(chest.x + ROOM);
      for (const at of [pile, client]) for (const [id, spot] of spots) expect(Math.hypot(spot.x - at.x, spot.z - at.z), `${id}, ${fallen} fallen`).toBeGreaterThan(ROOM);
    }
  });

  it("makes narrower, deeper rows for a tall picture", () => {
    expect(lineUp(band(5, 5), TALL).halfWide).toBeLessThan(lineUp(band(5, 5), WIDE).halfWide);
    const rows = (aspect: number) => new Set(spotsOf(5, 5, aspect).map(({ z }) => z)).size;
    expect(rows(TALL)).toBeGreaterThan(rows(WIDE));
  });
});
