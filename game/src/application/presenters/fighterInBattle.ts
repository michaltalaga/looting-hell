import type { CampaignState } from "../../domain/model/campaign";
import type { CampaignContext } from "../campaignContext";
import { previewMuster } from "../queries";
import type { RosterRowModel } from "../view/viewModel";
import { rosterRow } from "./campModel";
import { fighterFacts } from "./fighterFacts";

/** One of the team on its mission, as the camp's card tells of them, with the numbers and gear they fight with: what the home adds is among them. Nothing can be done for them meanwhile. Null for anybody else. */
export function fighterInBattle(fighterId: string, state: CampaignState, context: CampaignContext): RosterRowModel | null {
  const fighter = state.warband.fighters.find(({ id }) => id === fighterId);
  const drafted = previewMuster(context, state).draft.fighters.find(({ id }) => id === fighterId);
  if (!fighter || !drafted) return null;
  const { stats, statChanges } = drafted;
  const facts = fighterFacts({ stats, statChanges, abilities: fighter.abilities, advances: fighter.advances, equipment: drafted.equipment.map(({ equipmentId }) => equipmentId) }, context);
  return { ...rosterRow(fighter, [], state, context), facts, action: null, wage: "" };
}
