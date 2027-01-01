import { describe, expect, it } from "vitest";
import type { Point } from "../../../../src/domain/battle/point";
import { onBoard, pickOnBoard } from "../../../../src/presentation/battle/pickOnBoard";
import { shownBoard, shownFighter } from "../../support/battleShown";

const ANNA = shownFighter("anna", "south", { at: { x: 2, z: 5 } });
const FALLEN = shownFighter("fallen", "north", { at: { x: 7, z: 5 }, woundsLeft: 0, activity: "down" });
const BOARD = shownBoard({ width: 20, depth: 10 });
const DOOR = { doorId: "door-1" };
/** Pixels to a metre, on a board seen from straight above. */
const METRE = 40;

/** A painting, on the cell before Anna's. */
const PAINTING = { at: { x: 2, z: 3.8 }, size: { width: 0.6, depth: 0.3, height: 0.8 } };

/** What a click on a spot of the board means, with a door there or none. */
const clicked = (at: Point, house: typeof DOOR | null = null) => pickOnBoard({ x: at.x * METRE, y: at.z * METRE }, [ANNA, FALLEN], { seenAt: ({ x, z }) => ({ x: x * METRE, y: z * METRE, perMetre: METRE }), scenery: () => house, things: [PAINTING], ground: () => at, board: BOARD });

describe("a click on the picture of a board", () => {
  it("means whoever stands there first, then a door, then the ground", () => {
    expect(clicked(ANNA.at)).toEqual({ fighterId: "anna" });
    expect(clicked(ANNA.at, DOOR)).toEqual({ fighterId: "anna" });
    expect(clicked(FALLEN.at, DOOR)).toEqual(DOOR);
    expect(clicked(FALLEN.at)).toEqual({ ground: FALLEN.at });
  });

  it("means where a thing lies wherever that is seen, but not where a door hides it", () => {
    const itsEdge = { x: PAINTING.at.x + 0.28, z: PAINTING.at.z };
    expect(clicked(itsEdge)).toEqual({ ground: PAINTING.at });
    expect(clicked(itsEdge, DOOR)).toEqual(DOOR);
    const besideIt = { x: PAINTING.at.x + 0.5, z: PAINTING.at.z };
    expect(clicked(besideIt)).toEqual({ ground: besideIt });
  });

  it("means nothing beside the board or where no ground is seen, nor anybody who isn't in the picture", () => {
    expect(clicked({ x: 25, z: 5 })).toBeNull();
    expect(pickOnBoard({ x: 80, y: 200 }, [ANNA], { seenAt: () => null, scenery: () => null, things: [PAINTING], ground: () => null, board: BOARD })).toBeNull();
  });

  it("knows which ground is the board's", () => {
    expect(onBoard({ x: 20, z: 10 }, BOARD)).toEqual({ x: 20, z: 10 });
    for (const off of [{ x: 20.1, z: 5 }, { x: 5, z: 10.1 }, { x: -0.1, z: 5 }, { x: 5, z: -0.1 }, null]) expect(onBoard(off, BOARD)).toBeNull();
    expect(onBoard({ x: 1, z: 1 }, null)).toBeNull();
  });
});
