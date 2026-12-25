import type { Command, CommandHandler } from "./command";
import { accepted, refused } from "./command";

/** Marks this moment of the campaign with a name, to go back to. */
export const keepMoment: CommandHandler<Extract<Command, { type: "keepMoment" }>> = (state, command) => {
  const name = command.name.trim();
  return name === "" ? refused({ code: "namelessMoment" }) : accepted(state, { type: "momentKept", name });
};
