import type { HomeState } from "../model/home";
import type { MissionDefinition } from "../model/mission";
import type { Refusal } from "../model/refusal";
import type { Warband } from "../model/warband";

/** The special missions: jobs somebody wants done and pays for, on offer between fights. */
export interface MissionBoard {
  /** The fight a campaign may open with, which is never on offer; null where there is none. */
  readonly opening: MissionDefinition | null;
  /** The missions a band is offered now, in the order shown. */
  missionsFor(warband: Warband): readonly MissionDefinition[];
  /** What a band has to see to before it may go on a mission that it is offered; null where nothing keeps it from going. */
  barTo(mission: MissionDefinition, warband: Warband, home: HomeState): Refusal | null;
  /** Every mission that a band of this type may choose to go on some day, raids into hell too; none that is a part of a drollery, as chance alone has it there, or that is there only for something that came of a battle, as to bring somebody home. */
  everyMissionFor(warbandTypeId: string): readonly MissionDefinition[];
  /** The missions a band of this type may do but once: no longer offered when done. */
  missionsDoneOnceBy(warbandTypeId: string): readonly MissionDefinition[];
  /** Any mission there is by its id, raids into hell and the opening fight too. */
  mission(missionId: string): MissionDefinition | undefined;
}
