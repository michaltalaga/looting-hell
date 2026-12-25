import type { BattleReadyRoster } from "../contracts/battleReadyRoster";
import type { Warband } from "../model/warband";
import type { MusterDraft } from "./effects";

/** Drops everything the battle must not see: sources, and which gear came from home. */
export function rosterFromDraft(draft: MusterDraft, warband: Warband, rating: number): BattleReadyRoster {
  const injuriesOf = (fighterId: string) => warband.fighters.find(({ id }) => id === fighterId)?.lastingInjuries ?? [];
  return {
    warbandId: warband.id,
    warbandName: warband.name,
    warbandTypeId: warband.typeId,
    rating,
    fighters: draft.fighters.map((fighter) => ({
      id: fighter.id,
      name: fighter.name,
      recruitId: fighter.recruitId,
      stats: fighter.stats,
      equipment: fighter.equipment.map((item) => item.equipmentId),
      lastingInjuries: injuriesOf(fighter.id),
    })),
    abilities: draft.abilities.map((ability) => ability.reference),
  };
}
