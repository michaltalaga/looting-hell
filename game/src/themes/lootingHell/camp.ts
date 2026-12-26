import campBuildings from "./content/campBuildings.json";
import cemetery from "./content/cemetery.json";
import street from "./content/gatherings/street.json";
import tavern from "./content/gatherings/tavern.json";
import roadside from "./content/roadside.json";

/** Where a warband may gather in its camp, by id; which one it does is the warband's own choice (`gathersAt`). */
export const GATHERINGS = { street, tavern } as const;
/** What stands along the road up to Hell's gate, whoever's camp it is. */
export const ROADSIDE = roadside;
/** How many of each building's levels have a model, and what goes on there. */
export const CAMP_BUILDINGS = campBuildings;
/** Who looks after the cemetery, which every camp has. */
export const CEMETERY_LIFE = cemetery;
/** The model of each relic a band brings home, by the loot's id (`pipeline/camp/shapes.py`). Coin has none: it falls as coins. */
export const LOOT_MODELS: Readonly<Record<string, string>> = { "toe-of-st-servatius": "toe-reliquary", "gilded-lead-cloak": "lead-cloak", "devils-ledger-page": "ledger-page" };
