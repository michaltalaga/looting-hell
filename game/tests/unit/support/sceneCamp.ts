import type { CampSceneModel } from "../../../src/presentation/camp/campScene";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { quietCamp } from "../presentation/camp/campFixtures";

/** The drolleries that are there for good once they have turned up: whatever else goes on in a camp has to go well beside them. */
export const THERE_FOR_GOOD: readonly string[] = (LOOTING_HELL.drolleries ?? []).filter(({ lasts }) => lasts === "for-good").map(({ id }) => id);

/** A camp in which a scene is played: nothing goes on in it but what is said here, and all stands there that ever comes to stay. */
export const sceneCamp = (about: Parameters<typeof quietCamp>[0]): CampSceneModel => quietCamp({ drolleries: THERE_FOR_GOOD, ...about });
