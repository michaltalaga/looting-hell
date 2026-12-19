import type { Theme } from "../../../src/domain/model/theme.ts";
import type { CampBuildings } from "./campDesign.ts";

/** Every warband's camp has the theme's buildings, as long as the theme's rules give all warbands one home. */
export function themeCampBuildings(theme: Theme): CampBuildings {
  const buildings = theme.home.improvements.map((improvement) => ({ id: improvement.id, name: improvement.name, kindName: improvement.kindName }));
  return () => buildings;
}
