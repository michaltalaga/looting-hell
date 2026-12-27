import { describe, expect, it } from "vitest";
import { between, roundRoom } from "../../../../../src/presentation/battle/room/room";
import type { Room } from "../../../../../src/presentation/battle/room/room";
import { laidBeside, ON_THE_GROUND, takesUp } from "../../../../../src/presentation/camp/onFoot/layingDown";
import { FREE, roomThere } from "../../../../../src/presentation/camp/onFoot/rooms";
import { apart } from "../../../../../src/presentation/camp/onFoot/wayRound";

const HERE = { x: 1, z: 2, turn: 30 };
/** What lies half a metre ahead of whoever is to take it up. */
const THINGS: Room = [{ band: 0, from: { x: -0.4, z: 0.5 }, to: { x: 0.4, z: 0.5 }, reach: 0.05 }];
const LOOK = 0.05;

describe("taking something up from the ground", () => {
  const act = takesUp(HERE);
  const moments = Array.from({ length: Math.round(act.lasts / LOOK) + 1 }, (_, look) => act.at(look * LOOK));

  it("leaves it lying until the hands are on it, and has it in them at the end", () => {
    const shares = moments.map(({ putDown }) => putDown!.share);
    expect(shares[0]).toBe(1);
    expect(shares.at(-1)).toBe(0);
    expect(shares).toEqual(shares.toSorted((one, other) => other - one));
    const reaching = moments.filter(({ pose }) => pose.over?.some(({ at }) => at < ON_THE_GROUND.at));
    expect(reaching.every(({ putDown }) => putDown!.share === 1)).toBe(true);
  });

  it("is done on the spot, from standing to standing", () => {
    expect(moments.every((stance) => apart(stance, HERE) === 0 && stance.turn === HERE.turn)).toBe(true);
    expect([moments[0], moments.at(-1)].map((stance) => stance!.pose.over?.[0]?.share)).toEqual([0, 0]);
    expect(moments.some(({ pose }) => pose.over?.[0]?.share === 1)).toBe(true);
  });
});

describe("where something is laid down", () => {
  const post = (way: number): Room => roomThere(roundRoom(0.2, 0.2), { x: HERE.x + Math.sin((way * Math.PI) / 180) * 0.5, z: HERE.z - Math.cos((way * Math.PI) / 180) * 0.5, turn: 0 });
  const themselves = roomThere(roundRoom(0.3, 1.7), HERE);

  it("is the first way that is clear, as near as it can be", () => {
    const { place, free } = laidBeside(HERE, [0, 90, -90], THINGS, [themselves, post(0)]);
    expect(place.turn).toBe(0);
    expect(free).toBeGreaterThanOrEqual(FREE);
    expect(between(roomThere(THINGS, place), post(0))).toBeGreaterThanOrEqual(FREE);
    const open = laidBeside(HERE, [90], THINGS, [themselves]);
    expect(open.place.turn).toBe(90);
    expect(apart(open.place, HERE)).toBeLessThan(0.1);
  });

  it("is where there is the most room, if there is none that is clear", () => {
    const everywhere = roundRoom(3, 0.2);
    expect(laidBeside(HERE, [0, 90], THINGS, [roomThere(everywhere, HERE)]).free).toBeLessThan(FREE);
  });
});
