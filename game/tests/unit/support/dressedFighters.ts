import { FIGURE_SETS } from "../../../src/composition/figureSets";
import { DRAWN_FIGURES } from "../../../src/composition/gameLooks";
import { MADE_LOOKS } from "../../../src/themes/lootingHell/figures/dressedLooks";
import { DRESSED_MODELS } from "../../../src/themes/lootingHell/figures/dressedModels";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { VILLAGERS } from "../../../src/themes/lootingHell/villagers";

/** The figures of each set that a look of the game draws, by its name: those of a look put away are no concern of a test, as nothing new is made for them. */
export const FIGURES_DRAWN = DRAWN_FIGURES.map((name) => [name, FIGURE_SETS[name]] as const);
/** Every dressed figure there is. */
export const DRESSED_FIGURES: readonly string[] = [...new Set(MADE_LOOKS.flatMap((look) => Object.keys(DRESSED_MODELS[look])))];
/** Dressed figures that never leave the camp: villagers, and whoever is put to bed there by mistake. */
const AT_HOME: ReadonlySet<string | undefined> = new Set([...VILLAGERS.keys(), LOOTING_HELL.mixUp?.patient.figure]);
/** Every dressed figure that some battle fields. */
export const DRESSED_FIGHTERS: readonly string[] = DRESSED_FIGURES.filter((id) => !AT_HOME.has(id));
