import type { LivelyPlace, Placement } from "./arrangeBand";
import type { CampLook } from "./campLook";
import { CEMETERY_GATE } from "./cemetery";
import type { Cemetery } from "./cemetery";
import { isThere } from "./gathering";
import type { Keeper } from "./gathering";
import { besideOf } from "./ground";
import type { Standing } from "./ground";

/** Where villagers belong: in the places of the camp that have some, at the buildings that stand, in the cemetery as it is, and by whoever lies wounded. */
export interface VillagersPlaces {
  readonly buildings: readonly LivelyPlace[];
  readonly cemetery: Pick<Cemetery, "graves" | "open">;
  readonly bedside: Standing | null;
}

/** Has every villager at what they look after, where the band gathers or, if they look after the wounded and there are any, by their beds. */
export function arrangeVillagers({ gathering, cemeteryLife }: Pick<CampLook, "gathering" | "cemeteryLife">, { buildings, cemetery, bedside }: VillagersPlaces): readonly Placement[] {
  const dug = cemetery.open ?? cemetery.graves.at(-1);
  return [
    ...gathering.villagers.map(({ villager, ...place }) => ({ id: villager, ...place })),
    ...buildings.flatMap(({ plot, level, life }) => (life.keepers ?? []).filter((keeper) => isThere(keeper, level)).map((keeper) => (keeper.tends && bedside ? { ...bedside, id: keeper.villager, doing: "tend" as const } : keeps(keeper, plot, plot.scale)))),
    ...cemeteryLife.gate.map((keeper) => keeps(keeper, CEMETERY_GATE)),
    ...(dug ? cemeteryLife.graveside.map((keeper) => keeps(keeper, dug)) : []),
  ];
}

/** Who of the villagers is ever seen in a camp where these buildings may stand, by id; with none, those who are always about. */
export function villagersOf({ gathering, cemeteryLife, lifeAt }: Pick<CampLook, "gathering" | "cemeteryLife" | "lifeAt">, buildingIds: readonly string[]): readonly string[] {
  const keepers = buildingIds.flatMap((id) => lifeAt(id).keepers ?? []);
  return [...new Set([...gathering.villagers, ...cemeteryLife.gate, ...cemeteryLife.graveside, ...keepers].map(({ villager }) => villager))];
}

function keeps(keeper: Keeper, thing: Standing, scale?: number): Placement {
  return { id: keeper.villager, doing: keeper.doing, ...besideOf(thing, keeper, scale) };
}
