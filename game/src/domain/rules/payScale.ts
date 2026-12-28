import type { AftermathRecord } from "../model/aftermath";
import type { Fighter } from "../model/fighter";
import type { Wage, WarbandType } from "../model/warband";

/** What pay is worked out from: the kind of band, and what the theme pays. */
export interface PayTerms {
  readonly type: WarbandType;
  /** What a fighter is paid whose kind names no wage of its own. */
  readonly usual: Wage;
  /** What each level gained adds. */
  readonly rise: Wage;
}

/** What each fighter of a band is paid. */
export interface PayScale {
  /** A fighter's wage as they are now. */
  wage(fighter: Fighter, terms: PayTerms): Wage;
  /** Their wage for the mission the band has just come home from, whatever became of them on it. */
  wageForMission(fighter: Fighter, mission: AftermathRecord, terms: PayTerms): Wage;
}
