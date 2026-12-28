import { describe, expect, it } from "vitest";
import type { TacticalHighlights } from "../../../../../src/application/battle/tactics/tacticalHighlights";
import { NOTHING_LIT } from "../../../../../src/application/battle/tactics/tacticalHighlights";
import { LIT_CELLS } from "../../../../../src/presentation/battle/marks/litCells";

const HERE = { x: 4, z: 6 };
/** The kinds that light a cell, the one seen last. */
const kindsHere = (lit: Partial<TacticalHighlights>) => LIT_CELLS.filter(({ of }) => of({ ...NOTHING_LIT, ...lit }).includes(HERE)).map(({ kind }) => kind);

describe("the kinds of lit cells", () => {
  it("light nothing while the battle lights nothing", () => {
    expect(kindsHere({})).toEqual([]);
  });

  it("lie one over another: the ground looked over at the bottom, and what is pointed at on top, by what a click does", () => {
    expect(kindsHere({ open: [HERE], walks: [HERE], wayOut: [HERE], pointed: { at: HERE, does: "walk" } })).toEqual(["open", "walk", "wayOut", "pointedWalk"]);
    for (const does of ["strike", "shoot"] as const) expect(kindsHere({ closed: [HERE], targets: [HERE], pointed: { at: HERE, does } })).toEqual(["closed", "target", "pointedStrike"]);
    expect(kindsHere({ open: [HERE], acting: HERE })).toEqual(["open", "acting"]);
  });
});
