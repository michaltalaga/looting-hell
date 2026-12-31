import { describe, expect, it } from "vitest";
import { between, roundRoom } from "../../../../../../src/presentation/battle/room/room";
import type { Stance } from "../../../../../../src/presentation/camp/onFoot/performer";
import { IN_BED } from "../../../../../../src/presentation/camp/onFoot/postures/inBed";
import { NEAR_THE_GROUND } from "../../../../../../src/presentation/camp/onFoot/postures/nearTheGround";
import { ON_THEIR_FEET } from "../../../../../../src/presentation/camp/onFoot/postures/onTheirFeet";
import type { Around } from "../../../../../../src/presentation/camp/onFoot/postures/posture";
import { postureOf } from "../../../../../../src/presentation/camp/onFoot/postures/postures";
import { roomThere, STROLL } from "../../../../../../src/presentation/camp/onFoot/rooms";
import { apart } from "../../../../../../src/presentation/camp/onFoot/wayRound";
import { standing } from "../../../../../../src/presentation/camp/onFoot/walking";
import type { Doing } from "../../../../../../src/presentation/camp/road/gathering";
import { besideOf } from "../../../../../../src/presentation/camp/road/ground";
import { POSES } from "../../../../../../src/presentation/camp/road/poses";

const SLIM = roundRoom(0.22, 1.8);
const HERE = { x: 2, z: 5, turn: 30 };
const FAR_OFF = { x: 12, z: 5 };
const around = (...taken: Around["taken"]): Around => ({ room: SLIM, walking: SLIM, taken, gait: STROLL });
const doing = (what: Doing): Stance => standing(HERE, POSES[what]);
/** A post right before whoever stands here, so near that nobody can turn there. */
const POST = roomThere(roundRoom(0.1, 2), besideOf(HERE, { x: 0, out: 0.35, turn: 0 }));

describe("a way to be somewhere", () => {
  it("is told by what somebody shows", () => {
    expect(postureOf(POSES.lie)).toBe(IN_BED);
    expect(postureOf(POSES.sit)).toBe(NEAR_THE_GROUND);
    expect(postureOf(POSES.stand)).toBe(ON_THEIR_FEET);
  });

  it("lets somebody walk right to their place, and off from where they stand, with room all round", () => {
    const [up, down] = [ON_THEIR_FEET.getsUp(doing("stand"), FAR_OFF, around()), ON_THEIR_FEET.goesDown(doing("stand"), FAR_OFF, around())];
    expect(up[0]).toMatchObject({ by: HERE });
    expect(up[0]!.stepsBack).toBeUndefined();
    expect(down[0]!.by).toMatchObject(HERE);
    expect(down[0]!.stepsUpTo).toBeUndefined();
  });

  it("has whoever stands right before something step back before they turn, and offers a step up to it from behind", () => {
    const [up, down] = [ON_THEIR_FEET.getsUp(doing("stand"), FAR_OFF, around(POST)), ON_THEIR_FEET.goesDown(doing("stand"), FAR_OFF, around(POST))];
    expect(up.length).toBeGreaterThan(0);
    expect(up.every(({ stepsBack = 0 }) => stepsBack > 0)).toBe(true);
    const stepsUp = down.filter(({ stepsUpTo }) => stepsUpTo);
    expect(stepsUp.length).toBeGreaterThan(0);
    for (const { by, stepsUpTo } of stepsUp) {
      expect(stepsUpTo).toMatchObject(HERE);
      expect(between(roomThere(SLIM, by), POST)).toBeGreaterThan(between(roomThere(SLIM, HERE), POST));
    }
  });

  it("has whoever goes straight ahead set off at once, as they need no room to turn, though they stand close to others", () => {
    const beside = roomThere(roundRoom(0.1, 2), besideOf(HERE, { x: 0.35, out: 0, turn: 0 }));
    const toward = (out: number) => ON_THEIR_FEET.getsUp(doing("stand"), besideOf(HERE, { x: 0, out, turn: 0 }), around(beside))[0]!;
    expect(toward(4).stepsBack).toBeUndefined();
    expect(toward(-4).stepsBack).toBeGreaterThan(0);
  });

  it("has whoever works at something step back first, though they are bound for what lies behind it", () => {
    const before = roomThere(roundRoom(0.2, 2), besideOf(HERE, { x: 0, out: 0.45, turn: 0 }));
    expect(ON_THEIR_FEET.getsUp(doing("stand"), besideOf(HERE, { x: 0, out: 4, turn: 0 }), around(before))[0]!.stepsBack).toBeGreaterThan(0);
  });

  it("lets hands that were full come down before they take up what is carried on the way", () => {
    const lastingOf = (stance: Stance) => ON_THEIR_FEET.getsUp(stance, FAR_OFF, around())[0]!.acts.reduce((sum, { lasts }) => sum + lasts, 0);
    expect(lastingOf(standing(HERE, { ...POSES.stand, holds: false }))).toBeGreaterThan(0);
    expect(lastingOf(standing(HERE, { ...POSES.stand, holds: true }))).toBe(0);
  });

  it("has whoever sits get up right beside their seat, in nothing", () => {
    const [up, ...others] = NEAR_THE_GROUND.getsUp(doing("sit"), FAR_OFF, around(POST));
    expect(apart(up!.by, HERE)).toBeLessThan(1.5);
    expect(between(roomThere(SLIM, up!.by), POST)).toBeGreaterThanOrEqual(0);
    expect(up!.acts).toHaveLength(1);
    expect(others).toEqual([]);
  });

  it("offers whoever gets up a step back too, where what they take up as they go would swing into something, but not into what is behind them", () => {
    const armed = roundRoom(0.6, 1.8);
    const across = (out: number) => roomThere(roundRoom(0.1, 2), besideOf(HERE, { x: 0, out, turn: 0 }));
    const ways = (...taken: Around["taken"]) => NEAR_THE_GROUND.getsUp(doing("pray"), FAR_OFF, { ...around(...taken), walking: armed });
    expect(ways().map(({ stepsBack }) => stepsBack)).toEqual([undefined]);
    const [atOnce, back, ...others] = ways(across(0.5));
    expect(atOnce!.stepsBack).toBeUndefined();
    expect(back!.stepsBack).toBeGreaterThan(0.2);
    expect(back!.by).toMatchObject(HERE);
    expect(others).toEqual([]);
    expect(ways(across(0.5), across(-0.45))).toHaveLength(1);
  });

  it("offers both sides of a bed, the one with room first, however near the other is to where somebody comes from", () => {
    const lying = doing("lie");
    const nearer = IN_BED.goesDown(lying, FAR_OFF, around())[0]!.by;
    const wall = roomThere(roundRoom(0.6, 2), nearer);
    const sides = IN_BED.goesDown(lying, FAR_OFF, around(wall));
    expect(sides).toHaveLength(2);
    expect(apart(sides[0]!.by, nearer)).toBeGreaterThan(0.6);
    expect(between(roomThere(SLIM, sides[0]!.by), wall)).toBeGreaterThan(0);
  });

  it("takes the room of the bed for whoever lies in it, and none for whoever is on the ground", () => {
    expect(IN_BED.on?.(HERE).length).toBeGreaterThan(0);
    expect([NEAR_THE_GROUND.on, ON_THEIR_FEET.on]).toEqual([null, null]);
  });
});
