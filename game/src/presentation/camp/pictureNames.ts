import type { SceneBuilding } from "./campScene";
import { modelOfBuilding } from "./campScene";
import type { CampLook } from "./road/campLook";

/** The name of a building's picture: things drawn as the same model share one. */
export function buildingPictureName(look: CampLook, building: Pick<SceneBuilding, "id" | "level" | "status">): string {
  return nameOf(modelOfBuilding(look, building));
}

/** The name of a fighter's picture, whole or wounded, or null for one with no figure. */
export function fighterPictureName(look: CampLook, recruitId: string, wounded: boolean): string | null {
  const figure = look.figureOf(recruitId);
  return figure && `${nameOf(figure.body)}${wounded ? "-wounded" : ""}`;
}

/** Where the model is among the site's models, without its ending. */
const nameOf = (model: string): string => model.replace(/^models\//, "").replace(/\.glb$/, "");
