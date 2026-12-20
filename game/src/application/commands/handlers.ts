import type { CampaignState } from "../../domain/model/campaign";
import type { CampaignContext } from "../campaignContext";
import { chooseMission } from "./chooseMission";
import type { Command, CommandHandler, CommandType, Outcome } from "./command";
import { enterCamp } from "./enterCamp";
import { goTo } from "./goTo";
import { grantFunds } from "./grantFunds";
import { heal } from "./heal";
import { hire } from "./hire";
import { raise } from "./raise";
import { recordBattle } from "./recordBattle";
import { toggleMuster } from "./toggleMuster";

/** One handler per command type. Adding a command means adding one entry here. */
export type CommandHandlers = { readonly [T in CommandType]: CommandHandler<Extract<Command, { type: T }>> };

export const STANDARD_COMMAND_HANDLERS: CommandHandlers = {
  hire,
  heal,
  raise,
  goTo,
  chooseMission,
  toggleMuster,
  recordBattle,
  enterCamp,
  grantFunds,
};

export function handle(handlers: CommandHandlers, state: CampaignState, command: Command, context: CampaignContext): Outcome {
  const handler = handlers[command.type] as CommandHandler<Command>;
  return handler(state, command, context);
}
