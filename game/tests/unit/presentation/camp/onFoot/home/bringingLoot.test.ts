import { beforeEach, describe, expect, it } from "vitest";
import type { ClientModel } from "../../../../../../src/application/view/haulModel";
import type { CampMoment } from "../../../../../../src/presentation/camp/campMoments";
import { CampBearers } from "../../../../../../src/presentation/camp/components/bearers";
import { ClientTag } from "../../../../../../src/presentation/camp/loot/clientTag";
import { Goods } from "../../../../../../src/presentation/camp/loot/goods";
import { loadsOf } from "../../../../../../src/presentation/camp/loot/loads";
import type { ClientSeen, Find, Haul } from "../../../../../../src/presentation/camp/loot/loot";
import { PriceTag } from "../../../../../../src/presentation/camp/loot/priceTag";
import { Clock } from "../../../../../../src/presentation/camp/onFoot/going/clock";
import type { Goings } from "../../../../../../src/presentation/camp/onFoot/goings";
import type { GateStop, StopFor } from "../../../../../../src/presentation/camp/onFoot/home/gate/gateStop";
import { GATE_STOPS } from "../../../../../../src/presentation/camp/onFoot/home/gate/stops";
import type { Buyers } from "../../../../../../src/presentation/camp/onFoot/home/selling";
import { DROLLERIES } from "../../../../../../src/presentation/camp/onFoot/home/whatGoesWrong";
import type { Lies } from "../../../../../../src/presentation/camp/onFoot/home/settingDownThere";
import { SETS_DOWN } from "../../../../../../src/presentation/camp/onFoot/home/settingDownThere";
import { WalkHome } from "../../../../../../src/presentation/camp/onFoot/home/walkHome";
import { LADEN } from "../../../../../../src/presentation/camp/onFoot/rooms";
import { apart } from "../../../../../../src/presentation/camp/onFoot/wayRound";
import { standing, stays } from "../../../../../../src/presentation/camp/onFoot/walking";
import type { Placement } from "../../../../../../src/presentation/camp/road/arrangeBand";
import { CEMETERY_GATE } from "../../../../../../src/presentation/camp/road/cemetery";
import { movesIn, POSES } from "../../../../../../src/presentation/camp/road/poses";
import { besideOf } from "../../../../../../src/presentation/camp/road/ground";
import type { Standing } from "../../../../../../src/presentation/camp/road/ground";
import { layRoad } from "../../../../../../src/presentation/camp/road/roadPlan";
import type { Line } from "../../../../../../src/presentation/speech/speech";
import { onFootWorld } from "../../../../support/onFoot";
import type { OnFootWorld } from "../../../../support/onFoot";

const PLAN = layRoad([]);
const BAND = ["leader", "a", "b", "c"];
const at = (id: string, x: number): Placement => ({ id, doing: "stand", x, z: -2, turn: 0 });
/** Whoever sits at the desk of Hell's customs, asleep while nobody is to be asked anything, and what they say there. */
const OFFICER: Placement = { id: "officer", doing: "nod-off", x: -3, z: 62, turn: 66 };
const INSPECTS = { asks: "Anything?", answered: "No.", concludes: "Next." } as const;
/** Whoever speaks for the band is asked no longer than this after they have come up, and all of it is over so long after that, in seconds. */
const ASKED_SOON = 1;
const SOON_OVER = 7;
const PLACES = [...[...BAND, "client", "idler"].map((id, index) => at(id, 2 * index)), OFFICER];
/** Somebody who buys beside the road, on ground this wide, and somebody else who does further on. */
const STALL = { id: "stall", at: { x: 6, z: 30, turn: -90 }, says: { wide: 3 } } as const;
const FURTHER = { ...STALL, id: "further", at: { ...STALL.at, z: 10 } };
/** Whoever sells stands no further than this from where their things lie, and those of two of them lie no nearer to each other, in metres. */
const BEFORE_IT = 1.2;
const HEAPS_APART = 1.1;

/** Where whoever had the mission done keeps what they are given. */
const SHELF: Lies = { x: 8, z: -6, turn: 0, height: 0 };

const find = (by: string, inArms: boolean, funds = 40): Find => ({ lootId: inArms ? "painting" : "chalice", share: 1, funds, isCoin: false, by, inArms, price: new PriceTag(`${funds}`), takenTo: null });
const MODEL: ClientModel = { villagerId: "client", name: "Heyn", trade: "Fence", waits: "Waits", verdict: "Pays", isServed: true, takes: null };
const client = (more: Partial<ClientSeen> = {}): ClientSeen => ({ villagerId: "client", tag: new ClientTag(MODEL), isServed: true, takes: null, pays: [{ lootId: "gold", share: 1, funds: 60, isCoin: true, pieces: 60 }], ...more });

let world: OnFootWorld;
let goings: Goings;
let goods: Goods;
let home: WalkHome;
let buys: ReturnType<Buyers>;
/** Where the client keeps such things, and where things lie that something is to be built with, by what. */
let keeps: Lies | null;
let plots: Readonly<Record<string, Lies>>;
let isLayingToRest: boolean;
let heard: CampMoment[];
let said: Line[];
let bearers: CampBearers;
/** The drolleries there are, by id. */
let drolleries: readonly string[];

beforeEach(() => {
  [buys, keeps, isLayingToRest, heard, said, bearers, drolleries] = [[STALL], SHELF, false, [], [], new CampBearers(), []];
  plots = {};
  const clock = new Clock();
  goods = new Goods(clock, (moment) => heard.push(moment));
  world = onFootWorld(PLACES, { goesOn: (seconds) => home.pass(seconds) });
  goings = world.goings;
  home = new WalkHome({ plan: PLAN, goings, goods, clock, buyers: () => buys, hasReady: () => true, keepsAt: (whose) => (whose === "client" ? keeps : plots[whose] ?? null), windowOf: () => null, isBusy: () => false, isLayingToRest: () => isLayingToRest });
});

/** The band comes home with this. */
function bring({ finds = [], client: waits = null }: Partial<Haul>, { mourns = false, stopsFor = GATE_STOPS }: { readonly mourns?: boolean; readonly stopsFor?: readonly StopFor[] } = {}): void {
  goods.begin({ finds, client: waits }, loadsOf(finds, BAND.map((id) => ({ id, fell: false, hasMoves: true })), waits?.takes ?? null));
  home.begin({ walkers: BAND, relic: null, mourns, stops: stopsFor.flatMap((stopFor) => stopFor({ plan: PLAN, goings, goods, walkers: BAND, bearers, hasDrollery: (id) => drolleries.includes(id), speech: { say: (lines) => void said.push(...lines) }, hear: (moment) => void heard.push(moment) }) ?? []) });
}
const heardOf = (type: CampMoment["type"]) => heard.filter((moment) => moment.type === type).length;
const isGone = (id: string) => goings.stanceOf(id) === null;
const ahead = (stands: Standing, far: number) => besideOf(stands, { x: 0, out: far, turn: 0 });
const isStillOut = () => goods.stillOut.length > 0;
const armsOf = (id: string) => goods.seenWith.get(id)?.inArms ?? null;

describe("what is carried out of Hell to be sold", () => {
  it("is taken to whoever buys nearest to the gate, thrown down there and sold, by whoever has it alone, and then they go home", () => {
    buys = [FURTHER, STALL];
    bring({ finds: [find("a", true), find("a", false), find("a", false)] });
    expect(goods.gaitOf("a")).not.toEqual(goods.gaitOf("b"));
    world.until(() => goods.sales.length > 0);
    const [sale] = goods.sales;
    expect(sale!.by).toBe("a");
    expect(sale!.thrown).toHaveLength(3);
    expect(apart(sale!.at, STALL.at)).toBeLessThan(STALL.says.wide / 2);
    expect(apart(goings.stanceOf("a")!, sale!.at)).toBeLessThan(BEFORE_IT);
    expect(world.isWhereTheyBelong("a")).toBe(false);
    world.until(() => goods.isSold && !goods.isLaden("a"));
    expect([heardOf("lootThrownDown"), heardOf("lootPaid")]).toEqual([3, 3]);
    world.until(world.isEverybodyHome);
  });

  it("is sold by as many at once as have room beside each other, and the others wait for theirs", () => {
    bring({ finds: BAND.map((id) => find(id, true)) });
    const together: number[] = [];
    world.until(() => {
      const now = goods.sales.filter(({ sold }) => sold.some(({ at }) => at >= goods.now));
      together.push(now.length);
      for (const [index, one] of now.entries()) for (const other of now.slice(index + 1)) expect(apart(one.at, other.at)).toBeGreaterThan(HEAPS_APART);
      return goods.isSold;
    });
    expect(Math.max(...together)).toBeGreaterThan(1);
    expect(Math.max(...together)).toBeLessThan(BAND.length);
    expect(goods.sales.map(({ by }) => by).toSorted()).toEqual(BAND.toSorted());
    world.until(world.isEverybodyHome);
  });

  it("is thrown down where they wait once somebody has been in the way there for long, so that nobody waits for good", () => {
    // Somebody stands wherever things could be thrown down before the stall.
    goings.lend("idler", () => ({ ...STALL.at, x: STALL.at.x - 0.8, pose: POSES.stand }));
    buys = [{ ...STALL, says: { wide: 0.2 } }];
    bring({ finds: [find("a", true)] });
    world.until(() => goods.isSold);
    world.until(() => world.isWhereTheyBelong("a"));
  });

  it("isn't seen any more where nobody buys it by then", () => {
    bring({ finds: [find("a", true)] });
    buys = [];
    world.until(() => !isGone("a"));
    world.until(() => world.isWhereTheyBelong("a"));
    expect([goods.isLaden("a"), goods.isSold, goods.sales]).toEqual([false, true, []]);
  });

  it("is sold first where they have dead to bury, and then they come to the graves too", () => {
    isLayingToRest = true;
    bring({ finds: [find("a", true)] }, { mourns: true });
    world.until(() => goods.sales.length > 0);
    const isByTheGraves = (id: string) => goings.isInPlace(id) && Math.abs(goings.stanceOf(id)!.x - CEMETERY_GATE.x) < 8;
    expect(isByTheGraves("a")).toBe(false);
    world.until(() => BAND.every(isByTheGraves));
    isLayingToRest = false;
    world.until(world.isEverybodyHome);
  });

  it("is all sold and everybody home at once when nobody looks on any more, whenever that is", () => {
    for (const seconds of [0, 5, 30, 60]) {
      bring({ finds: BAND.map((id) => find(id, true)), client: client() });
      for (let now = 0; now < seconds; now += 0.1) world.pass();
      home.end();
      goods.clear();
      expect(world.isEverybodyHome()).toBe(true);
      expect([goods.isSold, goods.client, goods.seenWith.size, home.isMet]).toEqual([true, null, 0, false]);
    }
  });
});

describe("whoever had the mission done", () => {
  it("waits at the gate, hears how it went as soon as somebody stands before them, pays, takes the thing into their own arms and goes away with it, and only then does anybody go on", () => {
    bring({ client: client({ takes: { propId: "strongbox", broughtBy: "b" } }), finds: [find("a", true)] });
    expect(home.isMet).toBe(true);
    world.until(() => !isGone("client"));
    expect(goings.isInPlace("client")).toBe(true);
    expect([armsOf("b"), armsOf("client")]).toEqual(["prize", "prize"]);
    world.until(() => goods.payments.length > 0);
    expect(goods.payments[0]!.to).toBe("b");
    expect(apart(goings.stanceOf("b")!, goings.stanceOf("client")!)).toBeLessThan(1.8);
    world.until(() => goods.passed !== null);
    expect(goods.passed).toMatchObject({ from: "b", to: "client" });
    expect(goods.sales).toEqual([]);
    world.until(() => !home.isMet);
    expect([armsOf("b"), armsOf("client")]).toEqual([null, "prize"]);
    expect(heardOf("lootPaid")).toBeGreaterThan(0);
    world.until(() => goods.client === null);
    world.until(() => goods.sales.length > 0);
    world.until(world.isEverybodyHome);
  });

  it("is told how it went by somebody with nothing in their arms, and pays nothing for a mission that wasn't done", () => {
    const refused = client({ isServed: false });
    bring({ client: refused, finds: [find("leader", true)] });
    world.until(() => !home.isMet);
    expect([goods.payments, goods.passed]).toEqual([[], null]);
    // The first of the others, as the leader has their arms full.
    expect(apart(goings.stanceOf("a")!, goings.stanceOf("client")!)).toBeLessThan(1.8);
    expect(apart(goings.stanceOf("leader")!, goings.stanceOf("client")!)).toBeGreaterThan(1.8);
    world.until(world.isEverybodyHome);
  });
});

describe("what was asked for", () => {
  const PRIZE = { propId: "strongbox", broughtBy: "b" };
  /** Somebody asked for a strongbox, and has it in their arms, done with the band. */
  function given(): void {
    bring({ client: client({ takes: PRIZE }) });
    world.until(() => goods.keeper !== null);
    expect([goods.keeper, armsOf("client"), isStillOut()]).toEqual(["client", "prize", true]);
  }

  it("is carried by whoever was given it to where they keep such things and set down there, and they go home without it", () => {
    given();
    world.until(() => !isStillOut());
    const [stands, bringsIt] = [goings.stanceOf("client")!, apart(goings.stanceOf("client")!, SHELF)];
    expect(bringsIt).toBeLessThan(1);
    // With their front to it.
    expect(ahead(stands, bringsIt)).toSatisfy((spot: Standing) => apart(spot, SHELF) < 0.2);
    expect(stands.pose.loaded).toBe(false);
    expect(world.isWhereTheyBelong("client")).toBe(false);
    world.until(world.isEverybodyHome);
    expect([armsOf("client"), goods.keeper, isStillOut()]).toEqual([null, null, false]);
  });

  it("stays in their arms, in their own place, for as long as they have none to put it, and goes there once they have", () => {
    keeps = null;
    given();
    world.until(() => world.isWhereTheyBelong("client"));
    for (let seconds = 0; seconds < 30; seconds += 0.1) world.pass();
    expect([world.isWhereTheyBelong("client"), armsOf("client"), isStillOut()]).toEqual([true, "prize", true]);
    keeps = SHELF;
    world.until(() => !isStillOut());
    expect(apart(goings.stanceOf("client")!, SHELF)).toBeLessThan(1);
    world.until(() => armsOf("client") === null && world.isEverybodyHome());
  });

  it("is brought to where that place has gone meanwhile", () => {
    given();
    world.until(() => !goings.isInPlace("client"));
    keeps = { ...SHELF, x: -8 };
    world.until(() => !isStillOut());
    expect(apart(goings.stanceOf("client")!, keeps)).toBeLessThan(1);
    world.until(world.isEverybodyHome);
  });

  it("is there, and whoever wanted it home, at once when nobody looks on any more, whenever that is", () => {
    for (const isFarEnough of [() => true, () => !goings.isInPlace("client"), () => goings.stanceOf("client")!.pose.clip === SETS_DOWN[0], () => !isStillOut()]) {
      given();
      world.until(isFarEnough);
      home.end();
      goods.clear();
      expect(world.isEverybodyHome()).toBe(true);
      expect([isStillOut(), goods.keeper, goods.seenWith.size]).toEqual([false, null, 0]);
    }
  });
});

describe("what something in the camp is to be built with", () => {
  /** Where that is to be built, by its id. */
  const PLOTS: Readonly<Record<string, Lies>> = { forge: { x: -9, z: 30, turn: 20, height: 0 }, belfry: { x: 9, z: 20, turn: -20, height: 0 } };
  const forThe = (by: string, takenTo: string): Find => ({ ...find(by, true, 0), takenTo });
  beforeEach(() => {
    plots = PLOTS;
  });

  it("is carried to where that is to be and set down there, two things at once if need be, and then whoever brought it sells what else they have", () => {
    bring({ finds: [forThe("a", "forge"), find("a", false), forThe("b", "belfry"), find("c", true)] });
    expect(goods.stillOut).toEqual(["forge", "belfry"]);
    /** How far from its place whoever brought each thing stood as it came to lie there, in metres. */
    const stoodOff = new Map<string, number>();
    world.until(() => {
      for (const [whose, by] of [["forge", "a"], ["belfry", "b"]] as const) if (!goods.stillOut.includes(whose) && !stoodOff.has(whose)) stoodOff.set(whose, apart(goings.stanceOf(by)!, PLOTS[whose]!));
      return stoodOff.size === 2;
    });
    expect(Math.max(...stoodOff.values())).toBeLessThan(1);
    world.until(() => goods.isSold && world.isEverybodyHome());
    expect(new Map(goods.sales.map(({ by, thrown }) => [by, thrown.length]))).toEqual(new Map([["a", 1], ["c", 1]]));
  });

  it("is never thrown down to be sold, and is in nobody's arms any more once that is being built already", () => {
    bring({ finds: [forThe("a", "forge")] });
    world.until(() => !isGone("a"));
    plots = {};
    world.until(() => armsOf("a") === null);
    expect([goods.sales, goods.toPutAway, isStillOut()]).toEqual([[], [], false]);
    world.until(world.isEverybodyHome);
  });

  it("is brought only once the band is through at the gate", () => {
    bring({ finds: [forThe("a", "forge")], client: client() });
    world.until(() => {
      expect(goods.stillOut).toEqual(["forge"]);
      return !home.isMet;
    });
    world.until(() => !isStillOut());
    world.until(world.isEverybodyHome);
  });
});

describe("Hell's customs", () => {
  beforeEach(() => bearers.settle([{ id: OFFICER.id, components: { inspects: INSPECTS }, standing: () => OFFICER }]));

  /** They ask whether there is anything to declare, as the band brings this home, until all of that is over; what everybody was seen to do meanwhile, by their ids. */
  function inspected(brought: Partial<Haul>): ReadonlyMap<string, ReadonlySet<string>> {
    drolleries = [DROLLERIES.stopped];
    bring(brought);
    const seen = new Map<string, Set<string>>();
    world.until(() => {
      for (const id of [...BAND, OFFICER.id]) for (const clip of movesSeen(id)) seen.set(id, (seen.get(id) ?? new Set()).add(clip));
      return !home.isMet;
    });
    return seen;
  }
  const movesSeen = (id: string): readonly string[] => {
    const stance = goings.stanceOf(id);
    const besides = home.doneBesides(id)?.clip;
    return [...(stance ? movesIn(stance.pose) : []), ...(besides === undefined ? [] : [besides])];
  };

  it("ask, whoever leads says no, all others look at the sky, whatever they carry, and that is stamped, before anything is sold", () => {
    const seen = inspected({ finds: [find("a", true), find("b", false)] });
    expect(said).toEqual([{ by: OFFICER.id, words: INSPECTS.asks }, { by: "leader", words: INSPECTS.answered }, { by: OFFICER.id, words: INSPECTS.concludes }]);
    expect(heardOf("declarationStamped")).toBe(1);
    expect(BAND.filter((id) => seen.get(id)!.has("refuse"))).toEqual(["leader"]);
    expect(BAND.filter((id) => seen.get(id)!.has("look-up"))).toEqual(BAND.filter((id) => id !== "leader"));
    expect(seen.get(OFFICER.id)).toEqual(new Set(["at-desk", "stamp"]));
    expect(goods.sales).toEqual([]);
    world.until(() => goods.isSold);
    world.until(world.isEverybodyHome);
  });

  it("ask as soon as whoever leads stands before them, whoever is still on their way, and are done with it in a moment", () => {
    drolleries = [DROLLERIES.stopped];
    bring({ finds: [find("a", true)] });
    world.until(() => goings.stanceOf("leader") !== null && goings.isInPlace("leader"));
    // One of them comes no further, and nobody waits for them.
    goings.lend("c", () => ({ ...at("c", 40), pose: POSES.stand }));
    expect(world.until(() => said.length > 0)).toBeLessThan(ASKED_SOON);
    // They look at the sky all the same, wherever they are, and nobody does any more once that is noted.
    const looking = () => BAND.filter((id) => home.doneBesides(id) !== null);
    const heardIt = world.until(() => looking().includes("c"));
    expect(said).toHaveLength(1);
    const noted = world.until(() => said.length === 3);
    expect(looking()).toEqual([]);
    expect(heardIt + noted + world.until(() => !home.isMet)).toBeLessThan(SOON_OVER);
    expect(heardOf("declarationStamped")).toBe(1);
  });

  it("are spoken to by somebody with free arms, or by whoever leads, who then shakes their head over what they carry", () => {
    const freeArmed = inspected({ finds: [find("leader", true)] });
    expect(BAND.filter((id) => freeArmed.get(id)!.has("refuse"))).toEqual(["a"]);
    const laden = inspected({ finds: BAND.map((id) => find(id, true)) });
    expect(BAND.filter((id) => laden.get(id)!.has("refuse"))).toEqual(["leader"]);
    expect(laden.get("leader")).toContain(LADEN.stands.clip);
    expect(said.filter(({ words }) => words === INSPECTS.answered).map(({ by }) => by)).toEqual(["a", "leader"]);
  });

  it("come before whoever had the mission done, and stay where they are", () => {
    inspected({ client: client(), finds: [find("a", true)] });
    expect(heard.findIndex(({ type }) => type === "declarationStamped")).toBeLessThan(heard.findIndex(({ type }) => type === "lootPaid"));
    expect(heardOf("lootPaid")).toBeGreaterThan(0);
    world.until(world.isEverybodyHome);
    expect(goings.stanceOf(OFFICER.id)).toMatchObject({ x: OFFICER.x, z: OFFICER.z, pose: POSES["nod-off"] });
  });

  it("let everybody by while there is nothing of that drollery, and go on with what they were at", () => {
    bring({ finds: [find("a", true)] });
    expect(home.isMet).toBe(false);
    world.until(() => goods.isSold);
    expect([said, heardOf("declarationStamped")]).toEqual([[], 0]);
    expect(goings.stanceOf(OFFICER.id)).toMatchObject({ pose: POSES["nod-off"] });
  });
});

describe("what a band stops for at the gate", () => {
  /** A stop at which somebody waits, and which lasts so long. */
  const stopAt = (name: string, host: string, z: number, lasts: number, played: string[]): StopFor => () => {
    const spot = { x: 1.5, z, turn: -90 };
    const stop: GateStop = {
      hosts: [{ id: host, at: spot, shows: [POSES.stand] }],
      caller: null,
      round: () => BAND.map((_, index) => ({ x: -1.5, z: 58 + 2 * index, turn: 90 })),
      movesOf: () => [],
      play: (visit) => {
        played.push(name);
        return visit.performerOf(host)?.thereafter(visit.now, stays(standing(spot), lasts)) ?? visit.now;
      },
      leave: () => {
        played.push(`${name} is over`);
        goings.send(host, null);
      },
    };
    return stop;
  };

  it("is one thing after another, and those who wait there go home once theirs is over", () => {
    const played: string[] = [];
    bring({}, { stopsFor: [stopAt("first", "client", 65, 2, played), stopAt("second", "idler", 62, 3, played)] });
    world.until(() => played.includes("second"));
    expect(played).toEqual(["first", "first is over", "second"]);
    world.until(() => !home.isMet);
    world.until(world.isEverybodyHome);
  });

  it("goes on without somebody who doesn't come, but not at once", () => {
    const played: string[] = [];
    bring({}, { stopsFor: [stopAt("only", "client", 62, 1, played)] });
    world.until(() => BAND.every((id) => !isGone(id)));
    goings.lend("c", () => ({ ...at("c", 40), pose: POSES.stand }));
    const waited = world.until(() => played.length > 0);
    expect(waited).toBeGreaterThan(20);
    expect(waited).toBeLessThan(90);
  });

  it("is nothing where nothing calls for it", () => {
    bring({ finds: [find("a", true)] });
    expect(home.isMet).toBe(false);
  });
});
