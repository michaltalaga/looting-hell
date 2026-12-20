import type { MissionDefinition } from "../model/mission";

/** The jobs on offer between fights. Missions are always open, as hiring is. */
export interface MissionBoard {
  /** The missions a warband type is offered now, in the order shown. */
  missionsFor(warbandTypeId: string): readonly MissionDefinition[];
  mission(missionId: string): MissionDefinition | undefined;
}
