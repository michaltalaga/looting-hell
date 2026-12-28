import type { HellLevel } from "../../domain/model/hell";
import { raidsOf } from "../../domain/model/hell";
import type { MissionDefinition } from "../../domain/model/mission";
import type { Warband } from "../../domain/model/warband";
import { hasDone } from "../../domain/model/warband";
import type { MissionBoard } from "../../domain/rules/missionBoard";

/** What the board is made of: the theme's missions, and the hell that raids go to. */
export interface MissionContent {
  readonly missions: readonly MissionDefinition[];
  readonly hell?: readonly HellLevel[];
}

/** The default board: every mission the theme describes, each to the warband types it names (or to all). One that a client has done is gone once it is; any other is always open. */
export class DataDrivenMissionBoard implements MissionBoard {
  private readonly missions: readonly MissionDefinition[];
  private readonly raids: readonly MissionDefinition[];

  constructor({ missions, hell = [] }: MissionContent) {
    this.missions = missions;
    this.raids = raidsOf(hell);
  }

  missionsFor(warband: Warband): readonly MissionDefinition[] {
    return this.missions.filter((mission) => isFor(mission, warband.typeId) && !isOver(mission, warband));
  }

  everyMissionFor(warbandTypeId: string): readonly MissionDefinition[] {
    return [...this.missions, ...this.raids].filter((mission) => isFor(mission, warbandTypeId));
  }

  missionsDoneOnceBy(warbandTypeId: string): readonly MissionDefinition[] {
    return this.missions.filter((mission) => isFor(mission, warbandTypeId) && isDoneOnce(mission));
  }

  mission(missionId: string): MissionDefinition | undefined {
    return [...this.missions, ...this.raids].find((mission) => mission.id === missionId);
  }
}

/** What somebody asked for is done once. */
const isDoneOnce = ({ client }: MissionDefinition): boolean => client !== undefined;
const isOver = (mission: MissionDefinition, warband: Warband): boolean => isDoneOnce(mission) && hasDone(warband, mission.id);
const isFor = ({ warbands }: MissionDefinition, warbandTypeId: string): boolean => !warbands || warbands.includes(warbandTypeId);
