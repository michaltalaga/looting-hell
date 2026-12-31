import type { FigureSource } from "../presentation/battle/figureSource";
import { FIGURE_BUILDS, HELD_AS, WHOLE_FOR_PIXELS } from "./theme";

/** Everybody who may hold a weapon, the dressed ones last, as theirs are the game's own. */
const HOLDERS: readonly string[] = [...Object.keys(WHOLE_FOR_PIXELS), ...FIGURE_BUILDS.keys()];

/** The model that these figures hold of a weapon, or have of their own, as jaws are, by the weapon's id; null for one nobody is made with. A weapon that the content has nothing on, as the trial battle's, is held as the part of its own name. */
export function weaponModels(figures: FigureSource): (weaponId: string) => string | null {
  const models = HOLDERS.flatMap((id) => {
    const figure = figures(id);
    return figure ? [...(figure.ownWeapons ?? []), ...figure.held.map(({ model }) => model)] : [];
  });
  const byPart = new Map(models.map((model) => [partOf(model), model]));
  return (weaponId) => byPart.get(HELD_AS.get(weaponId) ?? weaponId) ?? null;
}

/** The part a model is of, which its file is named for. */
export const partOf = (model: string): string => model.replace(/^.*\//, "").replace(/\.glb$/, "");
