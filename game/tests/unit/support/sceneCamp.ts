import { keptByClient } from "../../../src/domain/model/mission";
import type { CampSceneModel } from "../../../src/presentation/camp/campScene";
import { NOTICES } from "../../../src/themes/lootingHell/camp";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { quietCamp } from "../presentation/camp/campFixtures";

/** The drolleries that are there for good once they have turned up: whatever else goes on in a camp has to go well beside them. */
export const THERE_FOR_GOOD: readonly string[] = (LOOTING_HELL.drolleries ?? []).filter(({ lasts }) => lasts === "for-good").map(({ id }) => id);

/** All that the band ever brings those who live there, once it has done every mission. */
const STOWED: CampSceneModel["stowed"] = LOOTING_HELL.missions.flatMap((mission) => {
  const propId = keptByClient(mission, LOOTING_HELL.loot);
  return mission.client && propId !== null ? [{ id: mission.id, ownerId: mission.client, propId }] : [];
});

/** The notices of Hell that some of it is for. */
const UP: CampSceneModel["notices"] = Object.keys(NOTICES).map((id) => ({ id, heading: "" }));

/** Whether this is the name of something that stands in the camp as one of them was brought it. Where it does may change with what is built. */
export const isStowed = (name: string): boolean => name.startsWith("stowed ");

/** A camp in which a scene is played: nothing goes on in it but what is said here, and all stands there that ever comes to stay. */
export const sceneCamp = (about: Parameters<typeof quietCamp>[0]): CampSceneModel => quietCamp({ drolleries: THERE_FOR_GOOD, stowed: STOWED, notices: UP, ...about });
