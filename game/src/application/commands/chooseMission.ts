import { selectionOnArrival } from "./goTo";
import type { Command, CommandHandler } from "./command";
import { accepted, refused, requirePhase } from "./command";

/** Picks a mission from those on offer and goes to the muster to choose who goes on it. */
export const chooseMission: CommandHandler<Extract<Command, { type: "chooseMission" }>> = (state, command, context) => {
  const wrongPhase = requirePhase(state, "camp");
  if (wrongPhase) return refused(wrongPhase);
  const offered = context.missions.missionsFor(state.warband.typeId).some((mission) => mission.id === command.missionId);
  if (!offered) return refused({ code: "unknownMission", missionId: command.missionId });
  return accepted(
    { ...state, phase: "muster", missionId: command.missionId, musterSelection: selectionOnArrival(state, context) },
    { type: "missionChosen", missionId: command.missionId },
    { type: "phaseChanged", phase: "muster" },
  );
};
