import type { CampaignContext } from "../../src/application/campaignContext.ts";
import type { CampaignSession } from "../../src/application/campaignSession.ts";
import type { CampaignState } from "../../src/domain/model/campaign.ts";
import type { BattleReportSource } from "../../src/domain/ports/battleReportSource.ts";
import type { RepeatableRandom } from "../../src/domain/ports/randomSource.ts";
import type { BandStart } from "../../src/domain/rules/bandStart.ts";
import type { Change } from "../changes/change.ts";

/**
 * The game as campaigns are played in it: its rules and content, with some numbers changed perhaps, and whatever fights its battles.
 * All that the simulator knows of the game is what this gives, so neither new rules nor another battle engine change the simulator.
 */
export interface World {
  /** The rules and the content, with these dice. */
  readonly context: (random: RepeatableRandom) => CampaignContext;
  /** What fights the battles, with these dice. */
  readonly battles: (random: RepeatableRandom) => BattleReportSource;
  /** All of the content that can make a difference to a battle, beside who fights whom over what: while it is the same, so is what comes of them. */
  readonly foughtWith: unknown;
  /** A campaign to be played by commands, as the game plays it. */
  readonly open: (context: CampaignContext, state: CampaignState) => CampaignSession;
  /** What a band has as its campaign begins. */
  readonly start: BandStart;
  readonly dice: (seed: number) => RepeatableRandom;
}

/** The world with these numbers of its content changed. */
export type WorldWith = (changes: readonly Change[]) => World;
