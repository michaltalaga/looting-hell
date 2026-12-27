import { describe, expect, it } from "vitest";
import { arrangeBand, leastMissed } from "../../../../src/presentation/camp/road/arrangeBand";
import type { BandArrangement, CampFighter, LivelyPlace } from "../../../../src/presentation/camp/road/arrangeBand";
import type { GroundPoint } from "../../../../src/presentation/camp/road/ground";
import { layRoad } from "../../../../src/presentation/camp/road/roadPlan";
import { LOOK, YARD } from "./campFixtures";

const plan = layRoad([{ id: "smithy", heals: false }, { id: "healer", heals: true }]);
const placeOf = (id: string, level = 1): LivelyPlace => {
  const plot = plan.plots.find((candidate) => candidate.id === id);
  if (!plot) throw new Error(`No plot for ${id}`);
  return { plot, level, life: LOOK.lifeAt(id), isWhole: true };
};
const member = (id: string, more: Partial<CampFighter> = {}): CampFighter => ({ id, recruitId: "rioter", leads: false, recovering: false, owed: false, ...more });
const rioters = (count: number, from = 0) => Array.from({ length: count }, (_, index) => member(`r${from + index}`));
const LEADER = member("leader", { leads: true });
const at = (arrangement: BandArrangement, id: string) => {
  const found = arrangement.fighters.find((fighter) => fighter.id === id);
  if (!found) throw new Error(`${id} is nowhere`);
  return found;
};
const apart = (a: GroundPoint, b: GroundPoint) => Math.hypot(a.x - b.x, a.z - b.z);

describe("the band about the camp", () => {
  it("puts the leader in the middle and the others round the gathering place, company looking at one another", () => {
    const arranged = arrangeBand([LEADER, ...rioters(2)], YARD, []);
    expect(at(arranged, "leader")).toMatchObject({ x: YARD.leader.x, z: YARD.leader.z, doing: "stand" });
    expect(at(arranged, "r0")).toMatchObject({ x: -3, z: 1, doing: "talk" });
    expect(at(arranged, "r0").turn).toBeCloseTo(0);
    expect(at(arranged, "r1")).toMatchObject({ doing: "sit-talk", turn: 180 });
  });

  it("never has anybody talk to nobody", () => {
    expect(at(arrangeBand(rioters(1), YARD, []), "r0").doing).toBe("stand");
    expect(at(arrangeBand(rioters(3), YARD, []), "r2").doing).toBe("drink");
    expect(at(arrangeBand(rioters(4), YARD, []), "r2").doing).toBe("crouch");
  });

  it("leaves everybody where they were when somebody joins", () => {
    const places = [placeOf("smithy"), placeOf("healer")];
    const band = [LEADER, ...rioters(5), member("smith", { recruitId: "brute" })];
    const before = arrangeBand(band, YARD, places);
    const after = arrangeBand([...band, member("new")], YARD, places);
    for (const { id, x, z } of before.fighters) expect(at(after, id)).toMatchObject({ x, z });
  });

  it("leaves everybody else where they were when somebody dies, is hurt, gets well or comes back", () => {
    const places = [placeOf("smithy"), placeOf("healer")];
    const band = [LEADER, ...rioters(6), member("smith", { recruitId: "brute" })];
    const start = arrangeBand(band, YARD, places);
    const stay = (before: BandArrangement, after: BandArrangement, ...moved: string[]) => {
      for (const { id, x, z } of before.fighters) if (!moved.includes(id)) expect(at(after, id), id).toMatchObject({ x, z });
    };
    const without = band.filter(({ id }) => id !== "r1");
    const bereaved = arrangeBand(without, YARD, places, start);
    stay(start, bereaved, "r1");
    const { x, z } = at(start, "r1");
    expect(at(arrangeBand([...without, member("r1")], YARD, places, bereaved), "r1")).toMatchObject({ x, z });

    // The first to be hurt takes somebody along to look after them, who goes back once they are well.
    const hurt = (...ids: string[]) => band.map((fighter) => ({ ...fighter, recovering: ids.includes(fighter.id) }));
    const one = arrangeBand(hurt("r2"), YARD, places, start);
    const carer = one.fighters.find(({ doing }) => doing === "tend")?.id ?? "";
    stay(start, one, "r2", carer);
    const two = arrangeBand(hurt("r2", "r3"), YARD, places, one);
    stay(one, two, "r3", carer);
    const other = arrangeBand(hurt("r3"), YARD, places, two);
    stay(two, other, "r2", carer);
    expect(other.beds).toContainEqual(expect.objectContaining({ x: at(two, "r3").x, z: at(two, "r3").z }));
    stay(start, arrangeBand(band, YARD, places, arrangeBand(hurt("r2"), YARD, places, start)));
  });

  it("calls somebody who sat with the others away only to a place that wasn't there before", () => {
    const band = [...rioters(6), member("smith", { recruitId: "brute" }), member("mate", { recruitId: "brute" })];
    const idle = arrangeBand(band, YARD, []);
    const raised = arrangeBand(band, YARD, [placeOf("smithy")], idle);
    const doing = (arrangement: BandArrangement) => arrangement.fighters.filter((fighter) => fighter.doing === "hammer").map(({ id }) => id);
    expect(doing(raised)).toEqual(["smith"]);
    expect(doing(arrangeBand(band.filter(({ id }) => id !== "smith"), YARD, [placeOf("smithy")], raised))).toEqual([]);
  });

  it("lays the wounded in beds at the healer's, with room at the bedside for whoever tends them there", () => {
    const healer = placeOf("healer");
    const arranged = arrangeBand([LEADER, member("hurt", { recovering: true }), member("worse", { recovering: true }), member("friend")], YARD, [healer]);
    expect(arranged.beds).toHaveLength(2);
    for (const id of ["hurt", "worse"]) {
      expect(at(arranged, id).doing).toBe("lie");
      expect(apart(at(arranged, id), healer.plot)).toBeLessThan(5);
    }
    // Beside the last bed of the row: between two, they would hide whoever lies in one of them.
    const [first, second] = arranged.bedsides;
    expect(apart(first!, at(arranged, "worse"))).toBeLessThan(1.2);
    expect(apart(first!, at(arranged, "hurt"))).toBeGreaterThan(1.5);
    expect(apart(second!, at(arranged, "hurt"))).toBeLessThan(1.2);
  });

  it("lays them where the band gathers while there is no healer, and out in the open once every bed is taken", () => {
    const hurt = Array.from({ length: 5 }, (_, index) => member(`h${index}`, { recovering: true }));
    const arranged = arrangeBand(hurt, YARD, []);
    expect(arranged.beds.slice(0, 3)).toEqual([...YARD.beds, ...YARD.moreBeds]);
    expect(new Set(arranged.beds.map(({ x, z }) => `${x} ${z}`)).size).toBe(5);
    expect(arranged.fighters.every(({ doing }) => doing === "lie")).toBe(true);
  });

  it("lays none of them where the band gathers while there is a healer, only where there is room for more", () => {
    const hurt = Array.from({ length: 3 }, (_, index) => member(`h${index}`, { recovering: true }));
    const arranged = arrangeBand(hurt, YARD, [placeOf("healer")]);
    expect(arranged.beds.filter((bed) => YARD.beds.includes(bed))).toEqual([]);
    expect(arranged.beds[2]).toEqual(YARD.moreBeds[0]);
  });

  it("has one of the band look after the wounded where no healer does", () => {
    const arranged = arrangeBand([LEADER, member("hurt", { recovering: true }), member("friend")], YARD, []);
    expect(at(arranged, "friend")).toMatchObject({ ...arranged.bedsides[0], doing: "tend" });
    expect(arrangeBand([LEADER, member("friend")], YARD, []).bedsides).toEqual([]);
  });

  it("has them go from one of the wounded to the next, and never up to a bed that nobody lies in", () => {
    const hurt = ["one", "two"].map((id) => member(id, { recovering: true }));
    const { bedsides, ...arranged } = arrangeBand([LEADER, ...hurt, member("friend")], YARD, []);
    const { round, ...first } = arranged.fighters.find(({ id }) => id === "friend")!;
    const tended = [first, ...round!].filter(({ doing }) => doing === "tend");
    expect(tended.map(({ x, z }) => ({ x, z }))).toEqual(bedsides.map(({ x, z }) => ({ x, z })));
    expect(new Set(tended.map(({ x }) => x)).size).toBe(hurt.length);
    expect(arrangeBand([LEADER, member("one", { recovering: true })], YARD, [placeOf("healer")]).bedsides).toHaveLength(1);
  });

  it("keeps a bed ready at the healer's when nobody is hurt, and lays none out without one", () => {
    expect(arrangeBand([LEADER], YARD, [placeOf("healer")]).beds).toHaveLength(1);
    expect(arrangeBand([LEADER], YARD, []).beds).toHaveLength(0);
  });

  it("sends some off to the buildings that suit them, once enough stay together", () => {
    const smith = member("smith", { recruitId: "brute" });
    const smithy = placeOf("smithy");
    expect(at(arrangeBand([smith, ...rioters(3)], YARD, [smithy]), "smith").doing).toBe("talk");
    const working = arrangeBand([...rioters(5), smith], YARD, [smithy]);
    expect(at(working, "smith").doing).toBe("hammer");
    expect(apart(at(working, "smith"), smithy.plot)).toBeLessThan(3);
    // The anvil stands elsewhere once the smithy has grown.
    const grown = arrangeBand([...rioters(5), smith], YARD, [placeOf("smithy", 2)]);
    expect(apart(at(grown, "smith"), at(working, "smith"))).toBeGreaterThan(0.5);
    expect(at(arrangeBand([...rioters(5), smith], YARD, [placeOf("smithy", 0)]), "smith").doing).not.toBe("hammer");
  });

  it("has whoever is owed wages stand with folded arms, but not get up from a seat or a sickbed", () => {
    const owed = { owed: true };
    const arranged = arrangeBand([member("standing", owed), member("sitting", owed), member("hurt", { ...owed, recovering: true })], YARD, []);
    expect(at(arranged, "hurt").doing).toBe("lie");
    const seated = arrangeBand([member("standing", owed), member("sitting", owed)], YARD, []);
    expect(at(seated, "standing").doing).toBe("fold-arms");
    expect(at(seated, "sitting").doing).toBe("sit-talk");
  });

  it("finds room for a band larger than its gathering place, no two on one spot", () => {
    const arranged = arrangeBand([LEADER, ...rioters(24)], YARD, []);
    expect(arranged.fighters).toHaveLength(25);
    for (const one of arranged.fighters) for (const other of arranged.fighters) if (one !== other) expect(apart(one, other)).toBeGreaterThan(0.6);
  });

  it("misses whoever sits by a sickbed or with the others least, then those at the buildings, and the leader most", () => {
    const hurt = member("hurt", { recovering: true });
    const smith = member("smith", { recruitId: "brute" });
    const { fighters } = arrangeBand([LEADER, ...rioters(9), smith, hurt], YARD, [placeOf("smithy")]);
    const order = leastMissed(fighters.filter(({ id }) => id !== "hurt"));
    expect(order).toHaveLength(11);
    expect(order[0]!.doing).toBe("tend");
    expect(order.at(-1)!.id).toBe("leader");
    const atWork = order.slice(1, -1).map(({ spot }) => spot.of !== "seat");
    expect(atWork).toContain(true);
    expect(atWork).toEqual(atWork.toSorted((one, other) => Number(one) - Number(other)));
  });
});
