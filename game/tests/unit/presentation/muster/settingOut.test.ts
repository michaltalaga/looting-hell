import { describe, expect, it } from "vitest";
import type { Framing } from "../../../../src/presentation/gate/babylon/fieldCamera";
import { FIRST_ROW } from "../../../../src/presentation/gate/gateGround";
import { isFarEnough, lookedAfter, middleOf, placesInTheMouth } from "../../../../src/presentation/muster/settingOut";
import type { SetsOut } from "../../../../src/presentation/muster/settingOut";

const GATE = { x: 0, z: 75 };
/** So much room is needed to walk through between two of them, in metres. */
const PASSAGE = 2.2;
/** The gate is up the road, and the viewer down it. */
const TOWARD_THE_GATE = 180;
const BEFORE: Framing = { away: 14, raised: 0.2, over: 0.1 };
/** Long after the viewer has settled into following, in seconds. */
const SETTLED = 60;

/** Two rows, one behind the other, each from the left to the right. */
const band = (many: number): readonly SetsOut[] => Array.from({ length: many }, (_, index) => ({ id: `${index}`, from: { x: (index % 5) * 1.2 - 2.4, z: FIRST_ROW + Math.floor(index / 5) * 1.5 } }));

describe("those who set out for a mission", () => {
  it("are all bound for places of their own in the gate's mouth, their backs to the viewer", () => {
    const places = [...placesInTheMouth(GATE, band(10), PASSAGE).values()];
    expect(places).toHaveLength(10);
    for (const { x, z, turn } of places) {
      expect(turn).toBe(TOWARD_THE_GATE);
      expect(Math.hypot(x - GATE.x, z - GATE.z)).toBeLessThan(6);
    }
    for (const [index, one] of places.entries()) for (const other of places.slice(index + 1)) expect(Math.hypot(one.x - other.x, one.z - other.z)).toBeGreaterThan(1);
  });

  it("find room to come through between any two of one row there", () => {
    const rows = Map.groupBy(placesInTheMouth(GATE, band(10), PASSAGE).values(), ({ z }) => z);
    for (const row of rows.values()) {
      const across = row.map(({ x }) => x).toSorted((one, other) => one - other);
      for (const [index, x] of across.slice(1).entries()) expect(x - across[index]!).toBeGreaterThanOrEqual(PASSAGE);
    }
  });

  it("go in as they stand: whoever is nearer the gate first, and nobody across anybody beside them", () => {
    const going = band(10);
    const places = placesInTheMouth(GATE, going, PASSAGE);
    const [front, back] = [going.slice(5), going.slice(0, 5)].map((row) => row.map(({ id }) => places.get(id)!));
    expect(Math.min(...front!.map(({ z }) => z))).toBeGreaterThanOrEqual(Math.max(...back!.map(({ z }) => z)));
    // They are told of in the order in which they are to go: the deepest place first.
    const deep = [...places.values()].map(({ z }) => z);
    expect(deep).toEqual(deep.toSorted((one, other) => other - one));
    const rows = Map.groupBy(going, ({ id }) => places.get(id)!.z);
    for (const row of rows.values()) {
      const byWhereTheyStood = row.toSorted((one, other) => one.from.x - other.from.x).map(({ id }) => places.get(id)!.x);
      expect(byWhereTheyStood).toEqual(byWhereTheyStood.toSorted((one, other) => one - other));
    }
  });

  it("are looked after from how the band was seen before, without a jump, to close behind them", () => {
    const from = middleOf(band(10).map((one) => one.from));
    expect(lookedAfter(BEFORE, from, 0)).toEqual({ at: { x: 0, z: FIRST_ROW }, framing: BEFORE });
    const { at, framing } = lookedAfter(BEFORE, from + 20, SETTLED);
    expect(at.z).toBeCloseTo(from + 20);
    expect(framing.away).toBeLessThan(BEFORE.away);
    expect(framing.raised).toBeGreaterThan(BEFORE.raised);
  });

  it("have been seen for long enough once they are well on their way, not as they start", () => {
    expect(isFarEnough(FIRST_ROW, FIRST_ROW + 1)).toBe(false);
    expect(isFarEnough(FIRST_ROW, GATE.z)).toBe(true);
  });
});
