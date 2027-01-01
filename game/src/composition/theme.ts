/**
 * The one place that names the game's theme: what it is about, and all it looks and sounds like. The rest of the code asks for each by
 * what it is, so another theme is other lines here. They are passed on one by one, not as one object, so that a page loads only what it shows.
 */

/** Its warbands, missions and rules, unless a test plays another's. */
export { LOOTING_HELL as THEME } from "../themes/lootingHell/lootingHellTheme";

/** Its camp: the places bands gather, what stands there, who lives there, and the pictures taken of them ahead. */
export { ANVIL_WORK, BEFORE_CAMP, CAMP_BUILDINGS, CAMP_TOOLS, CEMETERY_LIFE, CREATURES_IN_CAMP, FIND_MODELS, GATHERINGS, LOOT_MODELS, NOTICES, ROADSIDE, WAITING } from "../themes/lootingHell/camp";
export type { HandsFull } from "../themes/lootingHell/camp";
export { CAMP_PICTURES } from "../themes/lootingHell/campPictures";
export { VILLAGERS } from "../themes/lootingHell/villagers";

/** Its figures: their bones and builds, how they hold things, their models in each look, and who stands in for one without any. */
export { bonesOf, FIGURE_BUILDS, VILLAGERS_FILED } from "../themes/lootingHell/figures";
export { HELD_AS } from "../themes/lootingHell/parts";
export { PORTRAITS } from "../themes/lootingHell/portraits";
export { WEAPON_ICONS } from "../themes/lootingHell/weaponIcons";
export { DRESSED_MODELS, INJURY_MARKS, STAND_IN_FIGURE } from "../themes/lootingHell/figures/dressedModels";
export { WHOLE_FOR_3D, WHOLE_FOR_PIXELS } from "../themes/lootingHell/figures/wholeModels";

/** Its missions' pictures, and the map one picks a raid on. */
export { NINE_LEVELS as RAID_MAP } from "../themes/lootingHell/hellMap/nineLevels";
export { MISSION_PICTURES } from "../themes/lootingHell/missionPictures";

/** What its screens wear, and the mouse on them. */
export { PIXEL_CURSORS } from "../themes/lootingHell/pixelCursors";
export { STAND_IN_KIT, UI_KIT_NOTES, UI_KIT_PICTURES } from "../themes/lootingHell/uiKits";

/** What it sounds like. */
export { LOOTING_HELL_SOUNDS as SOUNDS } from "../themes/lootingHell/sounds";

/** The bands and places of its trial battle. */
export { TRIAL_BANDS, TRIAL_WEAPONS } from "../themes/trialBattle/trialBands";
export { TRIAL_TERRAINS } from "../themes/trialBattle/trialTerrains";
