import { onTestFinished } from "vitest";
import { Vector3 } from "../../../../../src/presentation/space/vector3";
import { campStageOf } from "../../../support/campStages";
import { sceneOfModels } from "../../../support/sceneOfModels";
import { building, quietCamp, relic } from "../campFixtures";

/** Relics a band may keep, more than the first Reliquary has windows for. */
export const KEPT = ["toe-of-st-servatius", "feather-of-gabriel", "arm-of-st-christopher", "coals-of-st-lawrence", "devils-ledger-page"];

/** Mad Meg's camp with its Reliquary, and what of the relics in it is to be seen. `still`: whether what is built stands there at once. */
export function reliquary(still = true) {
  const { stage, things, drawn } = campStageOf("mad-megs-mob", sceneOfModels(onTestFinished), { still: () => still });
  const { models, sites } = stage;
  const shown = () => models.names.filter((name) => name.startsWith("relic "));
  return {
    stage,
    drawn,
    shown,
    keep: async (level: number, relics: readonly string[], id = "reliquary") => {
      const buildings = [building(id, level, { relics: relics.map(relic) })];
      stage.build(buildings);
      stage.settle(quietCamp({ buildings, band: [] }), false);
      await drawn();
    },
    /** Where each relic stands, and which model it is, by what it is drawn of. */
    relics: () => shown().map((name) => ({ bounds: models.boundsOf(name)!, corners: things().get(name)!.reduce((sum, mesh) => sum + mesh.getTotalVertices(), 0) })),
    house: () => {
      const corners = sites.cornersOf("reliquary");
      return { min: corners.reduce((one, other) => Vector3.Minimize(one, other)), max: corners.reduce((one, other) => Vector3.Maximize(one, other)) };
    },
  };
}
