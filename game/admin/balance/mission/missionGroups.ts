import type { MissionDefinition } from "../../../src/domain/model/mission.ts";
import { aboutPatient, isForWarband } from "../../../src/domain/model/mission.ts";
import { raidsOf } from "../../../src/domain/model/hell.ts";
import type { Theme } from "../../../src/domain/model/theme.ts";

/** Missions that a band gets to the same way. */
export interface MissionGroup {
  readonly name: string;
  readonly missions: readonly MissionDefinition[];
}

/** Whoever is brought home from hell, as nobody has been left there yet. */
const PATIENT = "one of the band";

/** Every mission that a warband of this type may ever go on, in the order that a game comes to them: the fight it opens with, those somebody asks for, and the raids on each level of hell. */
export function missionGroups({ opening, missions, hell = [] }: Pick<Theme, "opening" | "missions" | "hell">, warbandTypeId: string): readonly MissionGroup[] {
  const groups = [
    { name: "How a game begins", missions: opening ? [opening] : [] },
    { name: "Special missions", missions: missions.map((mission) => (mission.rescue ? aboutPatient(mission, PATIENT) : mission)) },
    ...hell.map((level) => ({ name: level.name, missions: raidsOf([level]) })),
  ];
  return groups.map(({ name, missions: all }) => ({ name, missions: all.filter((mission) => isForWarband(mission, warbandTypeId)) })).filter(({ missions: all }) => all.length > 0);
}
