import type { CampLook, Likeness } from "./road/campLook";

/** The name of a fighter's picture, which says what is seen of what is wrong with them, or null for one with no figure. */
export function fighterPictureName(look: CampLook, fighter: Likeness, wounded: boolean): string | null {
  const figure = look.figureOf(fighter);
  return figure && [nameOf(figure.body), ...(figure.injuries ?? []), ...(wounded ? ["wounded"] : [])].join("-");
}

/** The name of a relic's picture, or null for loot with no model. */
export function relicPictureName(look: CampLook, lootId: string): string | null {
  const model = look.lootModel(lootId);
  return model && nameOf(model);
}

/** Where the model is among the site's models, without its ending. */
const nameOf = (model: string): string => model.replace(/^models\//, "").replace(/\.glb$/, "");
