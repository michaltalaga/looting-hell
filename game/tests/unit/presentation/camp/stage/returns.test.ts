import { beforeEach, describe, expect, it } from "vitest";
import { CampFigures } from "../../../../../src/presentation/camp/babylon/stage/campFigures";
import { HelpersThere } from "../../../../../src/presentation/camp/babylon/stage/helpersThere";
import { Returns } from "../../../../../src/presentation/camp/babylon/stage/returns";
import type { Brought, Hands } from "../../../../../src/presentation/camp/onFoot/home/trips";
import { arrangeBand } from "../../../../../src/presentation/camp/road/arrangeBand";
import type { Placement } from "../../../../../src/presentation/camp/road/arrangeBand";
import type { CampLook } from "../../../../../src/presentation/camp/road/campLook";
import { layRoad } from "../../../../../src/presentation/camp/road/roadPlan";
import { NOTHING_SEEN } from "../../../../../src/presentation/camp/road/seenBand";
import { Whereabouts } from "../../../../../src/presentation/camp/road/whereabouts";
import { fighter, LOOK, quietCamp, WOMAN, YARD } from "../campFixtures";

const at = (id: string, x: number): Placement => ({ id, doing: "stand", x, z: 0, turn: 0 });
/** Everybody has a figure, and two from elsewhere lend a hand where that is needed. */
const HELPED: CampLook = { ...LOOK, figureOf: () => WOMAN, lendAHand: ["porter", "stranger"] };
const RESIDENTS = [at("porter", 9)];

/** The camp once these have come home from a battle, or lie dead there, that this team was in. */
function camp(alive: readonly string[], dead: readonly string[], team: readonly string[]) {
  const model = quietCamp({ buildings: [], band: alive.map((id) => fighter(id)), dead: dead.map((id) => fighter(id)), lastBattle: { id: team.join(), team } });
  return { model, band: arrangeBand(model.band.map((one) => ({ ...one, leads: false })), YARD, []), isInCamp: false };
}

let returns: Returns;
let figures: CampFigures;
let whereabouts: Whereabouts;
/** Who was brought home by whom, and who walked. */
let brought: { readonly fell: readonly Brought[]; readonly hands: Hands }[];
let walked: string[];

beforeEach(() => {
  [brought, walked] = [[], []];
  figures = new CampFigures(HELPED);
  whereabouts = new Whereabouts({ seen: { band: NOTHING_SEEN } });
  const goings = { isInPlace: () => true, comeIn: (ids: readonly string[]) => void walked.push(...ids) };
  const homecoming = { isBusy: () => false, isCarried: () => false, keepOnly: () => undefined, bring: (fell: readonly Brought[], hands: Hands) => void brought.push({ fell, hands }) };
  returns = new Returns({ plan: layRoad([]), look: HELPED, figures, goings: goings as never, homecoming: homecoming as never, whereabouts, still: () => false });
});

const settle = (settled: ReturnType<typeof camp>) => {
  figures.dress(settled.model, RESIDENTS);
  const others = returns.callOthers(settled, RESIDENTS, []);
  returns.bringHome(settled, [...RESIDENTS, ...others.map((id) => at(id, 0))]);
  return others;
};

describe("coming home from a battle", () => {
  it("is on foot for whoever is well, and on a stretcher for whoever fell", () => {
    settle(camp(["a", "b", "stayed"], ["fell"], ["a", "b", "fell"]));
    expect(walked).toEqual(["a", "b"]);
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
    expect(walked).toEqual(["a", "b"]);
    expect(brought.at(-1)!.fell).toEqual([]);
  });

  it("is only for those who went: whoever was dead before lies in their grave already", () => {
    settle(camp(["a", "b"], ["long dead", "fell"], ["a", "fell"]));
    expect(walked).toEqual(["a"]);
    expect(brought[0]!.fell.map(({ id }) => id)).toEqual(["fell"]);
  });

  it("is for nobody where it isn't known what the player saw last", () => {
    whereabouts.seen.band = null;
    settle(camp(["a", "b"], ["fell"], ["a", "b", "fell"]));
    expect([walked, brought[0]!.fell]).toEqual([[], []]);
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
