import type { CampaignContext } from "../../src/application/campaignContext.ts";
import type { Command, Outcome } from "../../src/application/commands/command.ts";
import type { CampaignState } from "../../src/domain/model/campaign.ts";
import type { Practice } from "./practice.ts";
import type { Style } from "./styles.ts";

/** What a player has before them as they decide: the campaign as it stands, what they know of the game, and how they play. */
export interface Seat {
  readonly context: CampaignContext;
  readonly state: CampaignState;
  readonly practice: Practice;
  readonly style: Style;
  /** The type of fighter they never hire, to see what it is missed for; null when they hire anybody. */
  readonly without: string | null;
  /** What would come of a command, which isn't given. */
  readonly foresee: (command: Command) => Outcome;
}

/** The same seat with the campaign as that command would leave it; null where the game doesn't allow it now. */
export function after(seat: Seat, command: Command): Seat | null {
  const outcome = seat.foresee(command);
  return outcome.ok ? { ...seat, state: outcome.state } : null;
}
