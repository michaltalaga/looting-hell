import { describe, expect, it } from "vitest";
import type { Homecomer } from "../../../../../../src/presentation/camp/onFoot/home/comers";
import { Comers, isHome } from "../../../../../../src/presentation/camp/onFoot/home/comers";
import type { PlaceKind, RestingPlace } from "../../../../../../src/presentation/camp/onFoot/home/restingPlace";

const kindOf = () => ({}) as PlaceKind;
const [BEDS, GRAVES] = [kindOf(), kindOf()];
const comer = (id: string, kind: PlaceKind, doing: Homecomer["doing"], isTheirs: boolean): Homecomer => ({ brought: { id }, place: { kind, isTheirs } as RestingPlace, bearers: { front: `${id} front`, rear: `${id} rear` }, lies: null, isSentFor: false, carrying: null, doing });
const toBed = (id: string, doing: Homecomer["doing"] = "waits") => comer(id, BEDS, doing, true);
const toGrave = (id: string, doing: Homecomer["doing"] = "waits", isFilled = false) => comer(id, GRAVES, doing, isFilled);

const comersOf = (...all: readonly Homecomer[]) => {
  const comers = new Comers();
  comers.add(...all);
  return comers;
};

describe("those who are brought home", () => {
  it("are home once they lie in their bed, or once their grave is filled in, marked or not", () => {
    const all = [toBed("a", "over"), toGrave("dead0", "left"), toGrave("dead1", "left", true), toGrave("dead2", "attended", true)];
    expect(all.map(isHome)).toEqual([true, false, true, false]);
  });

  it("keep their bearers busy until those are done with them", () => {
    const comers = comersOf(toBed("a", "carried"), toBed("b", "over"), toGrave("dead0", "left"));
    expect(["a front", "a rear", "b front", "dead0 rear", "a"].map((id) => comers.isBusy(id))).toEqual([true, true, false, false, false]);
  });

  it("wait only for those bound for the same kind of place who go before them", () => {
    const comers = comersOf(toBed("a"), toGrave("dead0"), toBed("b"), toGrave("dead1"));
    expect(comers.boundLike(comers.all[2]!, 2).map(({ brought }) => brought.id)).toEqual(["a"]);
    expect(comers.boundLike(comers.all[3]!, 3).map(({ brought }) => brought.id)).toEqual(["dead0"]);
  });
});
