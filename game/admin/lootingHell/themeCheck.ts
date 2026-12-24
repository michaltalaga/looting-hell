import { themeProblems } from "../../src/application/themeCheck.ts";
import type { AbilityDefinition } from "../../src/domain/model/abilities.ts";
import type { TerrainType } from "../../src/domain/model/battlefield.ts";
import type { EquipmentDefinition } from "../../src/domain/model/equipment.ts";
import type { Theme } from "../../src/domain/model/theme.ts";
import type { WarbandType } from "../../src/domain/model/warband.ts";
import type { EffectEngine } from "../../src/domain/rules/effects.ts";
import type { Ruleset } from "../../src/domain/rules/ruleset.ts";
import type { ContentCheck, ContentSnapshot } from "../editor/schema.ts";

/**
 * The game's own check of a theme, run on the content being edited: the theme as it is, with its
 * warbands, equipment, abilities and battlefields as the editor holds them. The game refuses to start with any problem it finds.
 */
export function themeCheck(theme: Theme, ruleset: Ruleset, effects: EffectEngine): ContentCheck {
  return {
    problems(content: ContentSnapshot) {
      // The editor's records are the theme's own data files, so they have the theme's shapes.
      const edited: Theme = {
        ...theme,
        warbandTypes: (content.get("warbands") ?? theme.warbandTypes) as readonly WarbandType[],
        equipment: (content.get("equipment") ?? theme.equipment) as readonly EquipmentDefinition[],
        abilities: (content.get("abilities") ?? theme.abilities) as readonly AbilityDefinition[],
        ...(theme.battlefield ? { battlefield: { ...theme.battlefield, terrains: (content.get("terrains") ?? theme.battlefield.terrains) as unknown as readonly TerrainType[] } } : {}),
      };
      return themeProblems(edited, ruleset, effects);
    },
  };
}
