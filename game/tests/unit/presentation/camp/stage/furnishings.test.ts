import { expect, it, onTestFinished } from "vitest";
import { groundUnderfoot } from "../../../../../src/presentation/camp/road/roadLand";
import { layRoad } from "../../../../../src/presentation/camp/road/roadPlan";
import { allScenery, isThereWith } from "../../../../../src/presentation/camp/road/sceneryNow";
import type { Thing } from "../../../../../src/presentation/camp/road/thing";
import { Furnishings } from "../../../../../src/presentation/camp/stage/furnishings";
import { campStageOf } from "../../../support/campStages";
import { sceneOfModels } from "../../../support/sceneOfModels";
import { PLAYED_WARBANDS } from "../../../support/warbands";
import { LOOK, quietCamp } from "../campFixtures";

it("has a rock on a slope lie as deep in it as the ground is at its lowest under it, and any other thing stand on the ground", () => {
  const plan = layRoad([]);
  const placed = new Map<string, Thing>();
  const models = { place: (name: string, thing: Thing) => placed.set(name, thing), remove: () => undefined } as never;
  const [x, z, bedded] = [18, 50, 2];
  new Furnishings(models, plan, { ...LOOK, gathering: { ...LOOK.gathering, scenery: [] }, roadside: [{ model: "rock", x, z, turn: 0, bedded }, { model: "post", x, z, turn: 0 }] }).settle([], []);
  const [rock, post] = ["rock", "post"].map((model) => [...placed.values()].find((thing) => thing.model.includes(model))!.height) as [number, number];
  expect(post).toBe(groundUnderfoot(plan, { x, z }));
  expect(rock).toBeLessThan(post);
  expect(rock).toBeLessThanOrEqual(groundUnderfoot(plan, { x, z: z - bedded }));
});

/** Two things that have one place between them stand this near to each other, in metres. */
const SAME_PLACE = 0.5;

it("has what comes with a drollery stand there while that is there, in the place of what it stands for, with whoever belongs to it", () => {
  for (const { id: warbandId } of PLAYED_WARBANDS) {
    const { stage, cast } = campStageOf(warbandId, sceneOfModels(onTestFinished));
    const things = allScenery(stage.look);
    const passing = things.filter(({ during }) => during !== undefined);
    expect(passing.length).toBeGreaterThan(0);
    const settledWith = (drolleries: readonly string[]) => {
      stage.settle(quietCamp({ buildings: [], band: [], drolleries }), true);
      stage.update(0, 1, true);
      expect(stage.models.names.filter((name) => name.startsWith("scenery")), drolleries.join()).toHaveLength(things.filter((thing) => isThereWith(thing, drolleries)).length);
      return cast().map(({ id }) => id);
    };
    const before = settledWith([]);
    for (const { during = "", keepers = [], x, z } of passing) {
      const its = keepers.map(({ villager }) => villager);
      expect(before.filter((id) => its.includes(id)), during).toEqual([]);
      expect(settledWith([during])).toEqual(expect.arrayContaining(its));
      expect(things.filter((thing) => isThereWith(thing, [during]) && Math.hypot(thing.x - x, thing.z - z) < SAME_PLACE), during).toHaveLength(1);
      expect(settledWith([])).toEqual(before);
    }
  }
});
