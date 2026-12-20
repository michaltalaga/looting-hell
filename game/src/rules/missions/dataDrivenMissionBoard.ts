import type { MissionDefinition } from "../../domain/model/mission";
import type { MissionBoard } from "../../domain/rules/missionBoard";

/** The default board: every mission the theme describes, always open, each to the warband types it names (or to all). */
export class DataDrivenMissionBoard implements MissionBoard {
  private readonly missions: readonly MissionDefinition[];

  constructor(missions: readonly MissionDefinition[]) {
    this.missions = missions;
  }

  missionsFor(warbandTypeId: string): readonly MissionDefinition[] {
    return this.missions.filter((mission) => !mission.warbands || mission.warbands.includes(warbandTypeId));
  }

  mission(missionId: string): MissionDefinition | undefined {
    return this.missions.find((mission) => mission.id === missionId);
  }
}
