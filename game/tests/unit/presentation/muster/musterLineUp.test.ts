import { describe, expect, it } from "vitest";
import { FIRST_ROW } from "../../../../src/presentation/gate/gateGround";
import { boxOf, overlap } from "../../../../src/presentation/gate/picture";
import { musterLine as lineUp } from "../../../../src/presentation/muster/musterLineUp";
import type { MusterLine, Mustered, Places, Room } from "../../../../src/presentation/muster/musterLineUp";

/** How far the picture's top edge is from its middle, for each metre away. */
const HALF_UP = 0.35;
const windowOf = (wide: number, high: number, sheet: Room["sheet"]): Room => ({ picture: { wide, high, halfUp: HALF_UP }, free: { left: 24, right: wide - 24, top: 84, bottom: high - 130 }, sheet });
/** A large screen and a laptop's window, the mission's sheet in the corner of each, and a phone, where it lies across the top. */
const LARGE = windowOf(1920, 1080, { left: 18, right: 334, top: 12, bottom: 500 });
const LAPTOP = windowOf(1366, 633, { left: 18, right: 334, top: 12, bottom: 280 });
const PHONE: Room = { picture: { wide: 390, high: 800, halfUp: HALF_UP }, free: { left: 30, right: 360, top: 198, bottom: 582 }, sheet: { left: 10, right: 380, top: 66, bottom: 190 } };
const WINDOWS = { LARGE, LAPTOP, PHONE };
/** Looked down on, two who are in line but not equally far off are seen as good as at one place across the picture, in pixels. */
const A_HAIR = 3;
/** Nobody comes nearer to another than this, in metres. */
const ELBOWS = 0.6;
/** So much room is needed to walk through between two of them, in metres. */
const PASSAGE = 2.2;
const musterLine = (mustered: readonly Mustered[], room: Room) => lineUp(mustered, room, PASSAGE);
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

  it("makes more rows for a large band, seen from higher up", () => {
    const [few, many] = [musterLine(band(6), LAPTOP), musterLine(band(20), LAPTOP)];
    expect(few.rows).toBe(1);
    expect(many.rows).toBeGreaterThan(1);
    expect(many.raised).toBeGreaterThan(few.raised);
  });

  it.each([18, 19, 20])("stands neighbours of a band of %i in different rows, so that there is room for each one's name", (able) => {
    const line = musterLine(band(able), LAPTOP);
    const ahead = everybody(line).map(({ stays }) => stays).toSorted((a, b) => seenAt(a, line, LAPTOP) - seenAt(b, line, LAPTOP)).map(({ z }) => z);
    for (let place = 1; place < ahead.length; place++) expect(Math.abs(ahead[place]! - ahead[place - 1]!)).toBeGreaterThan(0.5);
  });

  it.each([14, 16, 21])("leaves whoever stands behind others room to come through between them: %i of them", (able) => {
    const line = musterLine(band(able), LAPTOP);
    for (const rowOf of [({ goes }: Places) => goes!, ({ stays }: Places) => stays]) {
      const rows = [...Map.groupBy(everybody(line).map(rowOf), ({ z }) => z.toFixed(1))].map(([, row]) => row.map(({ x }) => x).toSorted((one, other) => one - other));
      expect(rows).toHaveLength(line.rows);
      expect(line.rows).toBeGreaterThan(1);
      for (const row of rows) for (const [index, x] of row.slice(1).entries()) expect(x - row[index]!).toBeGreaterThan(PASSAGE * 0.99);
    }
  });

  it("goes no further off than that for a room too low for anybody", () => {
    expect(musterLine(band(3), { ...LAPTOP, free: { ...LAPTOP.free, top: 300, bottom: 300 } }).away).toBeLessThan(100);
  });
});
