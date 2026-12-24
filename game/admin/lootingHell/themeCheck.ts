import { themeProblems } from "../../src/application/themeCheck.ts";
import type { AbilityDefinition } from "../../src/domain/model/abilities.ts";
import type { TerrainType } from "../../src/domain/model/battlefield.ts";
import type { EquipmentDefinition } from "../../src/domain/model/equipment.ts";
import type { Theme } from "../../src/domain/model/theme.ts";
import type { EffectEngine } from "../../src/domain/rules/effects.ts";
import type { Ruleset } from "../../src/domain/rules/ruleset.ts";
import { withEconomy } from "../../src/themes/lootingHell/economy.ts";
import { warbandOf } from "../../src/themes/lootingHell/figures.ts";
import type { WarbandFile } from "../../src/themes/lootingHell/figures.ts";
import type { ContentCheck, ContentSnapshot } from "../editor/schema.ts";

/**
 * The game's own check of a theme, run on the content being edited: the theme as it is, with its
 * warbands (with what the economy file adds to them, as the game reads them), equipment, abilities and battlefields as the editor holds them. The game refuses to start with any problem it finds.
 */
export function themeCheck(theme: Theme, ruleset: Ruleset, effects: EffectEngine): ContentCheck {
  return {
    problems(content: ContentSnapshot) {
      // The editor's records are the theme's own data files, so they have the shapes the theme reads.
      const warbands = content.get("warbands") as unknown as readonly WarbandFile[] | undefined;
      const edited: Theme = {
        ...theme,
        warbandTypes: warbands?.map((file) => withEconomy(warbandOf(file))) ?? theme.warbandTypes,
        equipment: (content.get("equipment") ?? theme.equipment) as readonly EquipmentDefinition[],
        abilities: (content.get("abilities") ?? theme.abilities) as readonly AbilityDefinition[],
        ...(theme.battlefield ? { battlefield: { ...theme.battlefield, terrains: (content.get("terrains") ?? theme.battlefield.terrains) as unknown as readonly TerrainType[] } } : {}),
      };
      return themeProblems(edited, ruleset, effects);
    },
  };
}
