import { hasOwnGrave } from "../road/cemetery";
import { placeByGrave } from "../road/arrangeVillagers";
import type { VillagersPlaces } from "../road/arrangeVillagers";
import type { CampLook } from "../road/campLook";
import type { Standing } from "../road/ground";
import { isThereWith, namedSpots } from "../road/sceneryNow";
import type { Bearer } from "./bearers";
import type { Components } from "./components";

/** All that a camp has in its places now, and who lies in its graves, by id, in the order they died. */
export interface ThingsThere extends Pick<VillagersPlaces, "buildings" | "cemetery" | "drolleries"> {
  readonly dead?: readonly string[];
}

/** What stands in a camp now, or is a mere place there, and has components: things, buildings as they are, and graves. */
export function thingsWithComponents({ gathering, roadside, cemeteryLife }: Pick<CampLook, "gathering" | "roadside" | "cemeteryLife">, { buildings, cemetery, drolleries, dead = [] }: ThingsThere): readonly Bearer[] {
  return [
    ...namedSpots({ gathering, roadside }).filter(([, spot]) => isThereWith(spot, drolleries)).flatMap(([name, spot]) => bearing(name, spot.components, spot, { scale: spot.scale })),
    ...buildings.flatMap(({ plot, level, life }) => bearing(plot.id, life.components, plot, { scale: plot.scale, level })),
    ...cemetery.graves.flatMap((grave, index) => (hasOwnGrave(index) ? bearing(`grave ${index}`, cemeteryLife.graves, grave, { whose: dead[index], placeBeside: (place) => placeByGrave(place, grave, cemetery.walls) }) : [])),
  ];
}

/** Those of these villagers who have components, wherever they are by then. */
export const villagersWithComponents = ({ villager }: Pick<CampLook, "villager">, ids: readonly string[], standingOf: (id: string) => Standing | null): readonly Bearer[] =>
  ids.flatMap((id) => {
    const components = villager(id)?.components;
    return components ? [{ id, components, standing: () => standingOf(id) }] : [];
  });

const bearing = (id: string, components: Components | undefined, at: Standing, more: Pick<Bearer, "scale" | "level" | "whose" | "placeBeside"> = {}): readonly Bearer[] => (components ? [{ id, components, standing: () => at, ...more }] : []);
