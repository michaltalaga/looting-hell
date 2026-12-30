import type { CampLook } from "./campLook";
import type { Scenery } from "./gathering";

/** All that stands about a camp at one time or another besides its buildings: where its band gathers, and along the road. */
export const allScenery = ({ gathering, roadside }: Pick<CampLook, "gathering" | "roadside">): readonly Scenery[] => [...gathering.scenery, ...roadside];

/** Whether a thing may stand there at all while there are no drolleries but these, by id. */
export const isEverThereWith = ({ during }: Pick<Scenery, "during">, drolleries: readonly string[]): boolean => during === undefined || drolleries.includes(during);

/** Whether a thing stands there while there are just these drolleries, by id. */
export const isThereWith = ({ unless, ...thing }: Pick<Scenery, "during" | "unless">, drolleries: readonly string[]): boolean => isEverThereWith(thing, drolleries) && (unless === undefined || !drolleries.includes(unless));
