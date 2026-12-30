import { describe, expect, it } from "vitest";
import { FIRST_ROW } from "../../../../src/presentation/gate/gateGround";
import { boxOf, overlap } from "../../../../src/presentation/gate/picture";
import { musterLine as lineUp } from "../../../../src/presentation/muster/musterLineUp";
import type { Apart, MusterLine, Mustered, Room } from "../../../../src/presentation/muster/musterLineUp";

/** How far the picture's top edge is from its middle, for each metre away. */
const HALF_UP = 0.35;
const windowOf = (wide: number, high: number, sheet: Room["sheet"]): Room => ({ picture: { wide, high, halfUp: HALF_UP }, free: { left: 24, right: wide - 24, top: 84, bottom: high - 130 }, sheet });
/** A large screen and a laptop's window, the mission's sheet in the corner of each, and a phone, where it lies across the top. */
const LARGE = windowOf(1920, 1080, { left: 18, right: 334, top: 12, bottom: 500 });
const LAPTOP = windowOf(1366, 633, { left: 18, right: 334, top: 12, bottom: 280 });
const PHONE: Room = { picture: { wide: 390, high: 800, halfUp: HALF_UP }, free: { left: 30, right: 360, top: 198, bottom: 582 }, sheet: { left: 10, right: 380, top: 66, bottom: 190 } };
const WINDOWS = { LARGE, LAPTOP, PHONE };
/** Looked down on, two who are in line but not equally far off are seen as good as at one place across the picture, in pixels. */
const A_HAIR = 4;
/** Nobody comes nearer to another than this, in metres. */
const ELBOWS = 0.6;
/** So far apart any two stand side by side, unless a test says otherwise, in metres. */
const APART = 1;
/** As much room as the longest name takes in the picture, in pixels. */
const LONGEST_NAME = 120;
const musterLine = (mustered: readonly Mustered[], room: Room, apart: Apart = () => APART) => lineUp(mustered, room, apart);
const FIGHTER = { tall: 1.85, wide: 0.7 } as const;
const HURT = { tall: 1.3, wide: 0.7 } as const;

/** `able` who may go, the leader the last of them, and `hurt` who can't. */
const band = (able: number, hurt = 0): readonly Mustered[] => [
  ...Array.from({ length: hurt }, (_, index) => ({ id: `hurt ${index}`, leads: false, hurt: true })),
  ...Array.from({ length: able }, (_, index) => ({ id: `able ${index}`, leads: index === able - 1, hurt: false })),
];

type Spot = { readonly x: number; readonly z: number };
/** Where the viewer sees somebody there, in pixels. */
const boxAt = (at: Spot, line: MusterLine, { picture }: Room, size: { readonly tall: number; readonly wide: number } = FIGHTER) => boxOf({ at, ...size }, { x: 0, z: FIRST_ROW }, line, picture);
/** How far from the picture's left edge the middle of somebody there is seen, in pixels. */
const seenAt = (at: Spot, line: MusterLine, room: Room) => {
  const { left, right } = boxAt(at, line, room);
  return (left + right) / 2;
};
const gaps = (spots: readonly Spot[]) => spots.flatMap((one, index) => spots.slice(index + 1).map((other) => Math.hypot(one.x - other.x, one.z - other.z)));
const everybody = (line: MusterLine) => [...line.places.values()];

describe("lining up a band to pick from", () => {
  it.each([[1, 0], [6, 0], [5, 1], [9, 3], [17, 3], [18, 2], [0, 4]])("has all of %i who may go and %i who can't in sight, forward and back, and nobody behind the mission's sheet", (able, hurt) => {
    for (const [name, room] of Object.entries(WINDOWS)) {
      const line = musterLine(band(able, hurt), room);
      const places = everybody(line);
      expect(places).toHaveLength(able + hurt);
      const goes = places.flatMap(({ goes: at }) => at ?? []);
      expect(goes).toHaveLength(able);
      const stays = places.map(({ stays: at }) => at);
      expect(Math.min(...gaps(goes), ...gaps(stays), Infinity)).toBeGreaterThan(ELBOWS);
      const boxes = places.flatMap(({ stays: at, goes: to }) => (to ? [at, to].map((spot) => boxAt(spot, line, room)) : [boxAt(at, line, room, HURT)]));
      for (const box of boxes) {
        expect((box.left + box.right) / 2, name).toBeGreaterThan(room.free.left);
        expect((box.left + box.right) / 2, name).toBeLessThan(room.free.right);
        expect(box.top, name).toBeGreaterThanOrEqual(room.free.top);
        expect(overlap(box, room.sheet!), name).toBe(false);
      }
    }
  });

  it.each([[1, 0], [6, 0], [7, 0], [5, 1], [6, 3], [11, 3], [18, 2]])("gives those who may go the middle of the picture, whatever lies over its corner: %i of them, and %i hurt", (able, hurt) => {
    for (const room of [LARGE, LAPTOP]) {
      const line = musterLine(band(able, hurt), room);
      const seen = everybody(line).flatMap(({ goes }) => (goes ? seenAt(goes, line, room) : []));
      expect(Math.abs((Math.min(...seen) + Math.max(...seen) - room.picture.wide) / 2)).toBeLessThan(A_HAIR);
    }
  });

  it.each([[1, 0], [6, 0], [9, 3], [17, 3], [18, 2]])("has a place in sight at the end of the line for somebody who looks on, clear of %i who may go and %i who can't, and leaves nobody out of sight for it", (able, hurt) => {
    expect(lineUp(band(able, hurt), LAPTOP, () => APART).onlooker).toBeNull();
    for (const [name, room] of Object.entries(WINDOWS)) {
      const line = lineUp(band(able, hurt), room, () => APART, true);
      const onlooker = line.onlooker!;
      const places = everybody(line).flatMap(({ stays, goes }) => (goes ? [stays, goes] : [stays]));
      expect(Math.min(...places.map((place) => Math.hypot(place.x - onlooker.x, place.z - onlooker.z))), name).toBeGreaterThan(ELBOWS);
      for (const box of [onlooker, ...places].map((spot) => boxAt(spot, line, room))) {
        expect((box.left + box.right) / 2, name).toBeGreaterThan(room.free.left);
        expect((box.left + box.right) / 2, name).toBeLessThan(room.free.right);
        expect(overlap(box, room.sheet!), name).toBe(false);
      }
    }
  });

  it.each([[1, 0], [7, 0], [9, 1]])("leaves the name of whoever is last in a line of %i, with %i hurt, clear of somebody who looks on", (able, hurt) => {
    const line = lineUp(band(able, hurt), LAPTOP, () => APART, true);
    const { left, right } = boxAt(line.onlooker!, line, LAPTOP);
    for (const { stays } of everybody(line).filter(({ goes }) => goes)) {
      const at = seenAt(stays, line, LAPTOP);
      expect(Math.max(left - at, at - right)).toBeGreaterThan(LONGEST_NAME / 2);
    }
  });

  it("is seen from nearer where there is more room under the sheet", () => {
    const awayUnder = (bottom: number) => musterLine(band(6), windowOf(1366, 633, { left: 18, right: 334, top: 12, bottom })).away;
    expect(awayUnder(230)).toBeLessThan(awayUnder(380));
  });

  it("has whoever goes step straight toward the viewer, so nobody who stays is hidden by them", () => {
    const line = musterLine(band(9, 2), LAPTOP);
    for (const { stays, goes } of line.places.values()) {
      if (!goes) continue;
      expect(Math.abs(seenAt(goes, line, LAPTOP) - seenAt(stays, line, LAPTOP))).toBeLessThan(A_HAIR);
      expect(goes.z).toBeLessThan(stays.z);
    }
  });

  it.each([7, 18, 21])("gives the leader the middle of %i who may go, nearest the viewer", (able) => {
    const line = musterLine(band(able), LAPTOP);
    const leading = `able ${able - 1}`;
    const leader = line.places.get(leading)!.goes!;
    const others = [...line.places].flatMap(([id, { goes }]) => (goes && id !== leading ? [goes] : []));
    const toTheLeft = others.filter((other) => seenAt(other, line, LAPTOP) < seenAt(leader, line, LAPTOP)).length;
    expect(Math.abs(toTheLeft - others.length / 2)).toBeLessThan(1);
    for (const { z } of others) expect(z).toBeGreaterThanOrEqual(leader.z - 0.001);
  });

  it("sits the hurt on benches two by two, further back than anybody goes, by turns at either end", () => {
    const { benches, places } = musterLine(band(4, 3), LAPTOP);
    expect(benches).toHaveLength(2);
    const furthest = Math.max(...[...places.values()].flatMap(({ goes }) => goes ?? []).map(({ z }) => z));
    expect(Math.min(...benches.map(({ z }) => z))).toBeGreaterThan(furthest);
    expect(benches[0]!.x).toBeCloseTo(-benches[1]!.x, 5);
    expect(places.get("hurt 2")?.stays).toMatchObject({ x: benches[1]!.x, z: benches[1]!.z });
    expect(["hurt 0", "hurt 1", "hurt 2"].map((id) => places.get(id)?.named === "lower")).toEqual([false, true, false]);
  });

  it.each([[0, 2, LAPTOP], [0, 6, LAPTOP], [5, 1, PHONE], [12, 2, PHONE]])("has all of the line in the middle, benches too, where nobody may go or the window is narrow: %i who may go, and %i hurt", (able, hurt, room) => {
    const line = musterLine(band(able, hurt), room);
    const seen = [...line.benches, ...everybody(line).map(({ stays }) => stays)].map((at) => boxAt(at, line, room, line.benches.includes(at as never) ? { tall: 0.5, wide: 1.9 } : { tall: 1.85, wide: 1.15 }));
    const [left, right] = [Math.min(...seen.map((box) => box.left)), Math.max(...seen.map((box) => box.right))];
    expect(Math.abs((left + right - room.picture.wide) / 2)).toBeLessThan(0.03 * room.picture.wide);
  });

  it("stands all who go in one line and all who stay in another, as far behind it for any band, wounded, window and sheet, so nobody has to wonder who goes", () => {
    const behind = [1, 6, 9, 14, 20].flatMap((able) => [0, 3].flatMap((hurt) => [LARGE, LAPTOP, PHONE, windowOf(2284, 1230, { left: 28, right: 328, top: 12, bottom: 740 })].map((room) => {
      const places = everybody(musterLine(band(able, hurt), room)).flatMap(({ stays, goes }) => (goes ? [{ stays, goes }] : []));
      const [front, back] = [places.map(({ goes }) => goes.z), places.map(({ stays }) => stays.z)];
      expect(Math.max(...front) - Math.min(...front)).toBeCloseTo(0, 5);
      expect(Math.max(...back) - Math.min(...back)).toBeCloseTo(0, 5);
      return back[0]! - front[0]!;
    })));
    expect(Math.min(...behind)).toBeGreaterThan(3 * APART);
    expect(Math.max(...behind)).toBeCloseTo(Math.min(...behind), 5);
  });

  it("stands two as far apart as these very two need, whoever is at the left", () => {
    // Whatever they hold is on one side of them.
    const wide: Readonly<Record<string, number>> = { "able 0": 0.9, "able 1": 0.4, "able 2": 0.7 };
    const line = musterLine(band(3), LAPTOP, (left, right) => 0.5 + wide[left]! + 0.1 * wide[right]!);
    const inOrder = [...line.places].map(([id, { goes }]) => ({ id, x: goes!.x })).toSorted((one, other) => one.x - other.x);
    for (const [index, { id, x }] of inOrder.slice(1).entries()) expect(x - inOrder[index]!.x).toBeCloseTo(0.5 + wide[inOrder[index]!.id]! + 0.1 * wide[id]!, 5);
  });

  it("writes every other name lower where many stand closer than names are long", () => {
    const lowerOf = (able: number) => {
      const { places, crowded } = musterLine(band(able), LAPTOP);
      return { crowded, lower: [...places.values()].toSorted((one, other) => one.stays.x - other.stays.x).map(({ named }) => named === "lower") };
    };
    expect(lowerOf(5)).toEqual({ crowded: false, lower: Array.from({ length: 5 }, () => false) });
    const { crowded, lower } = lowerOf(18);
    expect(crowded).toBe(true);
    for (const [index, isLower] of lower.slice(1).entries()) expect(isLower).toBe(!lower[index]);
  });

  it("goes no further off than that for a room too low for anybody", () => {
    expect(musterLine(band(3), { ...LAPTOP, free: { ...LAPTOP.free, top: 300, bottom: 300 } }).away).toBeLessThan(100);
  });
});
