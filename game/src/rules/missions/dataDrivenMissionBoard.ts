import type { HellLevel } from "../../domain/model/hell";
import { raidsOf } from "../../domain/model/hell";
import type { LootDefinition } from "../../domain/model/loot";
import type { MissionDefinition } from "../../domain/model/mission";
import type { Warband } from "../../domain/model/warband";
import { keeps } from "../../domain/model/warband";
import type { MissionBoard } from "../../domain/rules/missionBoard";

/** What the board is made of: the theme's missions, the hell that raids go to, and the loot that either pays. */
export interface MissionContent {
  readonly missions: readonly MissionDefinition[];
  readonly hell?: readonly HellLevel[];
  readonly loot: readonly LootDefinition[];
}

/** The default board: every mission the theme describes, each to the warband types it names (or to all). It is always open, but for one that pays something the band keeps for good: once is enough. */
export class DataDrivenMissionBoard implements MissionBoard {
  private readonly missions: readonly MissionDefinition[];
  private readonly raids: readonly MissionDefinition[];
  private readonly kept: ReadonlySet<string>;

  constructor({ missions, hell = [], loot }: MissionContent) {
    this.missions = missions;
    this.raids = raidsOf(hell);
    this.kept = new Set(loot.filter(({ kept }) => kept).map(({ id }) => id));
  }

  missionsFor(warband: Warband): readonly MissionDefinition[] {
    return this.missions.filter((mission) => isFor(mission, warband.typeId) && !mission.reward.some(({ lootId }) => this.kept.has(lootId) && keeps(warband, lootId)));
  }

  everyMissionFor(warbandTypeId: string): readonly MissionDefinition[] {
    return [...this.missions, ...this.raids].filter((mission) => isFor(mission, warbandTypeId));
  }

  mission(missionId: string): MissionDefinition | undefined {
    return [...this.missions, ...this.raids].find((mission) => mission.id === missionId);
  }
}

const isFor = ({ warbands }: MissionDefinition, warbandTypeId: string): boolean => !warbands || warbands.includes(warbandTypeId);
