import { describe, expect, it } from "vitest";
import type { CampLook } from "../../../../src/presentation/camp/road/campLook";
import { lookIn } from "../../../../src/presentation/camp/road/lookIn";
import { layRoad } from "../../../../src/presentation/camp/road/roadPlan";
import { allScenery } from "../../../../src/presentation/camp/road/sceneryNow";
import { BEFORE_ANY_CAMP, CAMP_PLACES } from "../../support/campPlaces";
import { FIRST_STOCK, LOOK, PLANKS, STOCK } from "./campFixtures";

const BUILDINGS = [{ id: "smithy", heals: false }, { id: "healer", heals: true }];
const [byTheGate, onItsWay, byTheStream] = CAMP_PLACES.map((place) => layRoad(BUILDINGS, place));
if (!byTheGate || !onItsWay || !byTheStream) throw new Error("Too few places");
const here = ({ x, z }: { readonly x: number; readonly z: number }, turn = 0) => ({ x, z, turn });

/** The made-up camp with some of it only from a later place on, and things along the road. */
const GROWING: CampLook = {
  ...LOOK,
  gathering: {
    ...LOOK.gathering,
    scenery: [{ model: "fire", ...here({ x: 1, z: 2 }) }, { model: "table", ...here({ x: 3, z: 0 }), since: 1 }, { model: "stocks", ...here({ x: -4, z: 0 }), since: 2 }],
    villagers: [
      { villager: "stray", ...here({ x: 5, z: 1 }), doing: "doze", round: [{ ...here({ x: 6, z: 2 }), doing: "sniff", up: { ...here({ x: 7, z: 2 }), rungs: 3, scale: 1 } }] },
      { villager: "porter", ...here({ x: 2, z: 2 }), doing: "stand", since: 1 },
    ],
  },
  roadside: [
    { model: "gallows", ...here({ x: 9, z: onItsWay.gathers.z + 1 }) },
    { model: "rock", ...here(byTheGate.plots.find(({ id }) => id === "smithy") ?? { x: 0, z: 0 }) },
    { model: "missions", ...here({ x: -8, z: 65 }), planks: PLANKS },
    { model: "hut", ...here({ x: -27, z: 8 }), since: 2 },
  ],
};
const modelsIn = (look: CampLook) => allScenery(look).map(({ model }) => model);

describe("what a camp is made of where it stands", () => {
  it("goes along with the camp, everybody and everything round its middle as far from there as ever", () => {
    const { gathers } = byTheGate;
    const { gathering } = lookIn(GROWING, byTheGate);
    expect(gathering.middle).toEqual(gathers);
    expect(gathering.scenery[0]).toMatchObject({ x: 1 + gathers.x, z: 2 + gathers.z });
    const shifted = ({ x, z }: { readonly x: number; readonly z: number }) => ({ x: x + gathers.x, z: z + gathers.z });
    for (const part of ["lamp", "leader", "hire"] as const) expect(gathering[part]).toMatchObject(shifted(LOOK.gathering[part]));
    for (const part of ["seats", "beds", "moreBeds"] as const) expect(gathering[part]).toMatchObject(LOOK.gathering[part].map(shifted));
    expect(Object.keys(gathering.groups)).toEqual(Object.keys(LOOK.gathering.groups));
    expect(gathering.villagers[0]?.round?.[0]).toMatchObject({ ...shifted({ x: 6, z: 2 }), up: { ...shifted({ x: 7, z: 2 }), rungs: 3 } });
  });

  it("has more in it the further it has come, and is whole by the stream", () => {
    expect(modelsIn(lookIn(GROWING, byTheGate))).toEqual(["fire", "gallows", "missions"]);
    expect(lookIn(GROWING, byTheGate).gathering.villagers.map(({ villager }) => villager)).toEqual(["stray"]);
    expect(modelsIn(lookIn(GROWING, byTheStream))).toEqual(["fire", "table", "stocks", "gallows", "missions", "hut"]);
    expect(lookIn(LOOK, byTheStream)).toEqual({ ...LOOK, gathering: { ...LOOK.gathering, middle: { x: 0, z: 0 } } });
  });

  it("leaves out what stands along the road where the camp or a building has come to stand", () => {
    expect(modelsIn(lookIn(GROWING, onItsWay))).toEqual(["fire", "table", "missions"]);
    expect(modelsIn(lookIn(GROWING, layRoad([], CAMP_PLACES[2] ?? null)))).toContain("rock");
  });

  it("is only the band and what stands along the road while nobody has turned up, right before the gate", () => {
    const before = layRoad([], BEFORE_ANY_CAMP);
    const { gathering, roadside } = lookIn(GROWING, before);
    expect(before.gathers.z).toBeGreaterThan(byTheGate.gathers.z + 10);
    expect(gathering).toMatchObject({ id: "before", middle: before.gathers, villagers: [] });
    expect(gathering.seats).toMatchObject(LOOK.beforeCamp.seats.map(({ x, z }) => ({ x: x + before.gathers.x, z: z + before.gathers.z })));
    // What stands right before the gate does so among the band, as nobody has made room for a camp there.
    expect(roadside.map((thing) => ("model" in thing ? thing.model : ""))).toEqual(["gallows", "rock", "missions"]);
  });

  it("has what marks graves stand ready by the first ones until there is a cemetery", () => {
    expect([byTheGate, onItsWay, byTheStream].map((plan) => lookIn(LOOK, plan).cemeteryLife.stock)).toEqual([FIRST_STOCK, FIRST_STOCK, STOCK]);
  });
});
