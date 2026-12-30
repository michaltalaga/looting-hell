import { hasOwnGrave } from "../road/cemetery";
import type { VillagersPlaces } from "../road/arrangeVillagers";
import type { CampLook } from "../road/campLook";
import type { Standing } from "../road/ground";
import { isThereWith, namedSpots } from "../road/sceneryNow";
import type { Bearer } from "./bearers";
import type { Components } from "./components";

/** What stands in a camp now, or is a mere place there, and has components: things, buildings as they are, and graves. */
export function thingsWithComponents({ gathering, roadside, cemeteryLife }: Pick<CampLook, "gathering" | "roadside" | "cemeteryLife">, { buildings, cemetery, drolleries }: Pick<VillagersPlaces, "buildings" | "cemetery" | "drolleries">): readonly Bearer[] {
  return [
    ...namedSpots({ gathering, roadside }).filter(([, spot]) => isThereWith(spot, drolleries)).flatMap(([name, spot]) => bearing(name, spot.components, spot, { scale: spot.scale })),
    ...buildings.flatMap(({ plot, level, life }) => bearing(plot.id, life.components, plot, { scale: plot.scale, level })),
    ...cemetery.graves.flatMap((grave, index) => (hasOwnGrave(index) ? bearing(`grave ${index}`, cemeteryLife.graves, grave) : [])),
  ];
}

/** Those of these villagers who have components, wherever they are by then. */
export const villagersWithComponents = ({ villager }: Pick<CampLook, "villager">, ids: readonly string[], standingOf: (id: string) => Standing | null): readonly Bearer[] =>
  ids.flatMap((id) => {
    const components = villager(id)?.components;
    return components ? [{ id, components, standing: () => standingOf(id) }] : [];
  });

const bearing = (id: string, components: Components | undefined, at: Standing, more: Pick<Bearer, "scale" | "level"> = {}): readonly Bearer[] => (components ? [{ id, components, standing: () => at, ...more }] : []);
