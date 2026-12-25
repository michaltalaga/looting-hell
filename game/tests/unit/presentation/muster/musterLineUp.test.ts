import { describe, expect, it } from "vitest";
import { FIRST_ROW } from "../../../../src/presentation/gate/gateGround";
import { musterLine } from "../../../../src/presentation/muster/musterLineUp";
import type { MusterLine, Mustered, Room } from "../../../../src/presentation/muster/musterLineUp";

/** As a laptop's window leaves it beside the parchment, and as a phone does under it. */
const WIDE: Room = { left: 0.25, right: 0.98, top: 0.11, bottom: 0.84, perMetre: { across: 0.62, up: 0.35 } };
const TALL: Room = { left: 0.08, right: 0.92, top: 0.3, bottom: 0.72, perMetre: { across: 0.175, up: 0.35 } };
/** Nobody comes nearer to another than this, in metres. */
const ELBOWS = 0.6;

/** `able` who may go, the leader the last of them, and `hurt` who can't. */
const band = (able: number, hurt = 0): readonly Mustered[] => [
  ...Array.from({ length: hurt }, (_, index) => ({ id: `hurt ${index}`, leads: false, hurt: true })),
  ...Array.from({ length: able }, (_, index) => ({ id: `able ${index}`, leads: index === able - 1, hurt: false })),
];

/** How far ahead of the viewer somebody is, the way the viewer looks, and how far to the right of it, in metres. */
function fromViewer({ x, z }: { readonly x: number; readonly z: number }, { away, raised, aside }: MusterLine): { readonly ahead: number; readonly right: number } {
  const up = z - (FIRST_ROW - away * Math.cos(raised));
  return { ahead: up * Math.cos(aside) + x * Math.sin(aside), right: x * Math.cos(aside) - up * Math.sin(aside) };
}
/** Where the viewer sees somebody across the picture, from 0 at its left edge to 1. */
function seenAt(at: { readonly x: number; readonly z: number }, line: MusterLine, room: Room): number {
  const { ahead, right } = fromViewer(at, line);
  return (right / ahead / room.perMetre.across + 1) / 2;
}
const gaps = (spots: readonly { readonly x: number; readonly z: number }[]) => spots.flatMap((one, index) => spots.slice(index + 1).map((other) => Math.hypot(one.x - other.x, one.z - other.z)));

describe("lining up a band to pick from", () => {
  it.each([[1, 0], [6, 0], [5, 1], [9, 3], [17, 3], [18, 2], [0, 4]])("finds room for all of %i who may go and %i who can't, forward and back, in a wide window and on a phone", (able, hurt) => {
    for (const room of [WIDE, TALL]) {
      const line = musterLine(band(able, hurt), room);
      const places = [...line.places.values()];
      expect(places).toHaveLength(able + hurt);
      const goes = places.flatMap(({ goes: at }) => at ?? []);
      expect(goes).toHaveLength(able);
      const stays = places.map(({ stays: at }) => at);
      expect(Math.min(...gaps(goes), ...gaps(stays), Infinity)).toBeGreaterThan(ELBOWS);
      for (const spot of [...goes, ...stays]) {
        expect(seenAt(spot, line, room)).toBeGreaterThan(room.left - 0.001);
        expect(seenAt(spot, line, room)).toBeLessThan(room.right + 0.001);
      }
    }
  });

  it("has whoever goes step straight toward the viewer, so nobody who stays is hidden by them", () => {
    const line = musterLine(band(9, 2), WIDE);
    for (const { stays, goes } of line.places.values()) {
      if (!goes) continue;
      expect(seenAt(goes, line, WIDE)).toBeCloseTo(seenAt(stays, line, WIDE), 5);
      expect(goes.z).toBeLessThan(stays.z);
    }
  });

  it.each([7, 18, 21])("gives the leader the middle of %i who may go, nearest the viewer", (able) => {
    const line = musterLine(band(able), WIDE);
    const leading = `able ${able - 1}`;
    const from = (id: string) => fromViewer(line.places.get(id)!.goes!, line);
    const leader = from(leading);
    const others = [...line.places.keys()].filter((id) => id !== leading).map(from);
    const across = ({ right, ahead }: { readonly right: number; readonly ahead: number }) => right / ahead;
    expect(Math.abs(others.filter((other) => across(other) < across(leader)).length - others.length / 2)).toBeLessThan(1);
    for (const { ahead } of others) expect(ahead).toBeGreaterThanOrEqual(leader.ahead - 0.001);
  });

  it("sits the hurt on benches two by two, further back than anybody goes", () => {
    const { benches, places } = musterLine(band(4, 3), WIDE);
    expect(benches).toHaveLength(2);
    const furthest = Math.max(...[...places.values()].flatMap(({ goes }) => goes ?? []).map(({ z }) => z));
    expect(Math.min(...benches.map(({ z }) => z))).toBeGreaterThan(furthest);
    expect(places.get("hurt 2")?.stays).toMatchObject({ x: benches[1]!.x, z: benches[1]!.z });
    expect(["hurt 0", "hurt 1", "hurt 2"].map((id) => places.get(id)?.named === "lower")).toEqual([false, true, false]);
  });

  it("makes more rows for a large band, seen from higher up", () => {
    const [few, many] = [musterLine(band(6), WIDE), musterLine(band(20), WIDE)];
    expect(few.rows).toBe(1);
    expect(many.rows).toBeGreaterThan(1);
    expect(many.raised).toBeGreaterThan(few.raised);
  });

  it.each([18, 19, 20])("stands neighbours of a band of %i in different rows, so that there is room for each one's name", (able) => {
    const line = musterLine(band(able), WIDE);
    const ahead = [...line.places.values()].map(({ stays }) => fromViewer(stays, line)).toSorted((a, b) => a.right / a.ahead - b.right / b.ahead).map((seen) => seen.ahead);
    for (let place = 1; place < ahead.length; place++) expect(Math.abs(ahead[place]! - ahead[place - 1]!)).toBeGreaterThan(0.5);
  });

  it("moves nobody when somebody else is picked: places depend on who is in the band alone", () => {
    expect(musterLine(band(8, 1), WIDE)).toEqual(musterLine(band(8, 1), WIDE));
  });

  it("goes no further off than that for a room too low for anybody", () => {
    expect(musterLine(band(3), { ...WIDE, top: 0.5, bottom: 0.5 }).away).toBeLessThan(100);
  });
});
