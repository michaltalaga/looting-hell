import type { FighterToField } from "../../../domain/battle/fighterToField";
import type { Weapon } from "../../../domain/battle/weapon";
import type { RosterFighter } from "../../../domain/contracts/battleReadyRoster";
import type { EquipmentDefinition } from "../../../domain/model/equipment";
import { SHOOTS_NOTHING } from "../../../domain/model/missile";

/** A roster's fighters with the weapons among their gear. */
export function armed(fighters: readonly RosterFighter[], equipment: readonly EquipmentDefinition[]): readonly FighterToField[] {
  return fighters.map((fighter) => ({ ...fighter, weapons: weaponsAmong(fighter.equipment, equipment) }));
}

/** The weapons among the gear a fighter carries. */
function weaponsAmong(itemIds: readonly string[], equipment: readonly EquipmentDefinition[]): readonly Weapon[] {
  return itemIds.flatMap((itemId) => {
    const item = equipment.find((candidate) => candidate.id === itemId);
    return item?.weapon ? [{ id: item.id, name: item.name, stats: item.weapon, ...(item.shoots && item.shoots !== SHOOTS_NOTHING ? { shoots: item.shoots } : {}) }] : [];
  });
}
