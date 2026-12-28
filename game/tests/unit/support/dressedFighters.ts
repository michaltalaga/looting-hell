import { VILLAGERS } from "../../../src/themes/lootingHell/villagers";
import { DRESSED_MODELS } from "../../../src/themes/lootingHell/figures/dressedModels";

/** Every dressed figure that some battle fields: the villagers never leave the camp. */
export const DRESSED_FIGHTERS: readonly string[] = Object.keys(DRESSED_MODELS.smooth).filter((id) => !VILLAGERS.has(id));
