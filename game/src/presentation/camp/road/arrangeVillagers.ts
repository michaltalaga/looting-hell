import { distanceTo } from "../../battle/room/lines";
import type { LivelyPlace, Placement } from "./arrangeBand";
import type { CampLook } from "./campLook";
import { CEMETERY_GATE, hasOwnGrave } from "./cemetery";
import type { Cemetery } from "./cemetery";
import { isThere } from "./gathering";
import type { Keeper } from "./gathering";
import { besideOf } from "./ground";
import type { Standing } from "./ground";

/** Where villagers belong: in the places of the camp that have some, at the buildings that stand, in the cemetery as it is, and by whoever lies wounded. */
export interface VillagersPlaces {
  readonly buildings: readonly LivelyPlace[];
  readonly cemetery: Pick<Cemetery, "graves" | "next" | "walls">;
  readonly bedside: Standing | null;
}

/** Whoever keeps a grave stands no nearer to the cemetery's fence than this, in metres. */
const OFF_THE_FENCE = 0.65;
/** Where those come from who live elsewhere: down the road, behind the viewer wherever they are, in two files so far apart, in metres. */
const FROM_ELSEWHERE = { z: -33, file: 0.7, apart: 1.4 } as const;

/** Has every villager at what they look after, where the band gathers or, if they look after the wounded and there are any, by their beds. */
export function arrangeVillagers({ gathering, cemeteryLife }: Pick<CampLook, "gathering" | "cemeteryLife">, { buildings, cemetery, bedside }: VillagersPlaces): readonly Placement[] {
  const last = cemetery.next ?? cemetery.graves.findLast((_, index) => hasOwnGrave(index));
  return [
    ...gathering.villagers.map(({ villager, ...place }) => ({ id: villager, ...place })),
    ...buildings.flatMap(({ plot, level, life }) => (life.keepers ?? []).filter((keeper) => isThere(keeper, level)).map((keeper) => (keeper.tends && bedside ? { ...bedside, id: keeper.villager, doing: "tend" as const } : keeps(keeper, plot, plot.scale)))),
    ...cemeteryLife.gate.map((keeper) => keeps(keeper, CEMETERY_GATE)),
    ...(last ? cemeteryLife.graveside.map((keeper) => keepsGrave(keeper, last, cemetery.walls)) : []),
  ];
}

/** Has these, who live elsewhere and come only to lend a hand, where nobody sees them until they are needed. */
export const arrangeOthers = (ids: readonly string[]): readonly Placement[] => ids.map((id, index) => ({ id, x: index % 2 === 0 ? -FROM_ELSEWHERE.file : FROM_ELSEWHERE.file, z: FROM_ELSEWHERE.z - Math.floor(index / 2) * FROM_ELSEWHERE.apart, turn: 0, doing: "stand" }));

/** Who of the villagers is ever seen in a camp where these buildings may stand, by id; with none, those who are always about. */
export function villagersOf({ gathering, cemeteryLife, lifeAt }: Pick<CampLook, "gathering" | "cemeteryLife" | "lifeAt">, buildingIds: readonly string[]): readonly string[] {
  const keepers = buildingIds.flatMap((id) => lifeAt(id).keepers ?? []);
  return [...new Set([...gathering.villagers, ...cemeteryLife.gate, ...cemeteryLife.graveside, ...keepers].map(({ villager }) => villager))];
}

function keeps(keeper: Keeper, thing: Standing, scale?: number): Placement {
  return { id: keeper.villager, doing: keeper.doing, ...besideOf(thing, keeper, scale) };
}

/** Beside a grave as is said, or, where the fence is there, on its other side or at its other end. */
function keepsGrave(keeper: Keeper, grave: Standing, walls: Cemetery["walls"]): Placement {
  const { x, out, turn } = keeper;
  const places = [keeper, { ...keeper, x: -x, turn: -turn }, { ...keeper, out: -out, turn: 180 - turn }, { ...keeper, x: -x, out: -out, turn: turn - 180 }].map((place) => keeps(place, grave));
  return places.find((place) => walls.every((wall) => distanceTo(wall, place) >= OFF_THE_FENCE)) ?? (places[0] as Placement);
}
