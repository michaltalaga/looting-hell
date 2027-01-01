import { distanceTo } from "../../battle/room/lines";
import type { BandArrangement, LivelyPlace, Placement } from "./arrangeBand";
import type { CampLook } from "./campLook";
import type { Cemetery } from "./cemetery";
import { isThere } from "./gathering";
import type { Call, Job, Keeper, Scenery, Stop } from "./gathering";
import { besideOf } from "./ground";
import type { Beside, Standing } from "./ground";
import { BRIDGE } from "./roadPlan";
import type { RoadPlan } from "./roadPlan";
import { allScenery, isEverThereWith, isThereWith } from "./sceneryNow";

/** Where villagers belong: in the places of the camp that have some, at the buildings that stand, in the cemetery as it is, and by whoever lies wounded. */
export interface VillagersPlaces extends Pick<BandArrangement, "bedsides"> {
  readonly buildings: readonly LivelyPlace[];
  readonly cemetery: Pick<Cemetery, "graves" | "next" | "walls" | "entrance" | "hasGate" | "hasOwnGrave">;
  /** The drolleries there now, by id: some have people of their own. */
  readonly drolleries: readonly string[];
}

/** Whoever keeps a grave stands no nearer to the cemetery's fence than this, in metres. */
const OFF_THE_FENCE = 0.65;
/** Where those come from who live elsewhere: down the road, behind the viewer wherever they are, so far before the middle of the camp, in two files so far apart, and at least so far before the bridge, for others to get off it past them, in metres. */
const FROM_ELSEWHERE = { z: -33, file: 0.7, apart: 1.4, offTheBridge: 3 } as const;
/** So many of the newest graves are seen to by whoever goes round them. */
const GRAVES_VISITED = 2;

/** Has every villager at what they look after, where the band gathers or, if they look after the wounded and there are any, by their beds; and says where each goes from there. */
export function arrangeVillagers({ gathering, roadside, cemeteryLife }: Pick<CampLook, "gathering" | "roadside" | "cemeteryLife">, { buildings, cemetery, bedsides, drolleries }: VillagersPlaces): readonly Placement[] {
  // Nobody looks after graves before there are any.
  const isKept = cemetery.hasGate || cemetery.graves.length > 0;
  const last = cemetery.next ?? cemetery.graves.findLast((_, index) => cemetery.hasOwnGrave(index));
  const visited = cemetery.graves.filter((_, index) => cemetery.hasOwnGrave(index)).slice(-GRAVES_VISITED);
  const seesToGraves = (keeper: Keeper, by: Placement): Placement => {
    const atGraves = visited.flatMap((grave) => (keeper.atGraves ? [besideGrave(keeper.atGraves, grave, cemetery.walls)] : []));
    // A blessing leaves nothing behind, so it may be seen without a funeral; a grave dug or filled stays.
    const whenAsked = keeper.atFunerals === "bless" ? [{ ...(atGraves.at(-1) ?? stopAt(keeper, cemetery.entrance)), doing: keeper.atFunerals }] : [];
    return { ...by, round: [...atGraves, ...roundOf(keeper, cemetery.entrance)], whenAsked };
  };
  return [
    ...gathering.villagers.map(({ villager, ...place }) => ({ id: villager, ...place })),
    ...allScenery({ gathering, roadside }).filter((thing) => isThereWith(thing, drolleries)).flatMap(keepersOf),
    ...buildings.flatMap(({ plot, level, life, isWhole }) => (life.keepers ?? []).filter((keeper) => isThere(keeper, level)).map((keeper) => keeps(keeper, { plot, level, isWhole }, bedsides))),
    ...(isKept ? cemeteryLife.gate : []).map((keeper) => seesToGraves(keeper, { id: keeper.villager, ...stopAt(keeper, cemetery.entrance) })),
    ...(last && isKept ? cemeteryLife.graveside.map((keeper) => seesToGraves(keeper, { id: keeper.villager, ...besideGrave(keeper, last, cemetery.walls) })) : []),
  ];
}

/** Has these, who live elsewhere and come only to lend a hand, where nobody sees them until they are needed. */
export function arrangeOthers(ids: readonly string[], { gathers, bridge }: Pick<RoadPlan, "gathers" | "bridge">): readonly Placement[] {
  const { z, file, apart, offTheBridge } = FROM_ELSEWHERE;
  const first = Math.min(gathers.z + z, bridge.z - BRIDGE.long / 2 - offTheBridge);
  return ids.map((id, index) => ({ id, x: index % 2 === 0 ? -file : file, z: first - Math.floor(index / 2) * apart, turn: 0, doing: "stand" }));
}

/** Who of the villagers is ever seen in a camp where these buildings may stand, and drolleries turn up, by id; with none of either, those who are always about. */
export function villagersOf({ gathering, roadside, cemeteryLife, lifeAt }: Pick<CampLook, "gathering" | "roadside" | "cemeteryLife" | "lifeAt">, buildingIds: readonly string[], drolleries: readonly string[] = []): readonly string[] {
  const keepers = buildingIds.flatMap((id) => lifeAt(id).keepers ?? []);
  const atThings = allScenery({ gathering, roadside }).filter((thing) => isEverThereWith(thing, drolleries)).flatMap((thing) => thing.keepers ?? []);
  return [...new Set([...gathering.villagers, ...atThings, ...cemeteryLife.gate, ...cemeteryLife.graveside, ...keepers].map(({ villager }) => villager))];
}

/** Whoever is to be found at a thing that stands about the camp. */
const keepersOf = (thing: Scenery): readonly Placement[] => (thing.keepers ?? []).map((keeper) => ({ id: keeper.villager, ...stopAt(keeper, thing, thing.scale), round: roundOf(keeper, thing, 1, thing.scale) }));

/** Whoever keeps a building, at their place there, or by the first of the wounded, if they look after those. From there they see to the next one and to their work by turns. */
function keeps(keeper: Keeper, { plot, level, isWhole }: Omit<LivelyPlace, "life">, bedsides: readonly Stop[]): Placement {
  const work = [stopAt(keeper, plot, plot.scale), ...roundOf(keeper, plot, level, plot.scale).filter(({ up }) => !up || isWhole)];
  const [first, ...round] = (keeper.tends && bedsides.length > 0 ? byTurns(bedsides, work) : work) as [Stop, ...Stop[]];
  return { id: keeper.villager, ...first, round };
}

/** Where else somebody goes who keeps a thing, as it is at this level. */
const roundOf = ({ round = [] }: Keeper, thing: Standing, level = 1, scale?: number): readonly Stop[] => round.filter((job) => isThere(job, level)).map((job) => stopAt(job, thing, scale));

const stopAt = ({ up, doing, high, ...at }: Call, thing: Standing, scale = 1): Stop => ({ ...besideOf(thing, at, scale), doing, ...(high !== undefined && { high: { over: high * scale, foot: { x: thing.x, z: thing.z } } }), ...(up && { up: { ...besideOf(thing, up, scale), rungs: up.rungs, scale } }) });

/** One of these, then one of those, and so on, until all of both have come at least once. */
function byTurns(these: readonly Stop[], those: readonly Stop[]): readonly Stop[] {
  return Array.from({ length: Math.max(these.length, those.length) }, (_, nth) => [these[nth % these.length] as Stop, those[nth % those.length] as Stop]).flat();
}

/** Beside a grave as is said, or, where the fence is there, on its other side or at its other end. */
export function placeByGrave({ x, out, turn }: Beside, grave: Standing, walls: Cemetery["walls"]): Standing {
  const places = [{ x, out, turn }, { x: -x, out, turn: -turn }, { x, out: -out, turn: 180 - turn }, { x: -x, out: -out, turn: turn - 180 }].map((place) => besideOf(grave, place));
  return places.find((place) => walls.every((wall) => distanceTo(wall, place) >= OFF_THE_FENCE)) ?? (places[0] as Standing);
}

const besideGrave = ({ doing, ...at }: Job, grave: Standing, walls: Cemetery["walls"]): Stop => ({ ...placeByGrave(at, grave, walls), doing });
