import { themeProblems } from "../../src/application/themeCheck.ts";
import type { AbilityDefinition } from "../../src/domain/model/abilities.ts";
import type { BattlefieldContent } from "../../src/domain/model/battlefield.ts";
import type { EquipmentDefinition } from "../../src/domain/model/equipment.ts";
import type { LootDefinition } from "../../src/domain/model/loot.ts";
import type { Theme } from "../../src/domain/model/theme.ts";
import type { EffectEngine } from "../../src/domain/rules/effects.ts";
import type { Ruleset } from "../../src/domain/rules/ruleset.ts";
import { withEconomy } from "../../src/themes/lootingHell/economy.ts";
import { warbandOf } from "../../src/themes/lootingHell/figures.ts";
import type { WarbandFile } from "../../src/themes/lootingHell/figures.ts";
import type { ContentCheck, ContentSnapshot } from "../editor/schema.ts";

/**
 * The game's own check of a theme, run on the content being edited: the theme as it is, with its
 * warbands (with what the economy file adds to them, as the game reads them), equipment, abilities, loot and battlefields as the editor holds them, and of what its battlefields are made of. The game
 * refuses to start with any problem it finds.
 */
export function themeCheck(theme: Theme, ruleset: Ruleset, effects: EffectEngine, problemsOfBattlefield: (battlefield: BattlefieldContent) => readonly string[]): ContentCheck {
  return {
    problems(content: ContentSnapshot) {
      // The editor's records are the theme's own data files, so they have the shapes the theme reads.
      const warbands = content.get("warbands") as unknown as readonly WarbandFile[] | undefined;
      const battlefield = theme.battlefield && { ...theme.battlefield, props: (content.get("props") ?? theme.battlefield.props) as unknown as BattlefieldContent["props"], terrains: (content.get("terrains") ?? theme.battlefield.terrains) as unknown as BattlefieldContent["terrains"] };
      const edited: Theme = {
        ...theme,
        warbandTypes: warbands?.map((file) => withEconomy(warbandOf(file))) ?? theme.warbandTypes,
        equipment: (content.get("equipment") ?? theme.equipment) as readonly EquipmentDefinition[],
        abilities: (content.get("abilities") ?? theme.abilities) as readonly AbilityDefinition[],
        loot: (content.get("loot") ?? theme.loot) as unknown as readonly LootDefinition[],
        ...(battlefield ? { battlefield } : {}),
      };
      return [...themeProblems(edited, ruleset, effects), ...(battlefield ? problemsOfBattlefield(battlefield) : [])];
    },
  };
}
