import type { Command, CommandHandler } from "./command";
import { accepted, refused } from "./command";

/** Moves between the home and the board of missions, or back to either from the muster. The muster is entered by choosing a mission, the aftermath left with enterCamp. */
export const goTo: CommandHandler<Extract<Command, { type: "goTo" }>> = (state, command) => {
  if (state.phase === "aftermath" || state.phase === command.phase) {
    return refused({ code: "wrongPhase", expected: command.phase === "camp" ? "muster" : "camp", actual: state.phase });
  }
  return accepted({ ...state, phase: command.phase }, { type: "phaseChanged", phase: command.phase });
};
