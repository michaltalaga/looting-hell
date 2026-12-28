import type { MissionDefinition } from "../model/mission";
import type { Warband } from "../model/warband";

/** The special missions: jobs somebody wants done and pays for, on offer between fights. */
export interface MissionBoard {
  /** The missions a band is offered now, in the order shown. */
  missionsFor(warband: Warband): readonly MissionDefinition[];
  /** Every mission that a band of this type may ever go on, raids into hell too. */
  everyMissionFor(warbandTypeId: string): readonly MissionDefinition[];
  /** The missions a band of this type may do but once: no longer offered when done. */
  missionsDoneOnceBy(warbandTypeId: string): readonly MissionDefinition[];
  /** Any mission there is by its id, raids into hell too. */
  mission(missionId: string): MissionDefinition | undefined;
}
