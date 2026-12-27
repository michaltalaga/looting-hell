import { describe, expect, it } from "vitest";
import { lineUp } from "../../../../src/presentation/afterBattle/lineUp";
import { wholeBand } from "../../../../src/presentation/afterBattle/wholeBand";
import type { BandSeen, PlaceForBand } from "../../../../src/presentation/afterBattle/wholeBand";
import type { Standing } from "../../../../src/presentation/camp/road/ground";
import { FIRST_ROW } from "../../../../src/presentation/gate/gateGround";
import { boxOf, overlap } from "../../../../src/presentation/gate/picture";
import type { Box, Upright } from "../../../../src/presentation/gate/picture";

const LYING = { tall: 0.75, wide: 1.95 };
const STANDING = { tall: 1.85, wide: 1.15 };
const HALF_UP = Math.tan(0.67 / 2);
const FOOT = 96;
const CARD = 396;
/** As the mission's sheet hangs in the corner, with its print and without. */
const SHEET: Box = { left: 18, right: 334, top: 66, bottom: 440 };
const SHORT_SHEET: Box = { ...SHEET, bottom: 270 };

/** So many who fought, the first of whom fell, before a picture this large. */
function battle(people: number, fell: number, wide: number, high: number, sheet: Box | null = SHEET, right = wide): { readonly band: BandSeen; readonly place: PlaceForBand } {
  const fighters = Array.from({ length: people }, (_, index) => ({ id: `f${index}`, fell: index < fell, leads: index === fell }));
  const { spots, chest, halfWide } = lineUp(fighters, wide / high);
  const those = (areDown: boolean, size: typeof LYING): readonly Upright[] => fighters.filter((fighter) => fighter.fell === areDown).map(({ id }) => ({ at: spots.get(id) as Standing, ...size }));
  return {
    band: { lying: those(true, LYING), standing: those(false, STANDING), chest: { at: { x: chest.x, z: chest.z - 0.45 }, tall: 0.75, wide: 1.6 }, halfWide },
    place: { picture: { wide, high, halfUp: HALF_UP }, right, bottom: high - FOOT, sheet },
  };
}

/** Where everybody and the chest are seen. */
function seen({ band, place }: ReturnType<typeof battle>) {
  const framing = wholeBand(band, place);
  const boxes = (things: readonly Upright[]) => things.map((thing) => boxOf(thing, { x: 0, z: FIRST_ROW }, framing, place.picture));
  return { framing, people: boxes([...band.lying, ...band.standing]), chest: boxes(band.chest ? [band.chest] : []) };
}

const middle = (boxes: readonly Box[]) => (Math.min(...boxes.map(({ left }) => left)) + Math.max(...boxes.map(({ right }) => right))) / 2;

describe("how all of a band is seen after its battle", () => {
  it.each([
    [2, 1, 1600, 900, SHEET],
    [6, 3, 1600, 900, SHEET],
    [6, 1, 1366, 633, { ...SHEET, bottom: 410 }],
    [9, 4, 1920, 1080, SHEET],
    [12, 5, 1366, 768, SHORT_SHEET],
    [20, 6, 1366, 633, SHORT_SHEET],
    [20, 0, 1600, 900, SHORT_SHEET],
  ])("%i of them, %i fallen, in a window of %i by %i: nobody is out of it or behind the sheet, and the chest is over the buttons", (people, fell, wide, high, sheet) => {
    const scene = battle(people, fell, wide, high, sheet);
    const all = seen(scene);
    for (const box of all.people) {
      expect(overlap(box, sheet)).toBe(false);
      expect(box.left).toBeGreaterThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(wide);
      expect(box.bottom).toBeLessThanOrEqual(high - FOOT + 1);
    }
    for (const box of all.chest) expect(box.bottom).toBeLessThanOrEqual(high - FOOT + 1);
  });

  it.each([[4, 2, 1366, 768, SHEET], [9, 4, 1920, 1080, SHEET], [12, 5, 1600, 900, SHORT_SHEET]])("%i of them, %i fallen, in a window of %i by %i, come out from behind an open card, and go behind nothing else for it", (people, fell, wide, high, sheet) => {
    const card = wide - CARD;
    for (const box of seen(battle(people, fell, wide, high, sheet, card)).people) {
      expect(overlap(box, sheet)).toBe(false);
      expect(box.left).toBeGreaterThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(card);
    }
  });

  it("is in balance: the band, which weighs the most, comes a little to the side of what is light, never as far as the middle of what that leaves", () => {
    const [with_, without] = [SHEET, null].map((sheet) => middle(seen(battle(6, 2, 1600, 900, sheet)).people)) as [number, number];
    expect(without).toBeCloseTo(800, -2);
    expect(with_).toBeGreaterThan(without + 10);
    expect(with_).toBeLessThan((SHEET.right + 1600) / 2 - 50);
  });

  it("is seen from no further than shows all of it", () => {
    expect(seen(battle(3, 1, 1600, 900)).framing.away).toBeCloseTo(7.6);
    expect(seen(battle(20, 6, 1600, 900, null)).framing.away).toBeGreaterThan(7.6);
  });
});
