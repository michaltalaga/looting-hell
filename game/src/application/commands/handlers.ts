import type { CampaignState } from "../../domain/model/campaign";
import type { CampaignContext } from "../campaignContext";
import { chooseMission } from "./chooseMission";
import type { Command, CommandHandler, CommandType, Outcome } from "./command";
import { enterCamp } from "./enterCamp";
import { goBack } from "./goBack";
import { goTo } from "./goTo";
import { grantFunds } from "./grantFunds";
import { heal } from "./heal";
import { hire } from "./hire";
import { joinBattle } from "./joinBattle";
import { keepMoment } from "./keepMoment";
import { openWay } from "./openWay";
import { raise } from "./raise";
import { recordBattle } from "./recordBattle";
import { removeImprovement } from "./removeImprovement";
import { setMilestones } from "./setMilestones";
import { setStatuses } from "./setStatuses";
import { tearDown } from "./tearDown";
import { toggleMuster } from "./toggleMuster";
import { updateFighters } from "./updateFighters";

/** One handler per command type. Adding a command means adding one entry here. */
export type CommandHandlers = { readonly [T in CommandType]: CommandHandler<Extract<Command, { type: T }>> };

export const STANDARD_COMMAND_HANDLERS: CommandHandlers = {
  hire,
  heal,
  raise,
  tearDown,
  removeImprovement,
  goTo,
  chooseMission,
  openWay,
  toggleMuster,
  joinBattle,
  recordBattle,
  enterCamp,
  grantFunds,
  setStatuses,
  setMilestones,
  keepMoment,
  goBack,
  updateFighters,
};

export function handle(handlers: CommandHandlers, state: CampaignState, command: Command, context: CampaignContext): Outcome {
  const handler = handlers[command.type] as CommandHandler<Command>;
  return handler(state, command, context);
}
