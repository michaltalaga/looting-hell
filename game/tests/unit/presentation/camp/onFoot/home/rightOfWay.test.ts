import { describe, expect, it } from "vitest";
import type { Room } from "../../../../../../src/presentation/battle/room/room";
import { BAND, between, roundRoom } from "../../../../../../src/presentation/battle/room/room";
import { Carrying } from "../../../../../../src/presentation/camp/onFoot/carrying";
import type { Route } from "../../../../../../src/presentation/camp/onFoot/carrying";
import type { Goings } from "../../../../../../src/presentation/camp/onFoot/goings";
import { Comers } from "../../../../../../src/presentation/camp/onFoot/home/comers";
import type { Homecomer } from "../../../../../../src/presentation/camp/onFoot/home/comers";
import { RightOfWay, roomsBy } from "../../../../../../src/presentation/camp/onFoot/home/rightOfWay";
import type { StretcherWays } from "../../../../../../src/presentation/camp/onFoot/home/stretcherWays";
import { RoundedWay } from "../../../../../../src/presentation/camp/onFoot/roundedWay";
import { ON_THE_GROUND } from "../../../../../../src/presentation/camp/onFoot/settingDown/onTheGround";
import { APART, FROM_ITS_MIDDLE } from "../../../../../../src/presentation/camp/onFoot/stretcher";
import type { Track } from "../../../../../../src/presentation/camp/onFoot/takingTurns";
import { LOOKS, takesAlong } from "../../../../../../src/presentation/camp/onFoot/takingTurns";
import { glidesOn } from "../../../../support/glides";

const { front, rear } = FROM_ITS_MIDDLE;
/** Beside a stretcher this far from its middle, in metres, a hand reaches so far over it. */
const [BESIDE, REACHES] = [0.74, 0.57];

const standsThere = { stands: [{ from: { x: 0, z: -rear }, to: { x: 0, z: front } }], loses: null } as unknown as Carrying;
/** What somebody takes who stands beside a stretcher and reaches toward it at this height, in metres. */
const reachingAt = (height: number, z: number): Room => [{ band: Math.floor(height / BAND), from: { x: BESIDE, z }, to: { x: BESIDE - REACHES, z }, reach: 0.05 }];
const free = (room: Room) => Math.min(...roomsBy(standsThere).map((taken) => between(taken, room)));

describe("the room of a stretcher that stands somewhere with its bearers", () => {
  it("lets a hand reach over whoever lies on it, but not through them, nor through a bearer", () => {
    expect(free(reachingAt(1.1, 0))).toBeGreaterThan(0);
    expect(free(reachingAt(0.8, 0))).toBeLessThan(0);
    for (const z of [front, -rear]) expect(free(reachingAt(1.1, z))).toBeLessThan(0);
  });
});

describe("two with a stretcher who are to wait on their way", () => {
  const STEPS = { stride: 1.4, settles: 0.2, goes: glidesOn };
  /** Down the road, and then to one side or the other. */
  const routeTo = (x: number, waitsAt: number): Route => ({ way: new RoundedWay([{ x: 0, z: 20 }, { x: 0, z: 0 }, { x, z: 0 }], 2), from: APART, waitsAt, aside: 0, setDown: ON_THE_GROUND, takesUp: false, levelFrom: 0 });
  const BENT_OFF = routeTo(-8, 16);
  const comerOn = (route: Route): Homecomer & { readonly carrying: Carrying } => ({ place: { isReady: true }, carrying: new Carrying({ id: "c", isDead: true }, { front: "f", rear: "r" }, route, { front: STEPS, rear: STEPS }), doing: "carried" }) as unknown as Homecomer & { readonly carrying: Carrying };
  /** Somebody stays here all the time; `told` are the rooms others are told to go round, `asked` for how many looks it was asked where others will be. */
  function withSomebodyAt(x: number, z: number, route: Route) {
    const [told, asked]: [Room[], number[]] = [[], []];
    const goings = {
      takesAhead: (looks: number) => {
        asked.push(looks);
        return [takesAlong([{ x, z }], roundRoom(0.3, 1.8))];
      },
      standsInTheWay: (room: Room) => told.push(room),
      giveWayTo: () => undefined,
    } as unknown as Goings;
    return { told, asked, rightOfWay: new RightOfWay(new Comers(), { routeOf: () => route } as unknown as StretcherWays, goings, () => false) };
  }

  it("tell everybody where they wait now, when they have turned off to another way and may not go on there yet", () => {
    const comer = comerOn(routeTo(8, 10));
    // Where only the other way leads.
    const { told, rightOfWay } = withSomebodyAt(-6, 0, BENT_OFF);
    rightOfWay.pass(1);
    rightOfWay.lookOut(comer, comer.carrying, 0);
    expect(comer.carrying.isHeldUp).toBe(true);
    const waits = BENT_OFF.way.at(16);
    expect(told.some((room) => between(room, roundRoom(0.1, 1).map((slice) => ({ ...slice, from: waits, to: waits }))) < 0)).toBe(true);
  });

  it("don't have it worked out anew for each of them where all others will be", () => {
    const comers = Array.from({ length: 6 }, () => comerOn(BENT_OFF));
    const { asked, rightOfWay } = withSomebodyAt(-6, 0, BENT_OFF);
    rightOfWay.pass(1);
    for (const comer of comers) rightOfWay.lookOut(comer, comer.carrying, 0);
    expect(comers.every(({ carrying }) => carrying.isHeldUp)).toBe(true);
    expect(asked).toHaveLength(new Set(asked).size);
    expect(asked.length).toBeLessThan(3);
  });
});

describe("two with a stretcher on their way whom somebody comes too near to", () => {
  const STEPS = { stride: 1.4, settles: 0.2, goes: glidesOn };
  const STRAIGHT: Route = { way: new RoundedWay([{ x: 0, z: 40 }, { x: 0, z: 0 }], 2), from: APART, waitsAt: null, aside: 0, setDown: ON_THE_GROUND, takesUp: false, levelFrom: 0 };
  const SECONDS = 2;
  /** They have gone for a while; then somebody walks who `is` there so many seconds later, beside where the one behind is now. */
  function met(is: (seconds: number, rear: { readonly z: number }) => { readonly x: number; readonly z: number }) {
    const carrying = new Carrying({ id: "c", isDead: true }, { front: "f", rear: "r" }, STRAIGHT, { front: STEPS, rear: STEPS });
    for (let look = 0; look < SECONDS * LOOKS; look += 1) carrying.pass(1 / LOOKS);
    const comer = { place: { isReady: true }, carrying, doing: "carried" } as unknown as Homecomer;
    const behind = carrying.stanceOf("r")!;
    const asked: (readonly Track[])[] = [];
    const goings = {
      takesAhead: (looks: number) => [takesAlong(Array.from({ length: looks }, (_, look) => is(look / LOOKS, behind)), roundRoom(0.3, 1.8))],
      cannotGiveWay: (tracks: readonly Track[]) => asked.push(tracks),
      standsInTheWay: () => undefined,
      giveWayTo: () => undefined,
    } as unknown as Goings;
    const rightOfWay = new RightOfWay(new Comers(), { routeOf: () => STRAIGHT } as unknown as StretcherWays, goings, () => false);
    const looksOut = () => {
      rightOfWay.pass(1);
      rightOfWay.lookOut(comer, carrying, 0);
    };
    looksOut();
    return { carrying, asked, looksOut };
  }

  it("go on at their pace before whoever walks right behind them a little faster, and have them go otherwise, asked but once", () => {
    const { carrying, asked, looksOut } = met((seconds, { z }) => ({ x: 0, z: z + 1.3 - seconds * 1.7 }));
    expect(carrying.isYielding).toBe(false);
    expect(carrying.pace).toBe(1);
    expect(asked).toHaveLength(1);
    looksOut();
    expect(asked).toHaveLength(1);
  });

  it("stop for whoever crosses right before them, and ask nothing of them", () => {
    const { carrying, asked } = met((seconds, { z }) => ({ x: seconds < 3.9 ? 0.3 - seconds * 0.2 : -4, z: z - APART - 1.6 }));
    expect(carrying.isYielding).toBe(true);
    expect(asked).toEqual([]);
  });

  it("go on as they were where nobody comes near", () => {
    const { carrying, asked } = met(() => ({ x: 5, z: 0 }));
    expect([carrying.isYielding, carrying.pace, asked.length]).toEqual([false, 1, 0]);
  });
});
