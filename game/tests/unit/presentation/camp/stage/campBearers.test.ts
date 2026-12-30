import { expect, it, onTestFinished } from "vitest";
import type { Components } from "../../../../../src/presentation/camp/components/components";
import { campStageOf } from "../../../support/campStages";
import { sceneOfModels } from "../../../support/sceneOfModels";
import { PLAYED_WARBANDS } from "../../../support/warbands";
import { building, quietCamp } from "../campFixtures";

const DISTRACTS: Components = { distracts: { from: 5 } };

it("knows who and what has components in a camp as soon as it is settled, before anything goes on there", () => {
  for (const { id: warbandId } of PLAYED_WARBANDS) {
    const { stage, improvements } = campStageOf(warbandId, sceneOfModels(onTestFinished), {
      changed: (usual) => ({
        lifeAt: (id) => ({ ...usual.lifeAt(id), components: DISTRACTS }),
        villager: (id) => {
          const villager = usual.villager(id);
          return villager && { ...villager, components: DISTRACTS };
        },
      }),
    });
    const [first] = improvements;
    if (!first) throw new Error("Nothing to build");
    const camp = quietCamp({ band: [], buildings: [building(first.id, 1)] });
    stage.build(camp.buildings);
    stage.settle(camp, true);
    const found = stage.bearers.with("distracts");
    expect(found.map(({ id }) => id)).toEqual(expect.arrayContaining([first.id, ...stage.places.map(({ id }) => id)]));
    for (const { id, ground } of stage.places) expect(found.find((one) => one.id === id)?.at).toMatchObject({ x: ground.x, z: ground.z });
  }
});
