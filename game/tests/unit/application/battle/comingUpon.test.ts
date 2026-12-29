import { describe, expect, it } from "vitest";
import type { Board } from "../../../../src/domain/battle/board";
import { obstaclesOf } from "../../../../src/domain/battle/board";
import { doorsOf } from "../../../../src/domain/battle/doors";
import { spotOf } from "../../../../src/domain/battle/footprint";
import type { Point } from "../../../../src/domain/battle/point";
import { metresBetween } from "../../../../src/domain/battle/point";
import type { WalkLimits } from "../../../../src/domain/battle/ports/gridSpace";
import { FreeSpace } from "../../../../src/rules/battle/free/freeSpace";
import { BandOnFoot } from "../../../../src/rules/battle/freeWalk/bandOnFoot";
import { PACES } from "../../../../src/rules/battle/tactics/paces";
import { StandardTacticalRules } from "../../../../src/rules/battle/tactics/standardTacticalRules";
import { stepByStep } from "../../../../src/rules/battle/tactics/stepByStepPlayback";
import { boardOf, obstacleOn } from "../../support/battleFixtures";
import { battleOnFoot, LOOK } from "../../support/battleOnFoot";
import { HOUSE } from "../../support/houses";

/** Longer than any walk here takes, in seconds. */
const LONG_ENOUGH = 20;
/** The least there is between two people, in metres, or a hair less. */
const APART = 0.99;
const ANYWHERE: WalkLimits = { occupied: () => false, stopsAt: () => false };

/** Somebody in a fight who walks as fast as anybody does, while one stands here whom they see only once they are right by them. */
function walkedInto(hidden: Point, from: Point, to: Point, board: Board = boardOf(), frame = LOOK) {
  const [space, tactics, pace] = [new FreeSpace(board), new StandardTacticalRules(), () => PACES.at(-1)!];
  tactics.sees = (viewer, target) => metresBetween(viewer.at, target.at) < 1;
  const rules = { space, tactics, playback: stepByStep(pace), walk: new BandOnFoot(board, space, pace, tactics) };
  const { session, heard, fighter } = battleOnFoot({ walker: from, x: hidden }, { board }, { phase: "fighting", activation: { fighterId: "walker", did: [] } }, rules);
  expect(session.dispatch({ type: "walk", sideId: "south", fighterId: "walker", to })).toMatchObject({ ok: true });
  for (let passed = 0; passed < LONG_ENOUGH; passed += frame) session.advance(frame);
  return { at: fighter("walker").at, happened: heard.map(({ type }) => type), space: session.context.space };
}

describe("whoever walks up to an enemy they hadn't seen, on ground without hexes", () => {
  it.each([5.5, 5.7, 5.9, 6.1])("stops at the same spot however long a frame takes (setting out at %d)", (x) => {
    const [hidden, from, to] = [{ x: 8.5, z: 10.4 }, { x, z: 10 }, { x: 10, z: 10 }];
    const { at, happened } = walkedInto(hidden, from, to, boardOf(), 0.01);
    expect(happened).toContain("stoppedShort");
    expect(metresBetween(at, hidden)).toBeGreaterThan(APART);
    for (const frame of [0.02, 0.1, 0.7]) expect(metresBetween(walkedInto(hidden, from, to, boardOf(), frame).at, at)).toBeLessThan(0.01);
  });

  it("stops before they are in them, also with a wall between the two", () => {
    const board = boardOf({ obstacles: [obstacleOn({ x0: 9.6, z0: 4, x1: 9.7, z1: 12 }, { wall: { kind: "wall" } })] });
    const hidden = { x: 9.85, z: 9 };
    const { at, happened } = walkedInto(hidden, { x: 9, z: 6 }, { x: 9, z: 9 }, board);
    expect(happened).toContain("stoppedShort");
    expect(metresBetween(at, hidden)).toBeGreaterThan(APART);
  });

  it.each([0, 25, 160])("opens the door they stand behind first, and can go on from there (a house turned by %i degrees)", (turn) => {
    const middle = { x: 10, z: 10 };
    const board = boardOf({ pieces: [{ propId: HOUSE.id, at: middle, turn }], obstacles: obstaclesOf(HOUSE, middle, turn, 0) });
    const { ground } = doorsOf(board)[0]!;
    const isOutside = metresBetween(spotOf(ground, 0, 1), middle) > metresBetween(spotOf(ground, 0, -1), middle);
    const before = (metres: number) => spotOf(ground, 0, isOutside ? metres : -metres);
    const { at, happened, space } = walkedInto(before(-0.8), before(2.4), before(-1.6), board);
    expect(happened.filter((type) => type === "doorOpened" || type === "stoppedShort")).toEqual(["doorOpened", "stoppedShort"]);
    expect(space.reachable(at, 3, ANYWHERE).length).toBeGreaterThan(0);
  });
});
