import { beforeEach, describe, expect, it } from "vitest";
import type { RelicHome } from "../../../../../src/application/view/viewModel";
import type { ClientModel, HaulModel, LootLineModel } from "../../../../../src/application/view/haulModel";
import { CampBearers } from "../../../../../src/presentation/camp/components/bearers";
import { Goods } from "../../../../../src/presentation/camp/loot/goods";
import { Clock } from "../../../../../src/presentation/camp/onFoot/going/clock";
import type { Buyers } from "../../../../../src/presentation/camp/onFoot/home/selling";
import type { Brought, Hands } from "../../../../../src/presentation/camp/onFoot/home/trips";
import type { Company } from "../../../../../src/presentation/camp/onFoot/home/walkHome";
import type { Placement } from "../../../../../src/presentation/camp/road/arrangeBand";
import { arrangeBand } from "../../../../../src/presentation/camp/road/arrangeBand";
import type { CampLook } from "../../../../../src/presentation/camp/road/campLook";
import { layRoad } from "../../../../../src/presentation/camp/road/roadPlan";
import { NOTHING_SEEN } from "../../../../../src/presentation/camp/road/seenBand";
import { Whereabouts } from "../../../../../src/presentation/camp/road/whereabouts";
import { CampFigures } from "../../../../../src/presentation/camp/stage/campFigures";
import { HelpersThere } from "../../../../../src/presentation/camp/stage/helpersThere";
import { Returns } from "../../../../../src/presentation/camp/stage/returns";
import { Speech } from "../../../../../src/presentation/speech/speech";
import { fighter, LOOK, quietCamp, WOMAN, YARD } from "../campFixtures";

const at = (id: string, x: number): Placement => ({ id, doing: "stand", x, z: 0, turn: 0 });
/** Everybody has a figure, and two from elsewhere lend a hand where that is needed. */
const HELPED: CampLook = { ...LOOK, figureOf: () => WOMAN, lendAHand: ["porter", "stranger"] };
const RESIDENTS = [at("porter", 9)];

/** The camp once these have come home from a battle, or lie dead there, that this team was in and won this relic in. */
function camp(alive: readonly string[], dead: readonly string[], team: readonly string[], relic: RelicHome | null = null) {
  const model = quietCamp({ buildings: [], band: alive.map((id) => fighter(id)), dead: dead.map((id) => fighter(id)), lastBattle: { id: team.join(), team, relic, haul: null } });
  return { model, band: arrangeBand(model.band.map((one) => ({ ...one, leads: false })), YARD, []), isInCamp: false };
}

let returns: Returns;
let figures: CampFigures;
let whereabouts: Whereabouts;
/** Who was brought home by whom, and who walked. */
let brought: { readonly fell: readonly Brought[]; readonly hands: Hands }[];
let companies: Company[];
let goods: Goods;
/** Whether anybody in the camp buys what is brought. */
let buys: boolean;
/** The buildings, by their ids, where what they are to be built with can be set down. */
let placesFor: readonly string[];

beforeEach(() => {
  brought = [];
  figures = new CampFigures(HELPED);
  whereabouts = new Whereabouts({ seen: { band: NOTHING_SEEN } });
  const goings = { isInPlace: () => true };
  companies = [];
  const walkHome = { bringer: null, begin: (company: Company) => void companies.push(company) };
  const homecoming = { isBusy: () => false, isCarried: () => false, keepOnly: () => undefined, bring: (fell: readonly Brought[], hands: Hands) => void brought.push({ fell, hands }) };
  goods = new Goods(new Clock(), () => undefined);
  [buys, placesFor] = [true, []];
  const buyers: Buyers = () => (buys ? [{ id: "stall", at: { x: 5, z: 40, turn: 0 }, says: { wide: 4 } }] : []);
  returns = new Returns({ plan: layRoad([]), look: HELPED, figures, goings: goings as never, homecoming: homecoming as never, walkHome: walkHome as never, goods, newcomers: { come: () => undefined }, buyers, hasPlaceFor: (id) => placesFor.includes(id), bearers: new CampBearers(), hasDrollery: () => false, speech: new Speech(), hear: () => undefined, whereabouts, still: () => false });
});

const walked = () => companies.flatMap(({ walkers }) => walkers);
const settle = (settled: ReturnType<typeof camp>) => {
  figures.dress(settled.model, RESIDENTS);
  const others = returns.callOthers(settled, RESIDENTS, []);
  returns.bringHome(settled, [...RESIDENTS, ...others.map((id) => at(id, 0))]);
  return others;
};

describe("coming home from a battle", () => {
  it("is on foot for whoever is well, and on a stretcher for whoever fell", () => {
    settle(camp(["a", "b", "stayed"], ["fell"], ["a", "b", "fell"]));
    expect(walked()).toEqual(["a", "b"]);
    expect(brought[0]!.fell).toMatchObject([{ id: "fell", grave: 0 }]);
    expect(brought[0]!.hands.inHell.toSorted()).toEqual(["a", "b"]);
    expect(brought[0]!.hands.inCamp).toEqual(["stayed", "porter"]);
  });

  it("calls others from elsewhere only where the band and the camp have too few hands", () => {
    expect(settle(camp(["a", "b"], ["fell"], ["a", "b", "fell"]))).toEqual([]);
    expect(settle(camp([], ["fell"], ["fell"]))).toEqual(["stranger"]);
  });

  it("is over once the player has seen it", () => {
    const settled = camp(["a", "b"], ["fell"], ["a", "b", "fell"]);
    settle(settled);
    returns.areSeen();
    settle(settled);
    expect(walked()).toEqual(["a", "b"]);
    expect(brought.at(-1)!.fell).toEqual([]);
  });

  it("is only for those who went: whoever was dead before lies in their grave already", () => {
    settle(camp(["a", "b"], ["long dead", "fell"], ["a", "fell"]));
    expect(walked()).toEqual(["a"]);
    expect(brought[0]!.fell.map(({ id }) => id)).toEqual(["fell"]);
  });

  it("is with the relic they won, brought by whoever wanted it, who carries nobody meanwhile", () => {
    const relic = { lootId: "toe", bearerId: "porter" };
    settle(camp(["a", "b"], ["fell"], ["a", "b", "fell"], relic));
    expect(companies).toEqual([{ walkers: ["a", "b"], relic, mourns: true, stops: [] }]);
    expect(brought[0]!.hands.inCamp).not.toContain("porter");
    // The player has seen that by now.
    returns.areSeen();
    settle(camp(["a", "b"], ["fell"], ["a", "b", "fell"], relic));
    expect(companies).toHaveLength(1);
  });

  it("is without a relic whose bearer isn't there", () => {
    settle(camp(["a", "b"], [], ["a", "b"], { lootId: "toe", bearerId: "gone" }));
    expect(companies).toEqual([{ walkers: ["a", "b"], relic: null, mourns: false, stops: [] }]);
  });

  it("is to the graves only if somebody has died: the wounded go to bed", () => {
    const { model, ...rest } = camp(["a", "hurt"], [], ["a", "hurt"]);
    const band = model.band.map((one) => ({ ...one, recovering: one.id === "hurt" }));
    settle({ ...rest, model: { ...model, band }, band: arrangeBand(band.map((one) => ({ ...one, leads: false })), YARD, []) });
    expect(brought[0]!.fell.map(({ id }) => id)).toEqual(["hurt"]);
    expect(companies).toEqual([{ walkers: ["a"], relic: null, mourns: false, stops: [] }]);
  });

  it("is for nobody where it isn't known what the player saw last", () => {
    whereabouts.seen.band = null;
    settle(camp(["a", "b"], ["fell"], ["a", "b", "fell"]));
    expect([walked(), brought[0]!.fell]).toEqual([[], []]);
  });
});

describe("what comes home from a battle besides", () => {
  const line = (lootId: string, by: string | null, more: Partial<LootLineModel> = {}): LootLineModel => ({ lootId, isCoin: false, pieces: 1, by, inBothArms: false, isPay: false, isTakenHome: false, takenTo: null, name: lootId, detail: "", funds: 40, amount: "+40", ...more });
  const CLIENT: ClientModel = { villagerId: "porter", name: "Porter", trade: "porter", waits: "Waits", verdict: "Pays", isServed: true, takes: { propId: "strongbox", broughtBy: "b" } };
  const withHaul = (haul: Partial<HaulModel>, dead: readonly string[] = [], alive = ["a", "b", "c"]) => {
    const { model, ...rest } = camp(alive, dead, [...alive, ...dead]);
    return { ...rest, model: { ...model, lastBattle: { ...model.lastBattle, haul: { loot: [], client: null, currency: "gold", ...haul } } } };
  };

  it("is on whoever carried it out, who carries nobody meanwhile", () => {
    settle(withHaul({ loot: [line("painting", "a", { inBothArms: true }), line("chalice", "b", { pieces: 2 })] }, ["fell"]));
    expect(goods.loadOf("a")).toMatchObject({ inArms: 0, inPack: [] });
    expect(goods.loadOf("b")?.inPack).toHaveLength(2);
    expect(goods.isLaden("a")).toBe(true);
    expect(companies).toMatchObject([{ walkers: ["a", "b", "c"], stops: [] }]);
    expect(brought[0]!.hands.inHell).toEqual(["c"]);
  });

  it("isn't seen where nobody buys it", () => {
    buys = false;
    settle(withHaul({ loot: [line("painting", "a", { inBothArms: true })] }));
    expect([goods.loadOf("a"), goods.isLaden("a")]).toEqual([null, false]);
    expect(companies).toMatchObject([{ walkers: ["a", "b", "c"], stops: [] }]);
  });

  it("is brought to build with wherever there is a place for it, whether or not anybody buys, and isn't seen where there is none", () => {
    [buys, placesFor] = [false, ["forge"]];
    settle(withHaul({ loot: [line("cauldron", "a", { inBothArms: true, takenTo: "forge" }), line("bell", "b", { inBothArms: true, takenTo: "belfry" })] }));
    expect([goods.stillOut, goods.isLaden("a"), goods.isLaden("b")]).toEqual([["forge"], true, false]);
  });

  it("is waited for at the gate by whoever asked for it, who carries nobody meanwhile either", () => {
    settle(withHaul({ client: CLIENT }, ["fell"]));
    expect(companies[0]!.stops).toMatchObject([{ hosts: [{ id: "porter" }], caller: { id: "b" } }]);
    expect(goods.seenWith.get("b")).toMatchObject({ inArms: "prize" });
    expect(goods.client).toMatchObject({ villagerId: "porter" });
    for (const id of ["porter", "b"]) expect([...brought[0]!.hands.inHell, ...brought[0]!.hands.inCamp]).not.toContain(id);
  });

  it("is waited for by nobody where whoever asked for it doesn't live here, or nobody comes home on foot", () => {
    settle(withHaul({ client: { ...CLIENT, villagerId: "somebody else" } }));
    expect([companies[0]!.stops, goods.client]).toEqual([[], null]);
    whereabouts = new Whereabouts({ seen: { band: NOTHING_SEEN } });
    settle(withHaul({ client: CLIENT }, ["dead"], []));
    expect(goods.client).toBeNull();
  });
});

describe("who helps in a camp", () => {
  it("is whoever has that to do and can be seen, and whoever tends the wounded now", () => {
    const helpers = new HelpersThere(HELPED, figures);
    expect([helpers.priest, helpers.gravedigger, helpers.carer]).toEqual([null, null, null]);
    figures.dress({ band: [], dead: [] }, [{ id: "priest" }, { id: "undertaker" }]);
    helpers.settle([{ ...at("bonesetter", 0), doing: "tend" }]);
    expect([helpers.priest, helpers.gravedigger, helpers.carer]).toEqual(["priest", "undertaker", "bonesetter"]);
    expect([helpers.isNeededAtFunerals("priest"), helpers.isNeededAtFunerals("bonesetter")]).toEqual([true, false]);
  });
});
