import { beforeEach, describe, expect, it } from "vitest";
import { CampFigures } from "../../../../../src/presentation/camp/babylon/stage/campFigures";
import { HelpersThere } from "../../../../../src/presentation/camp/babylon/stage/helpersThere";
import { Returns } from "../../../../../src/presentation/camp/babylon/stage/returns";
import type { RelicHome } from "../../../../../src/application/view/viewModel";
import type { Company } from "../../../../../src/presentation/camp/onFoot/home/walkHome";
import type { Brought, Hands } from "../../../../../src/presentation/camp/onFoot/home/trips";
import { arrangeBand } from "../../../../../src/presentation/camp/road/arrangeBand";
import type { Placement } from "../../../../../src/presentation/camp/road/arrangeBand";
import type { CampFigure, CampLook } from "../../../../../src/presentation/camp/road/campLook";
import { NOTHING_SEEN } from "../../../../../src/presentation/camp/road/seenBand";
import { Whereabouts } from "../../../../../src/presentation/camp/road/whereabouts";
import { fighter, LOOK, quietCamp, WOMAN, YARD } from "../campFixtures";

const at = (id: string, x: number): Placement => ({ id, doing: "stand", x, z: 0, turn: 0 });
/** Everybody has a figure, and two from elsewhere lend a hand where that is needed. */
const HELPED: CampLook = { ...LOOK, figureOf: () => WOMAN, lendAHand: ["porter", "stranger"] };
const RESIDENTS = [at("porter", 9)];

/** The camp once these have come home from a battle, or lie dead there, that this team was in and won this relic in. */
function camp(alive: readonly string[], dead: readonly string[], team: readonly string[], relic: RelicHome | null = null) {
  const model = quietCamp({ buildings: [], band: alive.map((id) => fighter(id)), dead: dead.map((id) => fighter(id)), lastBattle: { id: team.join(), team, relic } });
  return { model, band: arrangeBand(model.band.map((one) => ({ ...one, leads: false })), YARD, []), isInCamp: false };
}

let returns: Returns;
let figures: CampFigures;
let whereabouts: Whereabouts;
/** Who was brought home by whom, and who walked. */
let brought: { readonly fell: readonly Brought[]; readonly hands: Hands }[];
let companies: Company[];

beforeEach(() => {
  brought = [];
  figures = new CampFigures(HELPED);
  whereabouts = new Whereabouts({ seen: { band: NOTHING_SEEN } });
  const goings = { isInPlace: () => true };
  companies = [];
  const walkHome = { bringer: null, begin: (company: Company) => void companies.push(company) };
  const homecoming = { isBusy: () => false, isCarried: () => false, keepOnly: () => undefined, bring: (fell: readonly Brought[], hands: Hands) => void brought.push({ fell, hands }) };
  returns = new Returns({ look: HELPED, figures, goings: goings as never, homecoming: homecoming as never, walkHome: walkHome as never, whereabouts, still: () => false });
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
    expect(companies).toEqual([{ walkers: ["a", "b"], relic, mourns: true }]);
    expect(brought[0]!.hands.inCamp).not.toContain("porter");
    // The player has seen that by now.
    returns.areSeen();
    settle(camp(["a", "b"], ["fell"], ["a", "b", "fell"], relic));
    expect(companies).toHaveLength(1);
  });

  it("is without a relic whose bearer isn't there", () => {
    settle(camp(["a", "b"], [], ["a", "b"], { lootId: "toe", bearerId: "gone" }));
    expect(companies).toEqual([{ walkers: ["a", "b"], relic: null, mourns: false }]);
  });

  it("is to the graves only if somebody has died: the wounded go to bed", () => {
    const { model, ...rest } = camp(["a", "hurt"], [], ["a", "hurt"]);
    const band = model.band.map((one) => ({ ...one, recovering: one.id === "hurt" }));
    settle({ ...rest, model: { ...model, band }, band: arrangeBand(band.map((one) => ({ ...one, leads: false })), YARD, []) });
    expect(brought[0]!.fell.map(({ id }) => id)).toEqual(["hurt"]);
    expect(companies).toEqual([{ walkers: ["a"], relic: null, mourns: false }]);
  });

  it("is for nobody where it isn't known what the player saw last", () => {
    whereabouts.seen.band = null;
    settle(camp(["a", "b"], ["fell"], ["a", "b", "fell"]));
    expect([walked(), brought[0]!.fell]).toEqual([[], []]);
  });
});

describe("whoever brings a relic home", () => {
  it("is drawn with it in both arms, its front to them, and nobody else is", () => {
    const [porter, stranger] = ["porter", "stranger"].map((id) => () => figures.of(id)!) as [() => CampFigure, () => CampFigure];
    figures.dress({ band: [], dead: [] }, RESIDENTS);
    const [before, other] = [porter(), stranger()];
    figures.bring({ id: "porter", model: "/toe-on-cushion.glb" });
    const laden = porter();
    expect(laden.held.at(-1)).toMatchObject({ model: "/toe-on-cushion.glb", fitted: "hugged", turned: true });
    // One and the same, as what is measured on it is kept for it.
    expect(porter()).toBe(laden);
    expect(stranger()).toBe(other);
    figures.bring(null);
    expect(porter()).toBe(before);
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
