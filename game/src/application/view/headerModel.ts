import type { CampaignState, Phase } from "../../domain/model/campaign";
import type { CampaignContext } from "../campaignContext";
import { upkeepBill } from "../queries";
import { billTotal } from "../../domain/rules/ruleset";
import type { Intent } from "./intent";
import type { HeaderModel, StepModel } from "./viewModel";
import { money, plural, signed } from "./words";

const LOOP: readonly Phase[] = ["aftermath", "camp", "board", "muster"];
const BATTLE_STEP_LABEL = "Battle";

export function headerModel(state: CampaignState, context: CampaignContext): HeaderModel {
  return {
    warbandName: state.warband.name,
    summary: `${plural(state.warband.fighters.length, "fighter", "fighters")} · ${plural(state.warband.battlesPlayed, "mission", "missions")} done`,
    fundsLabel: money(state.funds, context),
    fundsNote: fundsNote(state, context),
    steps: [
      ...LOOP.map((phase) => step(phase, state, context)),
      { label: BATTLE_STEP_LABEL, status: "upcoming", intent: null },
    ],
  };
}

function fundsNote(state: CampaignState, context: CampaignContext): string {
  switch (state.phase) {
    case "aftermath":
      return `${signed(state.lastAftermath?.fundsGained ?? 0)} from this mission`;
    case "camp":
    case "board":
      return `Arrived with ${state.ledger.opening}`;
    case "muster":
      return `Due after: ${billTotal(upkeepBill(context, state, state.musterSelection))}`;
  }
}

function step(phase: Phase, state: CampaignState, context: CampaignContext): StepModel {
  const position = LOOP.indexOf(phase) - LOOP.indexOf(state.phase);
  const status = position === 0 ? "current" : position < 0 ? "done" : "upcoming";
  return { label: context.theme.skin.phaseNames[phase], status, intent: stepIntent(phase, state.phase, Boolean(state.missionId)) };
}

/** Only the moves the loop allows: between home, the board and the muster, the last for a mission already chosen. */
function stepIntent(target: Phase, current: Phase, missionChosen: boolean): Intent | null {
  if (target === "aftermath" || current === "aftermath" || target === current) return null;
  return target !== "muster" || missionChosen ? { type: "goTo", phase: target } : null;
}
