import type { FighterFigure } from "./fighterFigure";
import { modelName } from "./modelName";

/** The name of a figure's portrait: that of its body, and what is wrong with its face. Whatever else it lacks isn't in a portrait. */
export const portraitName = ({ body, marks = {}, injuries = [] }: FighterFigure): string => [modelName(body), ...injuries.filter((id) => marks[id]?.lostEye !== undefined)].join("-");
