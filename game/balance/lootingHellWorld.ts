import { CampaignSession } from "../src/application/campaignSession.ts";
import type { SessionEvent } from "../src/application/campaignSession.ts";
import { STANDARD_COMMAND_HANDLERS } from "../src/application/commands/handlers.ts";
import { campaignContext } from "../src/composition/composeGame.ts";
import { battlefieldOf } from "../src/composition/battlefieldProviders.ts";
import { keptBoards } from "../src/composition/keptBoards.ts";
import { playedOutBattles } from "../src/composition/playedOutBattles.ts";
import { SimpleEventBus } from "../src/infrastructure/events/simpleEventBus.ts";
import { SeededRandom } from "../src/infrastructure/random/seededRandom.ts";
import { READY_BAND } from "../src/rules/starts/bandStarts.ts";
import { LOOTING_HELL } from "../src/themes/lootingHell/lootingHellTheme.ts";
import { changed } from "./changes/change.ts";
import type { WorldWith } from "./play/world.ts";

/** Nobody asks when a simulated campaign was played, and the same job has to come to the same tale. */
const NO_TIME = { now: () => 0 };

/** The battlefields as they are in the game: making them takes longer than many a battle, and hardly any change is one of theirs. */
const BATTLEFIELDS = keptBoards(battlefieldOf(LOOTING_HELL));

/** The one place that says what the simulator plays: the game's own content and rules, and the engine its battles are fought with. A new engine is a line here. */
export const lootingHellWorld: WorldWith = (changes) => {
  const theme = changed(LOOTING_HELL, changes);
  const { id, warbandTypes, equipment, abilities, loot, battlefield } = theme;
  const fields = battlefield === LOOTING_HELL.battlefield ? BATTLEFIELDS : keptBoards(battlefieldOf(theme));
  return {
    context: (random) => campaignContext(theme, random),
    battles: (random) => playedOutBattles({ theme: { id, warbandTypes, equipment, abilities, loot }, random, fields }),
    // Not the warbands: only a battle without a mission takes its enemy from them, and here every one has a mission.
    foughtWith: { equipment, abilities, loot, battlefield },
    open: (context, state) => new CampaignSession(context, new SimpleEventBus<SessionEvent>(), STANDARD_COMMAND_HANDLERS, NO_TIME, state),
    start: READY_BAND,
    dice: (seed) => new SeededRandom(seed),
  };
};
