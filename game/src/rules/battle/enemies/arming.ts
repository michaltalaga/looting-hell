import type { FighterToField } from "../../../domain/battle/fighterToField";
import type { Trait } from "../../../domain/battle/trait";
import { traitsFrom } from "../../../domain/battle/trait";
import type { Weapon } from "../../../domain/battle/weapon";
import type { RosterFighter } from "../../../domain/contracts/battleReadyRoster";
import type { AbilityReference } from "../../../domain/model/abilities";
import { SHOOTS_NOTHING } from "../../../domain/model/missile";
import { sumOfStats } from "../../../domain/model/stats";
import type { Theme } from "../../../domain/model/theme";

type Known = Pick<Theme, "equipment" | "abilities">;

/** A roster's fighters with the weapons and the armour among their gear, and what they have of their own in battle, of the abilities they come with. */
export function armed(fighters: readonly RosterFighter[], theme: Known, abilities: readonly AbilityReference[] = []): readonly FighterToField[] {
  return fighters.map((fighter) => {
    const worn = theme.equipment.flatMap(({ id, armour }) => (armour && fighter.equipment.includes(id) ? [armour] : []));
    const traits = traitsOf(fighter, theme, abilities);
    return { ...fighter, weapons: weaponsAmong(fighter.equipment, theme), ...(worn.length > 0 ? { armour: sumOfStats(worn) } : {}), ...(traits.length > 0 ? { traits } : {}) };
  });
}

/** What a fighter has of their own whatever they hold: what comes with a weapon is the weapon's. */
function traitsOf({ id, equipment }: RosterFighter, theme: Known, abilities: readonly AbilityReference[]): readonly Trait[] {
  const ofGear = theme.equipment.flatMap((item) => (equipment.includes(item.id) ? (item.abilities ?? []) : []));
  const own = abilities.filter(({ id: abilityId, scope }) => (scope.kind === "warband" || scope.fighterIds.includes(id)) && !ofGear.some((grant) => grant.id === abilityId));
  return traitsFrom(own, theme.abilities);
}

/** The weapons among the gear a fighter carries. */
function weaponsAmong(itemIds: readonly string[], { equipment, abilities }: Known): readonly Weapon[] {
  return itemIds.flatMap((itemId) => {
    const item = equipment.find((candidate) => candidate.id === itemId);
    if (!item?.weapon) return [];
    const traits = traitsFrom(item.abilities ?? [], abilities);
    return [{ id: item.id, name: item.name, stats: item.weapon, ...(item.shoots && item.shoots !== SHOOTS_NOTHING ? { shoots: item.shoots } : {}), ...(traits.length > 0 ? { traits } : {}) }];
  });
}
