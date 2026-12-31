import { DRESSED_MODELS } from "../../src/themes/lootingHell/figures/dressedModels.ts";
import { TRIAL_BANDS } from "../../src/themes/trialBattle/trialBands.ts";
import { idOf } from "../editor/json.ts";
import { givenModels } from "./givenModels.ts";
import { BODIES, modelsOf } from "./wardrobe/bodies.ts";

/** Those made before the grim style the game has now, which only the trial battle still fields. */
const OLD_STYLE: readonly string[] = ["peasant-woman", "three-armed-man", "worm", "dog"];
const isBody = (id: string): boolean => BODIES.some((body) => body.id === id);

/**
 * The models fighters and foes are made of, a page each: those to be dressed, bare of all that is chosen where
 * they are used, then hell's creatures, sculpted whole: the same as a new fighter may start as. The game's code lists
 * them, so a new one shows here by itself.
 */
export const MODELS = givenModels({
  id: "models",
  label: "Models",
  itemLabel: "model",
  given: [
    ...modelsOf(BODIES).map(({ id, label, bodies }) => ({ id, name: label, bodies: bodies.map((body) => body.id) })),
    ...(TRIAL_BANDS[0]?.recruits ?? []).filter(({ id }) => !(id in DRESSED_MODELS.sculpted) && !isBody(id)).map(({ id, name }) => ({ id, name })),
  ],
  putAway: (model) => OLD_STYLE.includes(idOf(model)),
});
