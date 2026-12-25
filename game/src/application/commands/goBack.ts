import { applyEvents } from "../../domain/applyEvent";
import { fighterUpdates } from "../fighterUpdates";
import type { Command, CommandHandler } from "./command";

/** Puts the campaign back to how it stood after an earlier step, its fighters as their types are now. */
export const goBack: CommandHandler<Extract<Command, { type: "goBack" }>> = (_state, { to, campaign }, context) => {
  const updates = fighterUpdates(campaign, context);
  return { ok: true, state: applyEvents(campaign, updates), events: [{ type: "wentBack", to }, ...updates] };
};
