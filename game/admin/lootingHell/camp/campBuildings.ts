import { homeForWarband } from "../../../src/domain/model/home.ts";
import type { Theme } from "../../../src/domain/model/theme.ts";
import type { CampBuildings } from "./campDesign.ts";

/** A warband's camp has the buildings it may build, as the game's rules give them: the shared ones and its own. */
export function themeCampBuildings(theme: Theme): CampBuildings {
  return (warbandId) => homeForWarband(theme.home, warbandId).improvements.map((improvement) => ({ id: improvement.id, name: improvement.name, kindName: improvement.kindName }));
}
