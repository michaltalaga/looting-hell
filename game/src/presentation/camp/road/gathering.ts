import type { Components } from "../components/components";
import type { Marker } from "./cemetery";
import type { EulogyWords } from "./eulogy";
import type { Beside, GroundPoint, Standing } from "./ground";

/** What a fighter in camp may be seen doing, or a dog, for the last six; how each looks is the scene's affair. */
export const DOINGS = ["stand", "talk", "nod", "fold-arms", "refuse", "drink", "lean", "sit", "sit-talk", "crouch", "tend", "forge", "hammer", "drill", "dig", "shovel", "bless", "pray", "rummage", "look-over", "knock", "stir", "saw", "hang-up", "count", "look-out", "keep-watch", "keep-desk", "nod-off", "do-papers", "lie", "paws-dig", "sniff", "steal", "steal-high", "gnaw", "doze", "after-a-flea"] as const;
export type Doing = (typeof DOINGS)[number];

/** A place in the camp, with nothing standing there unless it is `Scenery`. */
export interface Spot extends Standing {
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
  /** What a click on it opens; without it, nobody clicks it. */
  readonly opens?: "missions" | "tally";
  /** Who of the villagers is to be found at it. */
  readonly keepers?: readonly Keeper[];
}

/** A light over the gathering place, such as a tavern's lamps: how high it hangs, in metres. */
export interface Lamp extends GroundPoint {
  readonly high: number;
}

/** A place in a group, taken by whoever comes next. */
export interface Seat extends GroundPoint {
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

/** A place where somebody does something for a while. */
export interface Stop extends Standing {
  readonly doing: Doing;
  /** The ladder they climb to it, where it is on a loft. */
  readonly up?: Ladder;
  /** How high over the ground it is where nobody gets up to it or down, such as in a hanging cage, in metres: whoever has it has been there all along. */
  readonly high?: number;
  /** What they have in their mouth all the way there, by its kind, and lay down before them: only a dog brings anything so. */
  readonly brings?: string;
}

/** Where a villager stands, and what they do there. */
export interface VillagerPlace extends Stop {
  /** Who of the villagers, by id. */
  readonly villager: string;
  /** Where they go from there, one after another, before they come back to it. */
  readonly round?: readonly Stop[];
}

/** Where a band gathers, such as a street or a tavern: what stands there, and where fighters stand, sit and lie among it. Data, chosen for each warband. */
export interface Gathering {
  readonly id: string;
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

/** Who looks after the cemetery. */
export interface CemeteryLife {
  /** By its gate. */
  readonly gate: readonly Keeper[];
  /** By the place where the next grave will be dug, or by the last one once there is no more room. */
  readonly graveside: readonly Keeper[];
  /** Where one of each kind of what marks graves stands ready, for whoever is buried next. */
  readonly stock: Readonly<Record<Marker, Standing>>;
  /** What the priest says over whoever is buried, where there is something to say. */
  readonly eulogy?: EulogyWords;
  /** What every grave brings into what goes on in the camp. */
  readonly graves?: Components;
}

/** Whether something stands in a place. */
export const isScenery = (spot: Scenery | Spot): spot is Scenery => "model" in spot;

/** The board the missions are nailed to, where one stands. */
export const missionBoardOf = (gathering: Pick<Gathering, "scenery">): Scenery | undefined => whatOpens("missions", gathering);

/** The board that missions without a death are counted on, where it may stand. */
export const tallyBoardOf = (gathering: Pick<Gathering, "scenery">): Scenery | undefined => whatOpens("tally", gathering);

const whatOpens = (what: Scenery["opens"], { scenery }: Pick<Gathering, "scenery">): Scenery | undefined => scenery.filter(isScenery).find(({ opens }) => opens === what);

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
  readonly keepers?: readonly Keeper[];
  readonly posts?: readonly Post[];
  readonly beds?: readonly Beside[];
  readonly peel?: Beside;
  /** What it brings into what else goes on in the camp. */
  readonly components?: Components;
}
