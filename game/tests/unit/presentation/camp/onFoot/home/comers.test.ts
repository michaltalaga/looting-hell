import { describe, expect, it } from "vitest";
import type { Homecomer } from "../../../../../../src/presentation/camp/onFoot/home/comers";
import { Comers } from "../../../../../../src/presentation/camp/onFoot/home/comers";
import type { Brought } from "../../../../../../src/presentation/camp/onFoot/home/trips";

const BED = { x: 0, z: 0, turn: 0 };
const comer = (brought: Brought, doing: Homecomer["doing"], bearers = { front: `${brought.id} front`, rear: `${brought.id} rear` }): Homecomer => ({ brought, bearers, lies: null, isSentFor: false, carrying: null, doing, since: 0 });
const toBed = (id: string, doing: Homecomer["doing"] = "waits") => comer({ id, bed: BED }, doing);
const toGrave = (grave: number, doing: Homecomer["doing"] = "waits") => comer({ id: `dead${grave}`, grave, marker: "cross" }, doing);

const comersOf = (filled: readonly number[], ...all: readonly Homecomer[]) => {
  const comers = new Comers({ isFilled: (grave) => filled.includes(grave) });
  comers.add(...all);
  return comers;
};

describe("those who are brought home", () => {
  it("are home once they lie in their bed, or once their grave is filled in, marked or not", () => {
    const comers = comersOf([1], toBed("a", "over"), toGrave(0, "buried"), toGrave(1, "buried"), toGrave(1, "blessed"));
    expect(comers.all.map((each) => comers.isHome(each))).toEqual([true, false, true, false]);
  });

  it("keep their bearers busy until those are done with them", () => {
    const comers = comersOf([], toBed("a", "carried"), toBed("b", "over"), toGrave(0, "buried"));
    expect(["a front", "a rear", "b front", "dead0 rear", "a"].map((id) => comers.isBusy(id))).toEqual([true, true, false, false, false]);
  });

  it("wait only for those bound for the same kind of place who go before them", () => {
    const comers = comersOf([], toBed("a"), toGrave(0), toBed("b"), toGrave(1));
    expect(comers.boundLike(comers.all[2]!, 2).map(({ brought }) => brought.id)).toEqual(["a"]);
    expect(comers.boundLike(comers.all[3]!, 3).map(({ brought }) => brought.id)).toEqual(["dead0"]);
  });
});
