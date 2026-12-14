import type { SourcedAbility } from "../../domain/model/abilities";
import { fighterScope, referenceFrom, warbandScope } from "../../domain/model/abilities";
import type { EquipmentDefinition } from "../../domain/model/equipment";
import type { Fighter } from "../../domain/model/fighter";
import type { Warband, WarbandType } from "../../domain/model/warband";
import type { DraftFighter, MusterDraft } from "../../domain/rules/effects";
import type { MusterRules } from "../../domain/rules/ruleset";

export const MAX_FIGHTERS_IN_BATTLE = 7;

/**
 * Only fighters who aren't recovering may fight. The base roster gathers abilities
 * from the warband type, the fighters and their gear; home effects come after.
 */
export class StandardMuster implements MusterRules {
  readonly maxFighters = MAX_FIGHTERS_IN_BATTLE;

  isEligible(fighter: Fighter): boolean {
    return fighter.condition.kind === "ready";
  }

  draft(
    warband: Warband,
    selection: readonly string[],
    type: WarbandType,
    equipment: readonly EquipmentDefinition[],
  ): MusterDraft {
    const chosen = warband.fighters.filter((fighter) => selection.includes(fighter.id) && this.isEligible(fighter));
    const warbandAbilities: SourcedAbility[] = type.abilities.map((grant) => ({
      reference: referenceFrom(grant, warbandScope()),
      source: { kind: "warband" },
    }));
    return {
      fighters: chosen.map(draftFighter),
      abilities: [...warbandAbilities, ...chosen.flatMap((fighter) => fighterAbilities(fighter, equipment))],
    };
  }
}

function draftFighter(fighter: Fighter): DraftFighter {
  return {
    id: fighter.id,
    name: fighter.name,
    recruitId: fighter.recruitId,
    stats: fighter.stats,
    equipment: fighter.equipment.map((equipmentId) => ({ equipmentId, fromImprovementId: null })),
    statChanges: [],
  };
}

function fighterAbilities(fighter: Fighter, catalogue: readonly EquipmentDefinition[]): SourcedAbility[] {
  const own: SourcedAbility[] = fighter.abilities.map((grant) => ({
    reference: referenceFrom(grant, fighterScope(fighter.id)),
    source: { kind: "fighter", fighterId: fighter.id },
  }));
  const fromGear: SourcedAbility[] = fighter.equipment.flatMap((equipmentId) =>
    (catalogue.find((item) => item.id === equipmentId)?.abilities ?? []).map((grant) => ({
      reference: referenceFrom(grant, fighterScope(fighter.id)),
      source: { kind: "equipment", fighterId: fighter.id, equipmentId },
    })),
  );
  return [...own, ...fromGear];
}
