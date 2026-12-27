import { describe, expect, it } from "vitest";
import { atOnce } from "../../../../../src/presentation/battle/babylon/bitByBit";
import { glideAlong } from "../../../../../src/presentation/battle/babylon/footwork";
import { between, roundRoom } from "../../../../../src/presentation/battle/room/room";
import type { Climber } from "../../../../../src/presentation/camp/onFoot/floors/floor";
import { beforeLadder, climbsDown, climbsTo, highUp, LADDER_MOVES, upOn } from "../../../../../src/presentation/camp/onFoot/ladders";
import type { Act, Stance } from "../../../../../src/presentation/camp/onFoot/performer";
import { roomThere } from "../../../../../src/presentation/camp/onFoot/rooms";
import { apart } from "../../../../../src/presentation/camp/onFoot/wayRound";
import { besideOf } from "../../../../../src/presentation/camp/road/ground";
import { POSES } from "../../../../../src/presentation/camp/road/poses";

const LOOKS_A_SECOND = 20;
/** Farther than anybody gets from one look to the next, in metres and in how high they are. */
const JUMP = 0.12;
const LADDER = { x: 4, z: -3, turn: 30, rungs: 14, scale: 1 };
/** So far in from the ladder's foot, and to a side, is where they look out. */
const PLACE = { ...besideOf(LADDER, { x: 0.4, out: 3.2, turn: 60 }) };
const SLIM = roundRoom(0.22, 1.8);
const radians = (turn: number) => ((180 - turn) * Math.PI) / 180;
const WALKER: Climber["walker"] = (_id, from, way, { gait: { rounds }, turn, past }) => [glideAlong({ x: from.x, z: from.z, heading: radians(from.turn) }, way, { rounds, heading: radians(turn), past })];
const climber = (onLoft: Climber["onLoft"] = () => []): Climber => ({ walker: WALKER, id: "watchman", room: SLIM, onLoft });

const through = (acts: readonly Act[]): readonly Stance[] => acts.flatMap(({ lasts, at }) => Array.from({ length: Math.ceil(lasts * LOOKS_A_SECOND) + 1 }, (_, look) => at(Math.min(lasts, look / LOOKS_A_SECOND))));
const jumps = (stances: readonly Stance[]) => Math.max(...stances.slice(1).map((stance, index) => apart(stance, stances[index]!) + Math.abs(stance.pose.raised - stances[index]!.pose.raised)));

describe("a ladder up to a loft", () => {
  const up = through(atOnce(climbsTo(climber(), LADDER, PLACE)));
  const down = through(atOnce(climbsDown(climber(), LADDER, PLACE)));

  it("is climbed from right before it to a place on the loft, and down again to where one set off, without a jump", () => {
    for (const [stances, from, to] of [[up, beforeLadder(LADDER), PLACE], [down, PLACE, beforeLadder(LADDER)]] as const) {
      expect(jumps(stances)).toBeLessThan(JUMP);
      expect(apart(stances[0]!, from)).toBeLessThan(0.01);
      expect(apart(stances.at(-1)!, to)).toBeLessThan(0.01);
    }
    expect([up.at(-1)!.pose.raised, down[0]!.pose.raised]).toEqual([highUp(LADDER), highUp(LADDER)]);
    expect(down.at(-1)!.pose.raised).toBeCloseTo(0);
  });

  it("is gone up and down facing it, with both hands free: what somebody holds leans against it all the while", () => {
    for (const stances of [up, down]) {
      const climbing = stances.filter(({ pose }) => LADDER_MOVES.includes(pose.clip));
      expect(new Set(climbing.map(({ turn }) => turn))).toEqual(new Set([LADDER.turn]));
      const high = stances.filter(({ pose }) => pose.raised > 0.1);
      expect(high.length).toBeGreaterThan(0);
      expect(new Set(high.map(({ pose, left }) => pose.holds || !left))).toEqual(new Set([false]));
      expect(new Set(high.map(({ left }) => `${left?.x} ${left?.z} ${left?.at}`)).size).toBe(1);
    }
    const [first, last] = [up[0]!, down.at(-1)!];
    expect([first, last].map(({ pose, left }) => [pose.holds, left])).toEqual([[true, undefined], [true, undefined]]);
  });

  it("leads to a loft as high as its rungs, larger where it is drawn larger", () => {
    expect(highUp({ ...LADDER, rungs: 20 })).toBeGreaterThan(highUp(LADDER));
    expect(highUp({ ...LADDER, scale: 1.1 })).toBeGreaterThan(highUp(LADDER));
    expect(upOn(LADDER, PLACE, POSES["keep-watch"])).toMatchObject({ x: PLACE.x, z: PLACE.z, loft: LADDER, pose: { clip: POSES["keep-watch"].clip, raised: highUp(LADDER), holds: false } });
  });

  it("has them walk round what stands on its loft", () => {
    // Right in the way from the ladder's head to the place.
    const bell = roomThere(roundRoom(0.35, 1.5), besideOf(LADDER, { x: 0.2, out: 2.3, turn: 0 }));
    const nearest = (onLoft: Climber["onLoft"]) => Math.min(...through(atOnce(climbsTo(climber(onLoft), LADDER, PLACE))).filter(({ pose, loft }) => loft && !LADDER_MOVES.includes(pose.clip)).map((stance) => between(roomThere(SLIM, stance), bell)));
    expect(nearest(() => [])).toBeLessThan(0);
    expect(nearest(() => [bell])).toBeGreaterThan(-0.01);
  });
});
