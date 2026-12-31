import { describe, expect, it } from "vitest";
import { roundRoom } from "../../../../../../src/presentation/battle/room/room";
import { Goings } from "../../../../../../src/presentation/camp/onFoot/goings";
import { Comers } from "../../../../../../src/presentation/camp/onFoot/home/comers";
import type { PlaceKind, RestingPlace } from "../../../../../../src/presentation/camp/onFoot/home/restingPlace";
import { StretcherWays } from "../../../../../../src/presentation/camp/onFoot/home/stretcherWays";
import type { Brought } from "../../../../../../src/presentation/camp/onFoot/home/trips";
import { Homecoming } from "../../../../../../src/presentation/camp/onFoot/homecoming";
import { wayToBed } from "../../../../../../src/presentation/camp/onFoot/routes";
import { ON_THE_GROUND } from "../../../../../../src/presentation/camp/onFoot/settingDown/onTheGround";
import { apart } from "../../../../../../src/presentation/camp/onFoot/wayRound";
import type { Placement } from "../../../../../../src/presentation/camp/road/arrangeBand";
import type { Standing } from "../../../../../../src/presentation/camp/road/ground";
import { layRoad } from "../../../../../../src/presentation/camp/road/roadPlan";
import { glides, glidesOn } from "../../../../support/glides";

const LOOK = 0.1;
const LONG = 240;
const PLAN = layRoad([]);
const at = (id: string, x: number): Placement => ({ id, doing: "stand", x, z: -2, turn: 0 });

/** Places before an altar, which neither a bed nor a grave is: whoever is brought there is prayed for as their bearers stand by, and then for a while more, one after another. */
class BeforeAltar implements PlaceKind {
  static readonly PRAYED = 3;
  static readonly LEFT = 5;
  readonly rooms = [];
  readonly told: string[] = [];
  private readonly prayers = new Map<string, number>();
  private readonly left = new Map<string, number>();
  /** Who is still carried there, the first of them first. */
  private carried: readonly string[] = [];

  private readonly spots: ReadonlyMap<string, Standing>;

  constructor(spots: ReadonlyMap<string, Standing>) {
    this.spots = spots;
  }

  get isGoingOn(): boolean {
    return false;
  }

  placeOf({ id }: Brought): RestingPlace | null {
    const spot = this.spots.get(id);
    if (!spot) return null;
    const leftFor = () => this.left.get(id) ?? 0;
    const isNext = () => this.carried[0] === id;
    return {
      kind: this,
      isForTheDead: true,
      get isReady() {
        return isNext();
      },
      setDown: ON_THE_GROUND,
      showsStretcher: true,
      keepsStretcher: false,
      wayThere: (around, before, from) => wayToBed(PLAN, spot, around, before > 0 ? before - 1 : null, from),
      hasCome: () => void this.told.push(`${id} has come`),
      isSetDown: () => void this.told.push(`${id} is down`),
      attend: (seconds) => {
        this.prayers.set(id, (this.prayers.get(id) ?? 0) + seconds);
        return this.prayers.get(id)! >= BeforeAltar.PRAYED;
      },
      get isTheirs() {
        return leftFor() > 0;
      },
      get isDone() {
        return leftFor() >= BeforeAltar.LEFT;
      },
    };
  }

  moreAreBrought(): void {
    this.told.push("more");
  }
  fewerAreBrought(): void {
    this.told.push("fewer");
  }
  see(comers: Parameters<PlaceKind["see"]>[0]): void {
    this.carried = comers.filter(({ doing }) => doing !== "left" && doing !== "over").map(({ brought }) => brought.id);
    for (const { brought: { id }, doing } of comers) if (doing === "left" && !this.left.has(id)) this.left.set(id, 0);
  }
  pass(seconds: number): void {
    for (const [id, since] of this.left) this.left.set(id, since + seconds);
  }
  end(): void {
    this.told.push("end");
  }
}

function campWith(altar: BeforeAltar) {
  const goings: Goings = new Goings({
    walker: glides,
    hasReady: () => true,
    rooms: () => roundRoom(0.25, 1.8),
    things: () => home.rooms,
  });
  const comers = new Comers();
  const home: Homecoming = new Homecoming({ goings, comers, ways: new StretcherWays(PLAN, comers, () => []), places: [altar], hasReady: () => true, isAnybodyToCome: () => false, stepsOf: () => ({ stride: 1.4, settles: 0.2, goes: glidesOn }) });
  goings.settle({ fighters: ["a", "b", "c", "d", "saint", "sinner"].map((id, index) => at(id, 2 + index)), villagers: [], beds: [] }, null);
  const until = (isSo: () => boolean) => {
    let took = 0;
    for (; !isSo(); took += LOOK) {
      if (took > LONG) throw new Error("It never was");
      home.pass(LOOK);
      goings.pass(LOOK);
    }
    return took;
  };
  return { home, until };
}

describe("a kind of place nobody was ever brought to before", () => {
  const spot = { x: -6, z: 2, turn: 0 };

  it("needs nothing but itself: whoever is bound for it is carried there, and what goes on there is its own", () => {
    const altar = new BeforeAltar(new Map([["saint", spot]]));
    const { home, until } = campWith(altar);
    home.bring([{ id: "saint" }], { inHell: ["a", "b"], inCamp: [], areReady: true });
    until(() => altar.told.includes("saint is down"));
    expect(altar.told).toEqual(["more", "saint has come", "saint is down"]);
    expect(apart(home.stanceOf("saint")!, spot)).toBeLessThan(0.05);
    expect(until(() => !home.isBusy("a"))).toBeGreaterThanOrEqual(BeforeAltar.PRAYED - LOOK);
    expect(home.isGoingOn).toBe(true);
    expect(until(() => !home.isGoingOn)).toBeGreaterThan(BeforeAltar.LEFT - 2 * LOOK);
    expect(home.litters).toEqual([]);
  });

  it("has the next one bound for it wait until it is ready for them, as it is here once the one before is there for good", () => {
    const altar = new BeforeAltar(new Map([["saint", spot], ["sinner", { ...spot, x: -4.4 }]]));
    const { home, until } = campWith(altar);
    home.bring([{ id: "saint" }, { id: "sinner" }], { inHell: ["a", "b", "c", "d"], inCamp: [], areReady: true });
    until(() => altar.told.includes("sinner has come"));
    expect(home.isBusy("a")).toBe(false);
  });

  it("is told once somebody is no longer brought, and once all is to be over", () => {
    const altar = new BeforeAltar(new Map([["saint", spot], ["sinner", spot]]));
    const { home } = campWith(altar);
    home.bring([{ id: "saint" }, { id: "sinner" }], { inHell: ["a", "b", "c", "d"], inCamp: [], areReady: true });
    home.keepOnly(({ id }) => id !== "sinner", () => true);
    home.end();
    expect(altar.told).toEqual(["more", "fewer", "end"]);
  });

  it("refuses whoever no place is known for", () => {
    const { home } = campWith(new BeforeAltar(new Map()));
    expect(() => home.bring([{ id: "saint" }], { inHell: ["a", "b"], inCamp: [], areReady: true })).toThrow();
  });
});
