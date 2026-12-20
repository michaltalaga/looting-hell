import type { ArtStyle } from "./babylon/artStyle";
import { AS_MADE } from "./babylon/artStyle";

/** Where the styles' files are served from, beside the page: a folder per style, with its textures and its picture. */
export const STYLE_FOLDER = "textures/styles";
/** The setting that keeps the battlefield's look chosen last, for every battle; `?look=` in the address asks for one. */
export const BATTLEFIELD_LOOK_SETTING = "skirmish-look";

/** Each texture a style makes, and the materials that wear it: the stump's raw flesh wears skin, and every kind of wood the wood. */
const WORN_BY: Readonly<Record<string, readonly string[]>> = {
  skin: ["skin", "flesh"],
  linen: ["linen"],
  wool: ["wool"],
  leather: ["leather"],
  iron: ["iron"],
  plaster: ["plaster"],
  stone: ["stone"],
  wood: ["wood", "timber", "dark_wood"],
  roof: ["roof"],
  cobble: ["road"],
  earth: ["ground"],
};

/** How a style draws light and edges: steps of light (0 for smooth) and the outline's width in metres (0 for none). */
interface Drawing {
  readonly lightSteps: number;
  readonly outline: number;
}

/** A style whose textures and picture are in its own folder, all made from the same picture's look. */
function styleIn(id: string, name: string, drawing: Drawing): ArtStyle {
  const folder = `${STYLE_FOLDER}/${id}`;
  const textures = Object.fromEntries(Object.entries(WORN_BY).flatMap(([texture, materials]) => materials.map((material) => [material, `${folder}/${texture}.jpg`])));
  return { id, name, picture: `${folder}/picture.jpg`, textures, ...drawing };
}

/**
 * The looks to try on the battlefield, until one is chosen: each from a warband picture rated 4 or 5 for the game,
 * its textures made by FLUX in that picture's style (`public/textures/styles/sources.json`).
 */
export const ART_STYLES: readonly ArtStyle[] = [
  AS_MADE,
  styleIn("painted-game", "Hand-painted game", { lightSteps: 0, outline: 0 }),
  styleIn("chunky-painted", "Chunky painted", { lightSteps: 4, outline: 0 }),
  styleIn("cel-shaded", "Cel-shaded", { lightSteps: 2, outline: 0.02 }),
  styleIn("ligne-claire", "Ligne claire", { lightSteps: 2, outline: 0.012 }),
  styleIn("gouache-ink", "Gouache and ink", { lightSteps: 3, outline: 0.015 }),
];

/** The style to start in: the one the address asks for, else the one last chosen, else the first. */
export function startingStyle(styles: readonly ArtStyle[], requested: string | null, remembered: string | null): ArtStyle {
  const first = styles[0];
  if (!first) throw new Error("There are no art styles to choose from");
  return styles.find((style) => style.id === requested) ?? styles.find((style) => style.id === remembered) ?? first;
}
