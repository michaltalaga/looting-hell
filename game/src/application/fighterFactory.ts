import type { Fighter } from "../domain/model/fighter";
import { READY } from "../domain/model/fighter";
import type { RecruitType, Warband, WarbandType } from "../domain/model/warband";
import type { AdvancementRule } from "../domain/rules/advancement";

/** A new fighter of a recruit type for the warband, with a fresh id, to grow by this rule: not in it until they are hired. */
export function newFighter(warband: Warband, recruit: RecruitType, name: string, { id: grownBy }: Pick<AdvancementRule, "id">): Fighter {
  return {
    id: `${warband.id}-f${warband.nextSerial}`,
    name,
    recruitId: recruit.id,
    stats: recruit.stats,
    gains: {},
    equipment: recruit.equipment,
    abilities: recruit.abilities,
    experience: 0,
    advances: 0,
    grownBy,
    condition: READY,
    lastingInjuries: [],
  };
}

/** The first name from the type's pool that nobody of the band has or had, else a numbered one. */
export function nameForHire(type: WarbandType, warband: Warband): string {
  const taken = new Set([...warband.fighters, ...(warband.dead ?? [])].map((fighter) => fighter.name));
  const free = type.namePool.find((name) => !taken.has(name));
  if (free) return free;
  const base = type.namePool[warband.nextSerial % Math.max(1, type.namePool.length)] ?? "Recruit";
  return `${base} ${warband.nextSerial}`;
}
