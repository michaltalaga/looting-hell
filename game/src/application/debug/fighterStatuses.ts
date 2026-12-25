import { applyEvents } from "../../domain/applyEvent";
import type { StateEvent } from "../../domain/events";
import type { CampaignState } from "../../domain/model/campaign";
import type { Fighter } from "../../domain/model/fighter";
import type { Refusal } from "../../domain/model/refusal";
import { injured, uninjured } from "../../domain/rules/injuries";
import type { InjuryDefinition, Ruleset } from "../../domain/rules/ruleset";
import { succession } from "../../domain/rules/succession";
import type { CampaignContext } from "../campaignContext";
import { wagesOf, warbandTypeOf } from "../campaignContext";

/**
 * Something that may be the matter with a fighter, such as a wound or wages owed, which whoever makes the game gives and takes
 * away to see what the game makes of it, without the battles it would take. What happens is what happens in the game.
 */
export interface FighterStatus {
  readonly id: string;
  readonly name: string;
  isOn(fighter: Fighter): boolean;
  /** Why this fighter can't have it; null where they can. */
  refusal(fighter: Fighter, state: CampaignState, context: CampaignContext): Refusal | null;
  give(fighter: Fighter, state: CampaignState, context: CampaignContext): readonly StateEvent[];
  takeAway(fighter: Fighter, state: CampaignState, context: CampaignContext): readonly StateEvent[];
}

/** Every status a fighter may have under a ruleset: laid up, marked for good, owed wages, and dead last. */
export function fighterStatuses({ injuries }: Pick<Ruleset, "injuries">): readonly FighterStatus[] {
  const ofKind = (kind: InjuryDefinition["outcome"]["kind"]) => injuries.filter(({ outcome }) => outcome.kind === kind).map(injuryStatus);
  return [...ofKind("missBattles"), ...ofKind("lasting"), OWED_WAGES, ...ofKind("dead")];
}

function injuryStatus(injury: InjuryDefinition): FighterStatus {
  return {
    id: injury.id,
    name: injury.name,
    isOn: ({ condition, lastingInjuries }) => lastingInjuries.includes(injury.id) || (condition.kind === "recovering" && condition.injuryId === injury.id),
    refusal: () => null,
    give: (fighter, state, context) => {
      const events = injured(fighter, injury, context.ruleset.stats);
      return injury.outcome.kind === "dead" ? [...events, ...newLeader(applyEvents(state, events), context)] : events;
    },
    takeAway: (fighter, _state, context) => uninjured(fighter, injury, context.ruleset.stats),
  };
}

/** Who leads the band from now on, where its leader is gone. */
function newLeader({ warband }: CampaignState, context: CampaignContext): readonly StateEvent[] {
  const succeeded = succession(context.ruleset.succession, warbandTypeOf(context, warband.typeId), warband.fighters);
  return succeeded ? [succeeded] : [];
}

/** The pay for one mission, as if the coffer had come up short. */
const OWED_WAGES: FighterStatus = {
  id: "owed-wages",
  name: "Owed wages",
  isOn: ({ owed = 0 }) => owed > 0,
  refusal: (fighter, state, context) => (missionPay(fighter, state, context) > 0 ? null : { code: "takesNoWage", fighterId: fighter.id }),
  give: (fighter, state, context) => [{ type: "wagesOwed", fighterId: fighter.id, amount: missionPay(fighter, state, context) }],
  takeAway: ({ id }) => [{ type: "wagesOwed", fighterId: id, amount: 0 }],
};

function missionPay(fighter: Fighter, { warband }: CampaignState, context: CampaignContext): number {
  return wagesOf(context, warband.typeId)(fighter).mission;
}
