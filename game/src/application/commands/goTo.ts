import { openingFight } from "../queries";
import type { Command, CommandHandler } from "./command";
import { accepted, refused } from "./command";

/** Moves between the home, the board of missions and the map of hell, or back to any of them from the muster. The muster is entered by choosing a mission, the aftermath left with enterCamp, and the fight a campaign opens with only by winning it. */
export const goTo: CommandHandler<Extract<Command, { type: "goTo" }>> = (state, command, context) => {
  if (state.phase === "aftermath" || state.phase === command.phase) {
    return refused({ code: "wrongPhase", expected: command.phase === "camp" ? "muster" : "camp", actual: state.phase });
  }
  if (openingFight(context, state)) return refused({ code: "noHomeYet" });
  return accepted(state, { type: "phaseChanged", phase: command.phase });
};
