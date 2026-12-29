import { describe, expect, it } from "vitest";
import { seenPanel } from "../../../../../src/presentation/dom/map/folded/bend";
import { LIES_STILL, risenAt, SLAPS, turnedAt } from "../../../../../src/presentation/dom/map/folded/swing";

const HIGH = 100;
const PLACES = [0, 0.25, 0.5, 0.75, 1];
const MOMENTS = Array.from({ length: 200 }, (_, at) => (at / 199) * LIES_STILL);
const at = (seconds: number) => seenPanel(HIGH, (along) => turnedAt(seconds, along));

describe("a panel that swings down on its fold", () => {
  it("lies folded up at first, and hangs straight down in the end", () => {
    for (const along of PLACES) {
      expect(turnedAt(0, along)).toBe(0);
      expect(turnedAt(LIES_STILL, along)).toBeCloseTo(Math.PI);
    }
  });

  it("never turns further than it can, nor jumps from one moment to the next", () => {
    for (const along of PLACES) {
      const turns = MOMENTS.map((seconds) => turnedAt(seconds, along));
      for (const [index, turn] of turns.entries()) {
        expect(turn).toBeGreaterThanOrEqual(0);
        expect(turn).toBeLessThanOrEqual(Math.PI + 1e-9);
        expect(Math.abs(turn - (turns[index - 1] ?? 0)), `${along} at ${MOMENTS[index]}`).toBeLessThan(0.2);
      }
    }
  });

  it("has its free edge come after its fold, which slaps on the table before all of it lies still", () => {
    const halfway = (along: number) => MOMENTS.find((seconds) => turnedAt(seconds, along) > Math.PI / 2)!;
    expect(halfway(1)).toBeGreaterThan(halfway(0));
    expect(turnedAt(SLAPS, 1)).toBeCloseTo(Math.PI);
    expect(SLAPS).toBeLessThan(LIES_STILL);
  });

  it("takes the sheet up as it gets longer, from where it lay to where it comes to lie", () => {
    const risen = MOMENTS.map(risenAt);
    expect([risen.at(0), risen.at(-1)]).toEqual([0, 1]);
    expect(risen).toEqual(risen.toSorted((a, b) => a - b));
  });
});

describe("what is seen of it from above", () => {
  const rowsOf = (seconds: number) => at(seconds).rows.map(({ row }) => row + 0).toSorted((a, b) => a - b);

  it("is its outside over the fold, all of it, while it lies folded", () => {
    const { rows } = at(0);
    expect(new Set(rows.map(({ side }) => side))).toEqual(new Set(["outer"]));
    expect(rowsOf(0)).toEqual(Array.from({ length: HIGH }, (_, row) => row - HIGH));
    for (const { row, along, nearer } of rows) {
      expect(nearer).toBe(1);
      expect(Math.abs(-row - along)).toBeLessThan(1.5);
    }
  });

  it("is its inside below the fold, all of it, once it hangs down", () => {
    const { rows, edge } = at(LIES_STILL);
    expect(new Set(rows.map(({ side }) => side))).toEqual(new Set(["inner"]));
    expect(rowsOf(LIES_STILL)).toEqual(Array.from({ length: HIGH }, (_, row) => row));
    expect(edge.down).toBeCloseTo(HIGH, 0);
    expect(edge.out).toBeCloseTo(0, 0);
  });

  it("is larger the further it stands off the sheet, with no row left out between any two", () => {
    for (const seconds of MOMENTS) {
      const rows = rowsOf(seconds);
      expect(rows.length, `at ${seconds}`).toBe((rows.at(-1) ?? 0) - (rows[0] ?? 0) + 1);
    }
    const falling = MOMENTS.find((seconds) => turnedAt(seconds, 0.5) > Math.PI / 2)!;
    expect(Math.max(...at(falling).rows.map(({ nearer }) => nearer))).toBeGreaterThan(1.03);
  });
});
