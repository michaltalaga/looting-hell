import type { GrowthPlan } from "../../domain/model/growth";
import type { HomeDefinition, ImprovementDefinition } from "../../domain/model/home";
import buildings from "./content/buildings.json";
import economy from "./content/economy.json";
import growth from "./content/growth.json";

/**
 * The camp at the Hellmouth: shared buildings every warband may raise, and each warband's own. Its numbers
 * are data. A JSON file's types are guessed loosely, so its effects' parameters are checked at startup instead.
 */
export const HELLMOUTH_CAMP: HomeDefinition = { improvements: buildings as readonly ImprovementDefinition[], salvagePercent: economy.salvagePercent, growth: growth satisfies GrowthPlan };
