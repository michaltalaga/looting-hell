import type { CampLook } from "./campLook";
import type { Scenery, Spot } from "./gathering";
import { isScenery } from "./gathering";

/** Every place there is in a camp at one time or another besides its buildings, where its band gathers and along the road, by a name of its own; most have something standing there. */
export const namedSpots = ({ gathering, roadside }: Pick<CampLook, "gathering" | "roadside">): readonly (readonly [name: string, spot: Scenery | Spot])[] => [...gathering.scenery, ...roadside].map((spot, index) => [`scenery ${index}`, spot]);

/** All that ever stands there, by the same names. */
export const namedScenery = (look: Parameters<typeof namedSpots>[0]): readonly (readonly [name: string, thing: Scenery])[] => namedSpots(look).flatMap(([name, spot]) => (isScenery(spot) ? [[name, spot] as const] : []));

export const allScenery = (look: Parameters<typeof namedSpots>[0]): readonly Scenery[] => namedScenery(look).map(([, thing]) => thing);

/** The board the missions are nailed to, where one stands. */
export const missionBoardOf = (look: Parameters<typeof namedSpots>[0]): Scenery | undefined => allScenery(look).find(({ opens }) => opens === "missions");

/** The board that missions without a death are counted on, where the camp may have one. */
export const tallyBoardOf = (look: Parameters<typeof namedSpots>[0]): Scenery | undefined => allScenery(look).find(({ opens }) => opens === "tally");

/** Whether a thing may stand there at all while there are no drolleries but these, by id. */
export const isEverThereWith = ({ during }: Pick<Spot, "during">, drolleries: readonly string[]): boolean => during === undefined || drolleries.includes(during);

/** Whether a thing stands there while there are just these drolleries, by id. */
export const isThereWith = ({ unless, ...thing }: Pick<Spot, "during" | "unless">, drolleries: readonly string[]): boolean => isEverThereWith(thing, drolleries) && (unless === undefined || !drolleries.includes(unless));
