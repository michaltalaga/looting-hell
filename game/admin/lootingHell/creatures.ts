import { DRESSED_MODELS } from "../../src/themes/trialBattle/dressedModels.ts";
import { TRIAL_BANDS } from "../../src/themes/trialBattle/trialBands.ts";
import { givenModels } from "./givenModels.ts";

/**
 * The figures no wardrobe dresses, each sculpted whole by scripts: hell's creatures, and the others the
 * trial battle fields. The game's code lists them, so a new one it fields shows here by itself.
 */
export const CREATURES = givenModels({
  id: "creatures",
  label: "Creatures",
  itemLabel: "creature",
  given: (TRIAL_BANDS[0]?.recruits ?? []).filter(({ id }) => !(id in DRESSED_MODELS.smooth)).map(({ id, name }) => ({ id, name })),
});
