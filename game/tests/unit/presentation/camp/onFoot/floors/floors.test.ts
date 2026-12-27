import { describe, expect, it } from "vitest";
import { atOnce } from "../../../../../../src/presentation/battle/babylon/bitByBit";
import { roundRoom } from "../../../../../../src/presentation/battle/room/room";
import { areOnOneFloor, floorOf } from "../../../../../../src/presentation/camp/onFoot/floors/floors";
import { beforeLadder, LADDER_MOVES, upOn } from "../../../../../../src/presentation/camp/onFoot/ladders";
import { standing } from "../../../../../../src/presentation/camp/onFoot/walking";
import { besideOf } from "../../../../../../src/presentation/camp/road/ground";
import { POSES } from "../../../../../../src/presentation/camp/road/poses";

const LADDER = { x: 4, z: -3, turn: 30, rungs: 14, scale: 1 };
const UP_THERE = besideOf(LADDER, { x: 0.4, out: 3.2, turn: 60 });
const [ON_THE_GROUND, ON_THE_LOFT] = [standing(UP_THERE), upOn(LADDER, UP_THERE, POSES.stand)];
const CLIMBER = { walker: () => [], id: "watchman", room: roundRoom(0.22, 1.8), onLoft: () => [] };

describe("what somebody is on", () => {
  it("takes nothing to get onto or down from where it is the ground", () => {
    const ground = floorOf(ON_THE_GROUND);
    expect(atOnce(ground.getsDown(ON_THE_GROUND, CLIMBER))).toEqual([]);
    expect(atOnce(ground.getsOnto(ON_THE_GROUND, CLIMBER))).toEqual([]);
    expect(ground.moves).toEqual([]);
    expect(ground.fromTheGround(ON_THE_GROUND)).toBe(ON_THE_GROUND);
  });

  it("has whoever is up a ladder count as standing at its foot, where they come down", () => {
    const loft = floorOf(ON_THE_LOFT);
    expect(loft.fromTheGround(ON_THE_LOFT)).toMatchObject(beforeLadder(LADDER));
    expect(loft.moves).toBe(LADDER_MOVES);
  });

  it("tells apart who stands on the ground and who is over them on a loft", () => {
    expect(areOnOneFloor(ON_THE_GROUND, ON_THE_LOFT)).toBe(false);
    expect(areOnOneFloor(ON_THE_LOFT, upOn({ ...LADDER }, UP_THERE, POSES.stand))).toBe(true);
    expect(areOnOneFloor(ON_THE_GROUND, standing({ x: 0, z: 0, turn: 0 }))).toBe(true);
  });
});
