import type { CampaignState } from "../../domain/model/campaign";
import type { Fighter } from "../../domain/model/fighter";
import { isRecovering } from "../../domain/model/fighter";
import type { CampaignContext } from "../campaignContext";
import { warbandTypeOf } from "../campaignContext";
import type { LinedUpFighterModel } from "../view/viewModel";
import { figureInBand } from "./figures";
import { fighterLevel, injuryName } from "./words";

/** A fighter of the band as its line-ups show them, in camp and where a team is picked. */
export function linedUpFighter(fighter: Fighter, state: CampaignState, context: CampaignContext): LinedUpFighterModel {
  const injuries = fighter.condition.kind === "recovering" ? [fighter.condition.injuryId, ...fighter.lastingInjuries] : fighter.lastingInjuries;
  return {
    fighterId: fighter.id,
    recruitId: fighter.recruitId,
    lastingInjuries: fighter.lastingInjuries,
    name: fighter.name,
    figure: figureInBand(fighter.name, fighter, warbandTypeOf(context, state.warband.typeId)),
    recovering: isRecovering(fighter),
    level: fighterLevel(fighter.advances),
    advances: fighter.advances,
    wounds: injuries.map((id) => injuryName(context, id).toLowerCase()),
  };
}
