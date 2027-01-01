import { describe, expect, it } from "vitest";
import { besideOf, turnToward } from "../../../../src/presentation/camp/road/ground";
import { nailSheets, planksOf, readingSpot } from "../../../../src/presentation/camp/road/missionBoard";
import type { NailedSheet, StandingBoard } from "../../../../src/presentation/camp/road/missionBoard";
import { SUNK } from "../../../../src/presentation/camp/road/thing";
import { Vector3 } from "../../../../src/presentation/space/vector3";
import { PLANKS } from "./campFixtures";

const BOARD: StandingBoard = { x: 4, z: 6, turn: -20, planks: PLANKS };
/** Half of an old gate that leans on a rock with its back to whoever reads, on which the sheets hang. */
const LEANING: StandingBoard = { x: -7, z: 65, turn: 186, leans: { back: -12, aside: 3 }, planks: { ...PLANKS, turn: 180 } };
const GROUND = 0.5;
/** How high the foot of a board is there. */
const FOOT = GROUND - SUNK;
const OPENING = 0.67;
const LAPTOP = { wide: 1366, high: 633 };
/** The sheets of four missions, laid out in the middle of a laptop's window. */
const ROOM = { left: 197, top: 117, wide: 972, high: 307 };

const spotFor = (room = ROOM, view = LAPTOP, count = 4) => readingSpot(BOARD, GROUND, count, room, view, OPENING);
/** How far before the planks a spot is, and how far to their right as one looks at them, in metres. */
function awayFrom({ x, z }: { readonly x: number; readonly z: number }) {
  const [middle, ahead, right] = [besideOf(BOARD, { x: 0, out: PLANKS.out, turn: 0 }), besideOf(BOARD, { x: 0, out: PLANKS.out + 1, turn: 0 }), besideOf(BOARD, { x: 1, out: PLANKS.out, turn: 0 })];
  const along = (to: typeof middle) => (x - middle.x) * (to.x - middle.x) + (z - middle.z) * (to.z - middle.z);
  return { out: along(ahead), right: along(right) };
}
const overlap = (a: NailedSheet, b: NailedSheet) => Math.abs(a.right - b.right) < (a.wide + b.wide) / 2 && Math.abs(a.up - b.up) < (a.high + b.high) / 2;

describe("the sheets nailed to the mission board", () => {
  it.each([1, 2, 3, 4, 5, 8, 13])("finds room on the planks for the sheets of %i missions, none over another", (count) => {
    const sheets = nailSheets(count, PLANKS);
    expect(sheets).toHaveLength(count);
    sheets.forEach((sheet, index) => {
      expect(Math.abs(sheet.right) + sheet.wide / 2).toBeLessThanOrEqual(PLANKS.wide / 2 + 1e-6);
      expect(Math.abs(sheet.up) + sheet.high / 2).toBeLessThanOrEqual(PLANKS.high / 2 + 1e-6);
      for (const other of sheets.slice(index + 1)) expect(overlap(sheet, other)).toBe(false);
    });
  });

  it("hangs them in the order given, from the left, and keeps the few there are no larger than a sheet is", () => {
    const [first, second] = nailSheets(2, PLANKS);
    expect(first?.right).toBeLessThan(second?.right ?? Number.NaN);
    expect(nailSheets(1, PLANKS)[0]?.wide).toBe(nailSheets(3, PLANKS)[0]?.wide);
    expect(nailSheets(0, PLANKS)).toEqual([]);
  });
});

describe("the planks of the mission board", () => {
  it("reach round every sheet, their corners told clockwise from the top left as one looks at them", () => {
    const [topLeft, topRight, footRight, footLeft] = planksOf(BOARD, GROUND).map((corner) => ({ ...awayFrom(corner), y: corner.y }));
    for (const corner of [topLeft, topRight, footRight, footLeft]) expect(corner?.out).toBeCloseTo(0, 5);
    expect([topLeft?.right, topLeft?.y]).toEqual([footLeft?.right, topRight?.y].map((value) => expect.closeTo(value ?? Number.NaN, 5)));
    const sheets = nailSheets(4, PLANKS);
    expect(topLeft?.right).toBeLessThan(Math.min(...sheets.map(({ right, wide }) => right - wide / 2)) + 1e-6);
    expect(footRight?.right).toBeGreaterThan(Math.max(...sheets.map(({ right, wide }) => right + wide / 2)) - 1e-6);
    expect(topRight?.y).toBeCloseTo(FOOT + PLANKS.middle + PLANKS.high / 2, 5);
    expect(footRight?.y).toBeCloseTo(FOOT + PLANKS.middle - PLANKS.high / 2, 5);
  });

  it("are as many times larger as the board is drawn, and read from as many times further off", () => {
    const large = { ...BOARD, scale: 1.5 };
    for (const [nth, corner] of planksOf(large, GROUND).entries()) {
      const usual = planksOf(BOARD, GROUND)[nth] ?? corner;
      expect([corner.x - BOARD.x, corner.y - FOOT, corner.z - BOARD.z]).toEqual([usual.x - BOARD.x, usual.y - FOOT, usual.z - BOARD.z].map((value) => expect.closeTo(value * 1.5, 5)));
    }
    const [spot, usual] = [large, BOARD].map((board) => readingSpot(board, GROUND, 4, ROOM, LAPTOP, OPENING)) as [ReturnType<typeof spotFor>, ReturnType<typeof spotFor>];
    expect([spot.x - BOARD.x, spot.y - FOOT, spot.z - BOARD.z]).toEqual([usual.x - BOARD.x, usual.y - FOOT, usual.z - BOARD.z].map((value) => expect.closeTo(value * 1.5, 5)));
  });

  it("lean with what they are of, and face whoever looks at it from behind where they are on its back", () => {
    const corners = planksOf(LEANING, GROUND);
    const [topLeft, topRight, footRight, footLeft] = corners as [Vector3, Vector3, Vector3, Vector3];
    // Seen from the camp, which is toward -z, the left of them is at the left, and their top leans away.
    expect(topLeft.x).toBeLessThan(topRight.x);
    expect(footLeft.x).toBeLessThan(footRight.x);
    expect(Vector3.Lerp(topLeft, topRight, 0.5).z).toBeGreaterThan(Vector3.Lerp(footLeft, footRight, 0.5).z + 0.2);
    expect(corners.every(({ z }) => z < LEANING.z + 1)).toBe(true);
    expect(Vector3.Distance(topLeft, topRight)).toBeCloseTo(PLANKS.wide, 5);
    expect(Vector3.Distance(topLeft, footLeft)).toBeCloseTo(PLANKS.high, 5);
  });
});

describe("where the missions are read from", () => {
  it("is straight before the board, so near that its sheets are as wide as the room they are to fill", () => {
    const spot = spotFor();
    const { out, right } = awayFrom(spot);
    expect(right).toBeCloseTo(0, 5);
    expect(spot.turn).toBe(-BOARD.turn);
    const sheets = nailSheets(4, PLANKS);
    const across = 2 * ((sheets.at(-1)?.right ?? 0) + (sheets.at(-1)?.wide ?? 0) / 2);
    const pixelsPerMetre = LAPTOP.high / (2 * out * Math.tan(OPENING / 2));
    expect(across * pixelsPerMetre).toBeCloseTo(ROOM.wide, 0);
  });

  it("is straight before planks that lean too, level with their middle", () => {
    const [topLeft, , footRight] = planksOf(LEANING, GROUND) as [Vector3, Vector3, Vector3, Vector3];
    const middle = Vector3.Lerp(topLeft, footRight, 0.5);
    const spot = readingSpot(LEANING, GROUND, 4, { ...ROOM, top: (LAPTOP.high - ROOM.high) / 2 }, LAPTOP, OPENING);
    expect(spot.turn).toBeCloseTo(-6, 5);
    expect(spot.y).toBeCloseTo(middle.y, 5);
    expect(spot.z).toBeLessThan(middle.z - 2);
    expect(turnToward(middle, spot)).toBeCloseTo(6, 5);
  });

  it("is to the board's left when the room is on the right of the view, and higher when it is low", () => {
    const middle = spotFor({ ...ROOM, top: (LAPTOP.high - ROOM.high) / 2 });
    expect(middle.y).toBeCloseTo(FOOT + PLANKS.middle, 5);
    expect(awayFrom(spotFor({ ...ROOM, left: 300 })).right).toBeLessThan(-0.1);
    expect(spotFor({ ...ROOM, top: 200 }).y).toBeGreaterThan(middle.y);
  });

  it("neither goes so far that things before the board come between, nor so near that the planks are all there is", () => {
    expect(awayFrom(spotFor({ left: 0, top: 0, wide: 100, high: 40 })).out).toBeCloseTo(4.6, 5);
    const phone = { wide: 390, high: 780 };
    const { out } = awayFrom(spotFor({ left: 40, top: 0, wide: 310, high: 780 }, phone));
    expect(PLANKS.high / (2 * out * Math.tan(OPENING / 2))).toBeCloseTo(0.85, 5);
    expect(Number.isFinite(awayFrom(spotFor({ left: 0, top: 0, wide: 0, high: 0 }, LAPTOP, 0)).out)).toBe(true);
  });
});
