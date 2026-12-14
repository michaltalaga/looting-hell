import type { Fighter } from "../domain/model/fighter";
import { READY } from "../domain/model/fighter";
import type { RecruitType, Warband, WarbandType } from "../domain/model/warband";

/** Adds a new fighter of a recruit type to the warband, with a fresh id. */
export function enlist(warband: Warband, recruit: RecruitType, name: string): { warband: Warband; fighter: Fighter } {
  const fighter: Fighter = {
    id: `${warband.id}-f${warband.nextSerial}`,
    name,
    recruitId: recruit.id,
    stats: recruit.stats,
    equipment: recruit.equipment,
    abilities: recruit.abilities,
    experience: 0,
    advances: 0,
    condition: READY,
    lastingInjuries: [],
  };
  return {
    fighter,
    warband: { ...warband, fighters: [...warband.fighters, fighter], nextSerial: warband.nextSerial + 1 },
  };
}

/** The first name from the type's pool that no living fighter uses, else a numbered one. */
export function nameForHire(type: WarbandType, warband: Warband): string {
  const taken = new Set(warband.fighters.map((fighter) => fighter.name));
  const free = type.namePool.find((name) => !taken.has(name));
  if (free) return free;
  const base = type.namePool[warband.nextSerial % Math.max(1, type.namePool.length)] ?? "Recruit";
  return `${base} ${warband.nextSerial}`;
}
