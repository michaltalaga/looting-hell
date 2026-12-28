import type { HellDistrict, HellLevel } from "../model/hell";
import type { MissionDefinition } from "../model/mission";
import type { Warband } from "../model/warband";

/** A district as a band finds it now: what is going on there. */
export interface DistrictNow {
  readonly district: HellDistrict;
  readonly raid: MissionDefinition;
}

/** A level as a band finds it now. Of one it can't get into it knows no district. */
export interface LevelNow {
  readonly level: HellLevel;
  readonly isOpen: boolean;
  readonly districts: readonly DistrictNow[];
}

/** Where in hell a band may go looting, and what goes on there between its missions. */
export interface HellMap {
  /** Every level, from the gate down. */
  levelsFor(warband: Warband): readonly LevelNow[];
}
