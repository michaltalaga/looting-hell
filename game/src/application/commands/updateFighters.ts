import { fighterUpdates } from "../fighterUpdates";
import type { Command, CommandHandler } from "./command";
import { accepted } from "./command";

/** Brings every fighter up to date with their type, where it has been changed since. */
export const updateFighters: CommandHandler<Extract<Command, { type: "updateFighters" }>> = (state, _command, context) => accepted(state, ...fighterUpdates(state, context));
