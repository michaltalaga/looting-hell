import campBuildings from "./content/campBuildings.json";
import street from "./content/gatherings/street.json";
import tavern from "./content/gatherings/tavern.json";
import roadside from "./content/roadside.json";

/** Where a warband may gather in its camp, by id; which one it does is the warband's own choice (`gathersAt`). */
export const GATHERINGS = { street, tavern } as const;
/** What stands along the road up to Hell's gate, whoever's camp it is. */
export const ROADSIDE = roadside;
/** How many of each building's levels have a model, and what goes on there. */
export const CAMP_BUILDINGS = campBuildings;
