import type { CampLook } from "./campLook";
import type { CemeteryLife, Gathering, Since, Stop } from "./gathering";
import type { GroundPoint } from "./ground";
import type { RoadPlan } from "./roadPlan";
import { BEFORE_CAMP, CAMPSITES } from "./roadPlan";

/** How far a camp reaches from its middle, toward the viewer, up the road and to either side of it, in metres: nothing of what stands along the road is in the middle of it. Where it ends up, that is laid out round it. */
const REACHES = { near: 9, far: 7.5, aside: 15 } as const;
/** Nor is anything so near to the middle of a building's plot, in metres. */
const BUILT_ON = 5;

/**
 * What a camp is made of where it stands now: what gathers round its middle goes along with it, and is there as far as the
 * camp has grown by then; what stands along the road stays where it is, but for what the camp or a building has taken the place of.
 * While there is no camp yet nothing has, and the band stands among it.
 */
export function lookIn(look: CampLook, plan: Pick<RoadPlan, "site" | "gathers" | "plots" | "graveyard">): CampLook {
  const isOnItsWay = plan.site > BEFORE_CAMP && plan.site < CAMPSITES.length - 1;
  const isThereYet = ({ since }: Since) => since === undefined || since <= plan.site;
  return {
    ...look,
    gathering: gatheringRound(plan.site === BEFORE_CAMP ? look.beforeCamp : look.gathering, plan.gathers, isThereYet),
    roadside: look.roadside.filter((thing) => isThereYet(thing) && !(isOnItsWay && isInTheCamp(thing, plan.gathers)) && plan.plots.every((plot) => Math.hypot(plot.x - thing.x, plot.z - thing.z) > BUILT_ON)),
    cemeteryLife: plan.graveyard.hasGate ? look.cemeteryLife : keptAtFirst(look.cemeteryLife),
  };
}

function isInTheCamp({ x, z }: GroundPoint, gathers: GroundPoint): boolean {
  return Math.abs(x - gathers.x) <= REACHES.aside && z > gathers.z - REACHES.near && z < gathers.z + REACHES.far;
}

const keptAtFirst = (life: CemeteryLife): CemeteryLife => ({ ...life, ...life.atFirst });

/** A gathering place with its middle there, and what of it is there yet. */
function gatheringRound(gathering: Gathering, middle: GroundPoint, isThereYet: (one: Since) => boolean): Gathering {
  const moved = <T extends GroundPoint>(one: T): T => ({ ...one, x: one.x + middle.x, z: one.z + middle.z });
  const there = <T extends GroundPoint & Since>(all: readonly T[]): readonly T[] => all.filter(isThereYet).map(moved);
  const climbed = (stop: Stop): Stop => ({ ...moved(stop), ...(stop.up && { up: moved(stop.up) }) });
  const { scenery, lamp, leader, groups, seats, beds, moreBeds, villagers, hire } = gathering;
  return {
    ...gathering,
    middle,
    scenery: there(scenery),
    lamp: moved(lamp),
    leader: moved(leader),
    groups: Object.fromEntries(Object.entries(groups).map(([id, at]) => [id, moved(at)])),
    seats: there(seats),
    beds: beds.map(moved),
    moreBeds: moreBeds.map(moved),
    villagers: there(villagers).map((place) => ({ ...place, ...(place.round && { round: place.round.map(climbed) }) })),
    hire: moved(hire),
  };
}
