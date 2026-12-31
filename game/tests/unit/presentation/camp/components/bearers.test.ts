import { describe, expect, it } from "vitest";
import { apart, distanceTo } from "../../../../../src/presentation/battle/room/lines";
import type { Bearer } from "../../../../../src/presentation/camp/components/bearers";
import { bearersOf, CampBearers } from "../../../../../src/presentation/camp/components/bearers";
import { thingsWithComponents, villagersWithComponents } from "../../../../../src/presentation/camp/components/bearersInCamp";
import type { Components } from "../../../../../src/presentation/camp/components/components";
import { layCemetery } from "../../../../../src/presentation/camp/road/cemetery";
import type { CampLook, Villager } from "../../../../../src/presentation/camp/road/campLook";
import { LOOK } from "../campFixtures";

const DISTRACTS: Components = { distracts: { from: 5 } };
const PLOT = { id: "smithy", x: 10, z: 20, turn: 0, scale: 2 };
const NOTHING_THERE = { buildings: [], cemetery: layCemetery(0), drolleries: [] };
const idsOf = (found: readonly { readonly id: string }[]) => found.map(({ id }) => id);

describe("things with components", () => {
  it("are found wherever they are from: a thing that stands there, a mere place, a building or a grave", () => {
    const look = {
      ...LOOK,
      gathering: { ...LOOK.gathering, scenery: [...LOOK.gathering.scenery, { model: "camp/altar", x: 1, z: 2, turn: 0, components: DISTRACTS }] },
      roadside: [...LOOK.roadside, { x: 3, z: 40, turn: 90, components: DISTRACTS }],
      cemeteryLife: { ...LOOK.cemeteryLife, graves: DISTRACTS },
    };
    const cemetery = layCemetery(1);
    const found = bearersOf("distracts", thingsWithComponents(look, { ...NOTHING_THERE, cemetery, buildings: [{ plot: PLOT, level: 1, isWhole: true, life: { components: DISTRACTS } }] }));
    expect(found.map(({ at: { x, z } }) => ({ x, z }))).toEqual([{ x: 1, z: 2 }, { x: 3, z: 40 }, { x: 10, z: 20 }, ...cemetery.graves.map(({ x, z }) => ({ x, z }))]);
    expect(new Set(idsOf(found)).size).toBe(found.length);
    expect(bearersOf("distracts", thingsWithComponents(LOOK, { ...NOTHING_THERE, cemetery }))).toEqual([]);
  });

  it("are there only as long as the drollery they come with", () => {
    const look: CampLook = { ...LOOK, roadside: [{ x: 3, z: 40, turn: 0, during: "quarrel", components: DISTRACTS }, { x: 4, z: 40, turn: 0, unless: "quarrel", components: DISTRACTS }] };
    const placesWith = (drolleries: readonly string[]) => bearersOf("distracts", thingsWithComponents(look, { ...NOTHING_THERE, drolleries })).map(({ at }) => at.x);
    expect(placesWith([])).toEqual([4]);
    expect(placesWith(["quarrel"])).toEqual([3]);
  });

  it("say where at a building something is, as large as that is drawn, and at which of its levels", () => {
    const components: Components = { distracts: [{ from: 5, levels: [1] }, { from: 7, levels: [2], beside: { x: 1, out: 3, turn: 180 } }] };
    const foundAt = (level: number) => bearersOf("distracts", thingsWithComponents(LOOK, { ...NOTHING_THERE, buildings: [{ plot: PLOT, level, isWhole: true, life: { components } }] }));
    expect(foundAt(1).map(({ at, says }) => [at.x, at.z, says.from])).toEqual([[10, 20, 5]]);
    const [second, ...others] = foundAt(2);
    expect(others).toEqual([]);
    expect(second?.says.from).toBe(7);
    expect(second?.at.x).toBeCloseTo(12);
    expect(second?.at.z).toBeCloseTo(14);
    expect(second?.at.turn).toBe(180);
    expect(foundAt(3)).toEqual([]);
  });

  it("say of a grave who lies in it, and keep places beside it off the cemetery's fence", () => {
    const cemetery = layCemetery(6);
    const beside = { x: -1.1, out: 0.2, turn: 90 };
    const look = { ...LOOK, cemeteryLife: { ...LOOK.cemeteryLife, graves: { distracts: { from: 5, beside } } } };
    const dead = cemetery.graves.map((_, index) => `f${index}`);
    const found = bearersOf("distracts", thingsWithComponents(look, { ...NOTHING_THERE, cemetery, dead }));
    expect(found.map(({ whose }) => whose)).toEqual(dead);
    for (const [index, { at }] of found.entries()) {
      expect(apart(at, cemetery.graves[index]!)).toBeCloseTo(Math.hypot(beside.x, beside.out));
      for (const wall of cemetery.walls) expect(distanceTo(wall, at)).toBeGreaterThan(0.6);
    }
  });
});

describe("villagers with components", () => {
  it("are found where they are when a system asks, and not at all while nobody sees them", () => {
    const look: Pick<CampLook, "villager"> = { villager: (id) => LOOK.villager(id) && { ...(LOOK.villager(id) as Villager), ...(id === "porter" && { components: DISTRACTS }) } };
    let at: { x: number; z: number; turn: number } | null = { x: 1, z: 1, turn: 0 };
    const villagers = villagersWithComponents(look, ["smith", "porter"], () => at);
    expect(bearersOf("distracts", villagers)).toMatchObject([{ id: "porter", at: { x: 1, z: 1 } }]);
    at = { x: 9, z: 1, turn: 0 };
    expect(bearersOf("distracts", villagers)).toMatchObject([{ id: "porter", at: { x: 9, z: 1 } }]);
    at = null;
    expect(bearersOf("distracts", villagers)).toEqual([]);
  });
});

it("has somebody bear a component for as long as it is given, whatever the camp itself has meanwhile", () => {
  const bearer = (id: string): Bearer => ({ id, components: DISTRACTS, standing: () => ({ x: 0, z: 0, turn: 0 }) });
  const bearers = new CampBearers();
  bearers.settle([bearer("altar")]);
  const end = bearers.give(bearer("dog"));
  expect(idsOf(bearers.with("distracts"))).toEqual(["altar", "dog"]);
  bearers.settle([]);
  expect(idsOf(bearers.with("distracts"))).toEqual(["dog"]);
  end();
  expect(bearers.with("distracts")).toEqual([]);
});
