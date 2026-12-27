import { describe, expect, it } from "vitest";
import { Errands } from "../../../../../../src/presentation/camp/onFoot/going/errands";

const OWN = { id: "a", doing: "sit" as const, x: 1, z: 2, turn: 0 };
const ERRAND = { doing: "dig" as const, x: 8, z: 9, turn: 90 };

function errands() {
  const all = new Errands();
  all.settle([OWN]);
  return all;
}

describe("where somebody is to be", () => {
  it("is where they belong, but for as long as they are sent elsewhere", () => {
    const all = errands();
    expect(all.send(OWN, ERRAND)).toMatchObject(ERRAND);
    expect([all.isElsewhere("a"), all.boundOf(OWN).x, all.ownPlaceOf("a")?.x]).toEqual([true, ERRAND.x, OWN.x]);
    all.send(OWN, null);
    expect([all.isElsewhere("a"), all.boundOf(OWN).x]).toEqual([false, OWN.x]);
  });

  it("stays elsewhere for whoever is sent there as everybody else is given another place", () => {
    const all = errands();
    all.send(OWN, ERRAND);
    all.settle([{ ...OWN, x: 4 }]);
    expect([all.ownPlaceOf("a")?.x, all.boundOf(all.ownPlaceOf("a")!).x]).toEqual([4, ERRAND.x]);
  });

  it("is on the ground for whoever belongs up a ladder but is sent to do something else", () => {
    const up = { x: 0, z: 0, turn: 0, rungs: 9, scale: 1 };
    expect(errands().send({ ...OWN, up }, ERRAND).up).toBeUndefined();
  });

  it("is right beside the spot where there was no room on it, and only for whoever is elsewhere", () => {
    const all = errands();
    const beside = { ...OWN, ...ERRAND, x: 8.3 };
    all.foundPlace(beside);
    expect(all.isElsewhere("a")).toBe(false);
    all.send(OWN, ERRAND);
    all.foundPlace(beside);
    expect(all.boundOf(OWN).x).toBe(beside.x);
  });
});
