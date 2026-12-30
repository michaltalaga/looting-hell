import { describe, expect, it } from "vitest";
import type { BoardHighlights } from "../../../../../src/application/view/battle/boardHighlights";
import { NOTHING_LIT } from "../../../../../src/application/view/battle/boardHighlights";
import type { Point } from "../../../../../src/domain/battle/point";
import { areSame, GROUND_MARKS } from "../../../../../src/presentation/battle/marks/groundMarks";
import { GROUND_IN_VIEW } from "../../../../../src/presentation/battle/storeysInView";

const HERE = { x: 5, z: 5 };
const THERE = { x: 8, z: 5 };
const BEYOND = { x: 12, z: 5 };
const going = (beyond: readonly { x: number; z: number }[] = []) => ({ to: THERE, route: [THERE], beyond, points: 1, cost: "1 point", leaves: null });

/** The names of what is marked. */
const marked = (lit: Partial<BoardHighlights>) => GROUND_MARKS.filter(({ of, shape }) => shape(of({ ...NOTHING_LIT, ...lit }), GROUND_IN_VIEW, { ...NOTHING_LIT, ...lit }).indices.length > 0).map(({ name }) => name);

describe("what is marked on ground without cells", () => {
  it("is nothing while nothing is lit", () => expect(marked({})).toEqual([]));

  it("is where the one acting can get to, and of that where they could still attack from", () => {
    expect(marked({ walks: [HERE] })).toEqual(["walks"]);
    expect(marked({ walks: [HERE, THERE], ready: [HERE] })).toEqual(["walks", "ready"]);
  });

  it("is how far the weapons reach that strike by hand, and those that shoot, each inside a line of its own", () => {
    const by = (...cells: readonly Point[]) => ({ cells, circles: cells.length > 0 ? [{ at: HERE, metres: 4 }] : [] });
    expect(marked({ reach: { strike: by(HERE), shoot: by() } })).toEqual(["reach of blows"]);
    expect(marked({ reach: { strike: by(HERE), shoot: by(HERE, THERE) } })).toEqual(["reach of blows", "reach of shots"]);
  });

  it("is the way to where the player points, in another colour as far as this turn doesn't reach", () => {
    expect(marked({ acting: HERE, way: going(), pointed: { at: THERE, does: "walk" } })).toEqual(["way"]);
    expect(marked({ acting: HERE, way: going([THERE, BEYOND]) })).toEqual(["beyond", "way"]);
  });

  it("is only the spot pointed at while there is no way to be shown, as for several at once", () => {
    expect(marked({ pointed: { at: THERE, does: "walk" } })).toEqual(["pointed ground"]);
  });

  it("is a ring round everybody who can be struck, a brighter one round whom the player points at", () => {
    expect(marked({ targets: [THERE, BEYOND] })).toEqual(["targets"]);
    expect(marked({ targets: [THERE, BEYOND], pointed: { at: THERE, does: "strike" } })).toEqual(["targets", "pointed enemy"]);
    for (const does of ["strike", "shoot"] as const) expect(marked({ targets: [THERE], pointed: { at: THERE, does } })).toEqual(["pointed enemy"]);
  });

  it("is all that guards watch inside one line, with what they see tinted more", () => {
    expect(marked({ watched: { seen: [HERE], heard: [THERE] } })).toEqual(["watched ground", "ground seen"]);
    expect(marked({ watched: { seen: [], heard: [THERE] } })).toEqual(["watched ground"]);
  });

  it("is made anew only for other ground: what is watched stays the same list", () => {
    const watched = { seen: [HERE], heard: [THERE] };
    const { of } = GROUND_MARKS.find(({ name }) => name === "watched ground")!;
    expect(of({ ...NOTHING_LIT, watched })).toBe(of({ ...NOTHING_LIT, watched, walks: [HERE] }));
    expect([areSame([HERE], [{ ...HERE }]), areSame([HERE], [THERE]), areSame([HERE], [HERE, THERE])]).toEqual([true, false, false]);
  });
});
