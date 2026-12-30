import type { CampaignState } from "../../domain/model/campaign";
import type { Fighter } from "../../domain/model/fighter";
import type { CampaignContext } from "../campaignContext";
import { warbandTypeOf } from "../campaignContext";
import type { LinedUpFighterModel } from "../view/viewModel";
import { figureInBand } from "./figures";
import { isInBed, whoIsSeen } from "./whoIsSeen";
import { fighterLevel, injuryName, missesMissions } from "./words";

/** What is said of whoever has mended, going by the days in bed, and yet doesn't get up. */
const KEPT_IN_BED = "Kept in bed";

/** A fighter of the band as its line-ups show them, in camp and where a team is picked. */
export function linedUpFighter(fighter: Fighter, state: CampaignState, context: CampaignContext): LinedUpFighterModel {
  const ailment = fighter.swappedFor === undefined ? undefined : context.theme.mixUp?.ailment;
  const injuries = fighter.condition.kind === "recovering" ? [fighter.condition.injuryId, ...fighter.lastingInjuries] : fighter.lastingInjuries;
  return {
    fighterId: fighter.id,
    ...whoIsSeen(fighter),
    name: fighter.name,
    figure: figureInBand(fighter.name, fighter, warbandTypeOf(context, state.warband.typeId)),
    recovering: isInBed(fighter),
    level: fighterLevel(fighter.advances),
    advances: fighter.advances,
    wounds: [...injuries.map((id) => injuryName(context, id)), ...(ailment ? [ailment] : [])].map((wound) => wound.toLowerCase()),
  };
}

/** What keeps a fighter in bed, such as "Misses 2 missions"; null for one who is up. */
export function bedNote(fighter: Fighter, state: CampaignState, context: CampaignContext): string | null {
  if (fighter.condition.kind === "recovering") return missesMissions(fighter.condition.battlesToMiss, state, context);
  return fighter.swappedFor === undefined ? null : KEPT_IN_BED;
}
