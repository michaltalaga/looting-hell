import { selectionOnArrival } from "./goTo";
import type { Command, CommandHandler } from "./command";
import { accepted, refused, requirePhase } from "./command";

/** Takes a mission off the board, or straight from home, and goes to the muster to choose who goes on it. */
export const chooseMission: CommandHandler<Extract<Command, { type: "chooseMission" }>> = (state, command, context) => {
  const wrongPhase = state.phase === "camp" ? null : requirePhase(state, "board");
  if (wrongPhase) return refused(wrongPhase);
  const offered = context.missions.missionsFor(state.warband.typeId).some((mission) => mission.id === command.missionId);
  if (!offered) return refused({ code: "unknownMission", missionId: command.missionId });
  return accepted(
    { ...state, phase: "muster", missionId: command.missionId, musterSelection: selectionOnArrival(state, context) },
    { type: "missionChosen", missionId: command.missionId },
    { type: "phaseChanged", phase: "muster" },
  );
};
