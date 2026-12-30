import campBuildings from "./content/campBuildings.json";
import cemetery from "./content/cemetery.json";
import street from "./content/gatherings/street.json";
import tavern from "./content/gatherings/tavern.json";
import roadside from "./content/roadside.json";

/** Where a warband may gather in its camp, by id; which one it does is the warband's own choice (`gathersAt`). */
export const GATHERINGS = { street, tavern } as const;
/** What stands along the road up to Hell's gate, whoever's camp it is. */
export const ROADSIDE = roadside;
/** Where each permit's notice hangs, at the gate of Hell, by the permit. */
export const NOTICES: Readonly<Record<string, { readonly model: string; readonly x: number; readonly z: number; readonly turn: number; readonly scale: number }>> = {
  looting: { model: "camp/permit-notice", x: -4.6, z: 53, turn: 12, scale: 1.3 },
};
/** How many of each building's levels have a model, and what goes on there. */
export const CAMP_BUILDINGS = campBuildings;
/** Who looks after the cemetery, which every camp has. */
export const CEMETERY_LIFE = cemetery;
/** The model of each relic that is only ever paid out, by the loot's id (`pipeline/camp/shapes.py`): what is found in battles is brought home as the prop it lies there as. Coin has none: it falls as coins. */
export const LOOT_MODELS: Readonly<Record<string, string>> = {
  "toe-of-st-servatius": "toe-reliquary",
  "arrow-of-st-sebastian": "arrow-reliquary",
  "bell-of-st-anthony": "bell-reliquary",
  "candle-of-st-gudula": "candle-reliquary",
  "tongs-of-st-dunstan": "tongs-reliquary",
  "arm-of-st-christopher": "arm-reliquary",
  "feather-of-gabriel": "feather-reliquary",
  "coals-of-st-lawrence": "coals-reliquary",
  "gilded-lead-cloak": "lead-cloak",
  "devils-ledger-page": "ledger-page",
};
/** What may lie on an anvil while somebody beats it, by its model (`pipeline/camp/anvil_work.py`), and what each is: glowing where there is a fire, cold where there is none. */
export const ANVIL_WORK = {
  hot: { "hot-horseshoe": "Horseshoe", "hot-sword": "Sword blade", "hot-cleaver": "Cleaver blade", "hot-halberd": "Halberd's head", "hot-shackle": "Shackle" },
  cold: { "cold-sword": "Sword blade", "cold-cleaver": "Cleaver blade", "cold-shackle": "Shackle" },
} as const;
/** Whose tool everybody takes up for a move that needs one, by the move's clip and the id of the figure that holds it. */
export const CAMP_TOOLS: Readonly<Record<string, string>> = { hammer: "smith", stir: "alewife", saw: "bonesetter", "look-out": "watchman" };
