import type { HellLevel } from "../../domain/model/hell";
import type { HomeDefinition, HomeState } from "../../domain/model/home";
import { homeForWarband } from "../../domain/model/home";
import type { LootDefinition } from "../../domain/model/loot";
import { raidsOf } from "../../domain/model/hell";
import type { MissionDefinition } from "../../domain/model/mission";
import { relicWonBy } from "../../domain/model/mission";
import type { Refusal } from "../../domain/model/refusal";
import { everyMissionOf } from "../../domain/model/theme";
import type { Warband } from "../../domain/model/warband";
import { hasDone } from "../../domain/model/warband";
import type { MissionBoard } from "../../domain/rules/missionBoard";

/** What the board is made of: the theme's missions, the one a campaign may open with, the hell that raids go to, and what there is to win and to build. */
export interface MissionContent {
  readonly missions: readonly MissionDefinition[];
  readonly opening?: MissionDefinition;
  readonly hell?: readonly HellLevel[];
  readonly loot: readonly LootDefinition[];
  readonly home: HomeDefinition;
}

/** The default board: every mission the theme describes, each to the warband types it names (or to all). One that a client has done is gone once it is; any other is always open. One that others have to be done for first is offered once they are. One for a relic waits until the band has built where it keeps them, if it may build any such place. */
export class DataDrivenMissionBoard implements MissionBoard {
  readonly opening: MissionDefinition | null;
  private readonly missions: readonly MissionDefinition[];
  private readonly raids: readonly MissionDefinition[];
  private readonly every: readonly MissionDefinition[];
  private readonly loot: readonly LootDefinition[];
  private readonly home: HomeDefinition;

  constructor(content: MissionContent) {
    this.opening = content.opening ?? null;
    this.missions = content.missions;
    this.raids = raidsOf(content.hell ?? []);
    this.every = everyMissionOf(content);
    this.loot = content.loot;
    this.home = content.home;
  }

  missionsFor(warband: Warband): readonly MissionDefinition[] {
    return this.missions.filter((mission) => isFor(mission, warband.typeId) && isDue(mission, warband) && !isOver(mission, warband));
  }

  barTo(mission: MissionDefinition, { typeId }: Warband, { levels }: HomeState): Refusal | null {
    if (!relicWonBy(mission, this.loot)) return null;
    const places = homeForWarband(this.home, typeId).improvements.filter(({ keepsRelics }) => keepsRelics);
    const stands = places.some(({ id }) => (levels[id] ?? 0) > 0);
    return stands || !places[0] ? null : { code: "noPlaceForRelic", improvementId: places[0].id };
  }

  everyMissionFor(warbandTypeId: string): readonly MissionDefinition[] {
    return [...this.missions, ...this.raids].filter((mission) => mission.drollery === undefined && isFor(mission, warbandTypeId));
  }

  missionsDoneOnceBy(warbandTypeId: string): readonly MissionDefinition[] {
    return this.missions.filter((mission) => isFor(mission, warbandTypeId) && isDoneOnce(mission));
  }

  mission(missionId: string): MissionDefinition | undefined {
    return this.every.find((mission) => mission.id === missionId);
  }
}

/** What somebody asked for is done once. */
const isDoneOnce = ({ client }: MissionDefinition): boolean => client !== undefined;
const isOver = (mission: MissionDefinition, warband: Warband): boolean => isDoneOnce(mission) && hasDone(warband, mission.id);
const isDue = ({ after = [] }: MissionDefinition, warband: Warband): boolean => after.every((missionId) => hasDone(warband, missionId));
const isFor = ({ warbands }: MissionDefinition, warbandTypeId: string): boolean => !warbands || warbands.includes(warbandTypeId);
