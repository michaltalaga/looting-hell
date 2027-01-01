import { describe, expect, it } from "vitest";
import { planksOf } from "../../../../../src/presentation/camp/road/missionBoard";
import { MISSION_BOARD, PlacesToVisit, visitedAs } from "../../../../../src/presentation/camp/stage/placesToVisit";
import type { Standing } from "../../../../../src/presentation/camp/view/onlooker";
import { Vector3 } from "../../../../../src/presentation/space/vector3";
import { PLANKS } from "../campFixtures";

const TOP = 4;
const buildings: Standing = {
  cornersOf: (id) => (id === "smithy" ? [new Vector3(1, 0, 1), new Vector3(2, TOP, 2)] : []),
  topOf: (id) => (id === "smithy" ? TOP : null),
  isBusy: () => true,
};
/** How high the ground is where the board stands. */
const GROUND = 2;

describe("what the viewer comes up to in a camp", () => {
  const places = new PlacesToVisit(buildings, planksOf({ x: 3, z: 5, turn: 0, planks: PLANKS }, GROUND));

  it("has the missions' board beside the buildings, with its planks over the ground it stands on", () => {
    expect(places.cornersOf("smithy")).toHaveLength(2);
    const corners = places.cornersOf(MISSION_BOARD);
    expect(corners).toHaveLength(4);
    for (const { y } of corners) expect(y).toBeGreaterThan(GROUND);
    expect(places.topOf(MISSION_BOARD)).toBe(Math.max(...corners.map(({ y }) => y)));
    expect(places.topOf("smithy")).toBe(TOP);
  });

  it("has whoever waits for a building seen with its plot, once there is any of it to be seen", () => {
    const waiting = new PlacesToVisit(buildings, [], () => [new Vector3(5, 0, 5)]);
    expect(waiting.cornersOf("smithy")).toHaveLength(3);
    expect(waiting.cornersOf("still loading")).toEqual([]);
  });

  it("never waits for work on the board, as it does for that on a building", () => {
    expect([places.isBusy("smithy"), places.isBusy(MISSION_BOARD)]).toEqual([true, false]);
  });

  it("goes by what the player picks: a building, a relic in one or the board, and nobody of the band", () => {
    expect(visitedAs({ kind: "building", id: "smithy" })).toBe("smithy");
    expect(visitedAs({ kind: "relic", id: "toe", building: "smithy" })).toBe("smithy");
    expect(visitedAs({ kind: "missions" })).toBe(MISSION_BOARD);
    expect(visitedAs({ kind: "fighter", id: "a" })).toBeNull();
  });
});
