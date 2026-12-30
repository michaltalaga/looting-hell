import type { DebugTool } from "../application/debug/debugTools";
import { STANDARD_DEBUG_TOOLS } from "../application/debug/debugTools";
import type { ImprovementTool } from "../application/debug/improvementTools";
import { IMPROVEMENT_TOOLS } from "../application/debug/improvementTools";
import type { MilestoneKind } from "../application/debug/milestones";
import { MILESTONES } from "../application/debug/milestones";
import type { BandStart } from "../domain/rules/bandStart";
import { BAND_STARTS } from "../rules/starts/bandStarts";

/**
 * Everything of the game that an admin has and a player doesn't. All of it hangs on one answer, whether an admin plays
 * (`adminAccess.ts`), so an admin has the same wherever they play. A new one is a line here, never a question of its own
 * about who plays. Only the content editor, opened from a fighter's card, needs more: a computer that has it.
 */
export interface AdminOptions {
  /** What is offered on every screen between fights, such as adding gold. */
  readonly debugTools: readonly DebugTool[];
  /** What of the band's past is changed by hand on those screens, such as the relics it has and the missions it has done. */
  readonly milestones: readonly MilestoneKind[];
  /** Whether fighters are given statuses by hand, on their cards: a wound, wages owed, death. */
  readonly givesStatuses: boolean;
  /** What is done to a building on its card, such as removing it. */
  readonly improvementTools: readonly ImprovementTool[];
  /** Whether villagers are told on their cards what to do next. */
  readonly promptsVillagers: boolean;
  /** Whether a battle is ended as picked: who wins, and what becomes of whoever falls. */
  readonly endsBattles: boolean;
  /** Whether there is a way back to earlier moments, of the campaign and of a battle. */
  readonly goesBack: boolean;
  /** The ways a new band may start, whichever game it is; none beyond those every player has. */
  readonly starts: readonly BandStart[];
}

const ADMINS: AdminOptions = {
  debugTools: STANDARD_DEBUG_TOOLS,
  milestones: MILESTONES,
  givesStatuses: true,
  improvementTools: IMPROVEMENT_TOOLS,
  promptsVillagers: true,
  endsBattles: true,
  goesBack: true,
  starts: BAND_STARTS,
};

const PLAYERS: AdminOptions = {
  debugTools: [],
  milestones: [],
  givesStatuses: false,
  improvementTools: [],
  promptsVillagers: false,
  endsBattles: false,
  goesBack: false,
  starts: [],
};

/** What whoever plays is given of it. */
export const adminOptions = (isAdmin: boolean): AdminOptions => (isAdmin ? ADMINS : PLAYERS);
