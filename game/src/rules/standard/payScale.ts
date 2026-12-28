import type { AftermathRecord } from "../../domain/model/aftermath";
import type { Fighter } from "../../domain/model/fighter";
import type { Wage } from "../../domain/model/warband";
import { roleOf } from "../../domain/model/warband";
import type { PayScale, PayTerms } from "../../domain/rules/payScale";

/**
 * Each fighter is paid their kind's wage, or the theme's usual one, and more for each level gained. Who takes nothing (a leader
 * at the head of their own band) takes nothing however good they get. Whoever took over from a leader is paid as the leader was.
 */
export class RisesWithLevels implements PayScale {
  wage(fighter: Fighter, { type, usual, rise }: PayTerms): Wage {
    const base = roleOf(type, fighter)?.wage ?? usual;
    const risen = (from: number, step: number) => (from > 0 ? from + step * fighter.advances : 0);
    return { camp: risen(base.camp, rise.camp), mission: risen(base.mission, rise.mission) };
  }

  /** The wage they were sent at: a level gained on the mission, or the band taken over after it, changes their pay from the next one. */
  wageForMission(fighter: Fighter, { fighters, newLeaderId }: AftermathRecord, terms: PayTerms): Wage {
    const { leadsAs, ...rest } = fighter;
    const hasLed = leadsAs !== undefined && fighter.id !== newLeaderId;
    const gained = fighters.find(({ fighterId }) => fighterId === fighter.id)?.advances.length ?? 0;
    return this.wage({ ...rest, ...(hasLed ? { leadsAs } : {}), advances: Math.max(0, fighter.advances - gained) }, terms);
  }
}
