import type { Components } from "../components/components";
import type { Marker } from "./cemetery";
import type { EulogyWords } from "./eulogy";
import type { Beside, GroundPoint, Standing } from "./ground";
import type { Planks } from "./missionBoard";
import type { RoadsideBuilding } from "./roadPlan";
import type { Leaning } from "./thing";

/** What a fighter in camp may be seen doing, or a dog, for the last six; how each looks is the scene's affair. */
export const DOINGS = ["stand", "talk", "nod", "fold-arms", "refuse", "drink", "lean", "sit", "sit-talk", "crouch", "tend", "forge", "hammer", "drill", "dig", "shovel", "bless", "pray", "rummage", "look-over", "knock", "stir", "saw", "hang-up", "count", "look-out", "keep-watch", "keep-desk", "nod-off", "do-papers", "lie", "paws-dig", "sniff", "steal", "steal-high", "gnaw", "doze", "after-a-flea"] as const;
export type Doing = (typeof DOINGS)[number];

/** What a camp that moves down the road has only from one of its places on. */
export interface Since {
  /** Which that is, counted from the gate of Hell as in `CAMPSITES`; without it, it is always there. */
  readonly since?: number;
}

/** A place in the camp, with nothing standing there unless it is `Scenery`. */
export interface Spot extends Standing, Since {
  readonly scale?: number;
  /** The drollery that it is part of, by id: it is there only while that is. */
  readonly during?: string;
  /** The drollery that takes its place meanwhile, by id. */
  readonly unless?: string;
  /** What it brings into what goes on in the camp. */
  readonly components?: Components;
}

/** A model standing in the camp, by its address under the site's `models/`, without its ending. */
export interface Scenery extends Spot {
  readonly model: string;
  /** How far from its middle it lies on the ground, in metres, for something heavy on a slope, such as a rock: it is as deep in the hill there as it takes to hang over the slope nowhere. Any other thing stands on the ground under its middle. */
  readonly bedded?: number;
  /** How it leans, as what is propped against something does; upright when left out. */
  readonly leans?: Leaning;
  /** What a click on it opens; without it, nobody clicks it but for what is nailed to it. */
  readonly opens?: "tally";
  /** The part of it that the missions' sheets are nailed to, which a click on it opens; on most things there is none. */
  readonly planks?: Planks;
  /** Who of the villagers is to be found at it. */
  readonly keepers?: readonly Keeper[];
}

/** A light over the gathering place, such as a tavern's lamps: how high it hangs, in metres. */
export interface Lamp extends GroundPoint {
  readonly high: number;
}

/** A place in a group, taken by whoever comes next. */
export interface Seat extends GroundPoint, Since {
  /** The group it belongs to, by id. */
  readonly group: string;
  readonly doing: Doing;
  /** What one does here while nobody else has joined the group. */
  readonly alone: Doing;
  /** The way one faces; without it, toward the group's middle. */
  readonly turn?: number;
}

/** A ladder up to a loft: where its foot is, and the way whoever climbs it faces. */
export interface Ladder extends Standing {
  /** So many rungs up its loft is: an even number, as one climbs it by twos. */
  readonly rungs: number;
  /** How many times its made size it is drawn. */
  readonly scale: number;
}

/** How high somebody is in a thing that stands somewhere: so many metres over the ground at its foot, as that may slope. */
export interface HighUp {
  readonly over: number;
  readonly foot: GroundPoint;
}

/** A place where somebody does something for a while. */
export interface Stop extends Standing {
  readonly doing: Doing;
  /** The ladder they climb to it, where it is on a loft. */
  readonly up?: Ladder;
  /** How high it is where nobody gets up to it or down, such as in a hanging cage: whoever has it has been there all along. */
  readonly high?: HighUp;
  /** What they have in their mouth all the way there, by its kind, and lay down before them: only a dog brings anything so. */
  readonly brings?: string;
}

/** Where a villager stands, and what they do there. */
export interface VillagerPlace extends Stop, Since {
  /** Who of the villagers, by id. */
  readonly villager: string;
  /** Where they go from there, one after another, before they come back to it. */
  readonly round?: readonly Stop[];
}

/** Where a band gathers, such as a street or a tavern: what stands there, and where fighters stand, sit and lie among it. Data, chosen for each warband. */
export interface Gathering {
  readonly id: string;
  /** What everybody gathers round, 0, 0 if it isn't said: a camp on its way down the road is somewhere else. */
  readonly middle?: GroundPoint;
  readonly scenery: readonly (Scenery | Spot)[];
  readonly lamp: Lamp;
  readonly leader: Standing & { readonly doing: Doing };
  /** The middle of each group: what its people look at. */
  readonly groups: Readonly<Record<string, GroundPoint>>;
  /** In the order they fill. */
  readonly seats: readonly Seat[];
  /** Where the wounded lie while the camp has no healer. */
  readonly beds: readonly Standing[];
  /** Where more of them lie once those beds, or the healer's, are full. */
  readonly moreBeds: readonly Standing[];
  /** Those of the villagers who are about whatever was built: some can always lend a hand. */
  readonly villagers: readonly VillagerPlace[];
  /** Where somebody new would come in. */
  readonly hire: GroundPoint;
}

/** Who looks after the dead, and where what marks their graves stands ready. */
export interface GraveKeeping {
  /** Where one comes in to them, as by the cemetery's gate. */
  readonly gate: readonly Keeper[];
  /** By the place where the next grave will be dug, or by the last one once there is no more room. */
  readonly graveside: readonly Keeper[];
  /** Where one of each kind of what marks graves stands ready, for whoever is buried next. */
  readonly stock: Readonly<Record<Marker, Standing>>;
}

/** The same in the cemetery, and by the first graves at the gate of Hell, before the camp has a cemetery. */
export interface CemeteryLife extends GraveKeeping {
  readonly atFirst: GraveKeeping;
  /** What the priest says over whoever is buried, where there is something to say. */
  readonly eulogy?: EulogyWords;
  /** What every grave brings into what goes on in the camp. */
  readonly graves?: Components;
}

/** Whether something stands in a place. */
export const isScenery = (spot: Scenery | Spot): spot is Scenery => "model" in spot;

/** A place beside something in the camp where somebody does something. */
export interface Job extends Beside {
  readonly doing: Doing;
  /** The levels of the building it is there at; without them, all. */
  readonly levels?: readonly number[];
  /** How high over the ground it is where nobody gets up to it or down, in metres as the thing was made. */
  readonly high?: number;
}

export const isThere = ({ levels }: Pick<Job, "levels">, level: number): boolean => level > 0 && (levels?.includes(level) ?? true);

/** A place at a building, for the kinds of fighter it suits. */
export interface Post extends Job {
  /** The fighter types that take it, by id. */
  readonly suits: readonly string[];
}

/** A place somebody goes to on their round. */
export interface Call extends Job {
  /** The ladder they climb to it, where it is on a loft of the building: nobody does while that is being built or torn down. */
  readonly up?: Beside & Pick<Ladder, "rungs">;
}

/** A villager's place at what they look after. */
export interface Keeper extends Job {
  /** Who of the villagers, by id. */
  readonly villager: string;
  /** Whether they look after the wounded whenever there are any. */
  readonly tends?: boolean;
  /** What else they have to do there, each at a place of its own: they go from one to the next, and then back to the first. */
  readonly round?: readonly Call[];
  /** What they do at the grave whenever somebody is buried; without it, a funeral is not their business. */
  readonly atFunerals?: Extract<Doing, "bless" | "shovel">;
  /** What they do beside the newest graves, one after another; without it, they don't go round them. */
  readonly atGraves?: Job;
}

/** What goes on at one building: who keeps it, which of the band work or idle there, at a healer's where the wounded lie, and where relics are kept, the place of the long shovel they are lifted into windows with that no hand reaches. */
export interface BuildingLife {
  /** How many times its made size it is drawn, which the hands of those who work there are fitted to; 1 if it isn't said. */
  readonly scale?: number;
  readonly keepers?: readonly Keeper[];
  readonly posts?: readonly Post[];
  readonly beds?: readonly Beside[];
  readonly peel?: Beside;
  /** What it brings into what else goes on in the camp. */
  readonly components?: Components;
}

/** A building as the road is laid out for it, by what goes on there. */
export const asRoadsideBuilding = (id: string, { beds = [], scale }: BuildingLife): RoadsideBuilding => ({ id, heals: beds.length > 0, ...(scale !== undefined && { scale }) });
