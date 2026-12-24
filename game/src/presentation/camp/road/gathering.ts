import type { Beside, GroundPoint, Standing } from "./ground";

/** What a fighter in camp may be seen doing; how each looks is the scene's affair. */
export const DOINGS = ["stand", "talk", "nod", "fold-arms", "refuse", "drink", "lean", "sit", "sit-talk", "crouch", "tend", "hammer", "drill", "lie"] as const;
export type Doing = (typeof DOINGS)[number];

/** A model standing in the camp, by its address under the site's `models/`, without its ending. */
export interface Scenery extends Standing {
  readonly model: string;
  readonly scale?: number;
  /** What a click on it opens; without it, nobody clicks it. */
  readonly opens?: "missions";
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

/** Where a band gathers, such as a street or a tavern: what stands there, and where fighters stand, sit and lie among it. Data, chosen for each warband. */
export interface Gathering {
  readonly id: string;
  readonly scenery: readonly Scenery[];
  readonly lamp: Lamp;
  readonly leader: Standing & { readonly doing: Doing };
  /** The middle of each group: what its people look at. */
  readonly groups: Readonly<Record<string, GroundPoint>>;
  /** In the order they fill. */
  readonly seats: readonly Seat[];
  /** Where the wounded lie while the camp has no healer. */
  readonly beds: readonly Standing[];
  /** Where somebody new would come in. */
  readonly hire: GroundPoint;
}

/** The board the missions are nailed to, where one stands. */
export function missionBoardOf({ scenery }: Gathering): Scenery | undefined {
  return scenery.find(({ opens }) => opens === "missions");
}

/** A place at a building, for the kinds of fighter it suits. */
export interface Post extends Beside {
  readonly doing: Doing;
  /** The fighter types that take it, by id. */
  readonly suits: readonly string[];
  /** The levels of the building it is there at; without them, all. */
  readonly levels?: readonly number[];
}

/** What goes on at one building: who works or idles there, and, at a healer's, where the wounded lie. */
export interface BuildingLife {
  readonly posts?: readonly Post[];
  readonly beds?: readonly Beside[];
}
