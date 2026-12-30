import { VILLAGERS } from "../../../src/themes/lootingHell/villagers";
import { DRESSED_MODELS } from "../../../src/themes/lootingHell/figures/dressedModels";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";

/** Dressed figures that never leave the camp: villagers, and whoever is put to bed there by mistake. */
const AT_HOME: ReadonlySet<string | undefined> = new Set([...VILLAGERS.keys(), LOOTING_HELL.mixUp?.patient.figure]);

/** Every dressed figure that some battle fields. */
export const DRESSED_FIGHTERS: readonly string[] = Object.keys(DRESSED_MODELS.smooth).filter((id) => !AT_HOME.has(id));
