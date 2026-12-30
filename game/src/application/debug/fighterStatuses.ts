import { applyEvents } from "../../domain/applyEvent";
import type { StateEvent } from "../../domain/events";
import type { CampaignState } from "../../domain/model/campaign";
import type { Fighter } from "../../domain/model/fighter";
import type { MixUp } from "../../domain/model/mixUp";
import type { Refusal } from "../../domain/model/refusal";
import type { Theme } from "../../domain/model/theme";
import { findDead, leads } from "../../domain/model/warband";
import { pickFrom } from "../../domain/ports/randomSource";
import { injured, uninjured } from "../../domain/rules/injuries";
import type { InjuryDefinition, InjuryOutcome, Ruleset } from "../../domain/rules/ruleset";
import { steppingDown, succession } from "../../domain/rules/succession";
import type { CampaignContext } from "../campaignContext";
import { wagesOf, warbandTypeOf } from "../campaignContext";
import { amountOrRange, missesMissions, money } from "../presenters/words";

/**
 * Something that may be the matter with a fighter, such as a wound or wages owed, which whoever makes the game gives and takes
 * away to see what the game makes of it, without the battles it would take. What happens is what happens in the game.
 */
export interface FighterStatus {
  readonly id: string;
  readonly name: string;
  /** Of the statuses that share one, a fighter has one at a time: a new wound takes the place of the last. */
  readonly slot?: string;
  isOn(fighter: Fighter, state: CampaignState): boolean;
  /** Why this fighter can't be given it, or freed of it; null where they can. */
  refusal(fighter: Fighter, state: CampaignState, context: CampaignContext): Refusal | null;
  /** What comes of it for this fighter, in words. */
  outcome(fighter: Fighter, state: CampaignState, context: CampaignContext): string;
  give(fighter: Fighter, state: CampaignState, context: CampaignContext): readonly StateEvent[];
  takeAway(fighter: Fighter, state: CampaignState, context: CampaignContext): readonly StateEvent[];
}

/** Every status a fighter may have under a ruleset and in a theme: laid up, marked for good, owed wages, left in hell, and dead last. */
export function fighterStatuses({ ruleset: { injuries }, theme: { mixUp } }: { readonly ruleset: Pick<Ruleset, "injuries">; readonly theme: Pick<Theme, "mixUp"> }): readonly FighterStatus[] {
  return [
    ...[...ofKind("missBattles", injuries).map(woundStatus), ...ofKind("lasting", injuries).map(markStatus), OWED_WAGES, ...(mixUp ? [leftInHell(mixUp)] : [])].map(notForTheDead),
    ...ofKind("dead", injuries).map(deadStatus),
  ];
}

type InjuryOf<K extends InjuryOutcome["kind"]> = InjuryDefinition & { readonly outcome: Extract<InjuryOutcome, { kind: K }> };

function ofKind<K extends InjuryOutcome["kind"]>(kind: K, injuries: readonly InjuryDefinition[]): readonly InjuryOf<K>[] {
  return injuries.filter((injury): injury is InjuryOf<K> => injury.outcome.kind === kind);
}

/** The dead can only be brought back: nothing else becomes of them. */
function notForTheDead(status: FighterStatus): FighterStatus {
  return { ...status, refusal: (fighter, state, context) => (findDead(state.warband, fighter.id) ? { code: "fighterDead", fighterId: fighter.id } : status.refusal(fighter, state, context)) };
}

function woundStatus(injury: InjuryOf<"missBattles">): FighterStatus {
  return {
    id: injury.id,
    name: injury.name,
    slot: "wound",
    isOn: ({ condition }) => condition.kind === "recovering" && condition.injuryId === injury.id,
    refusal: () => null,
    outcome: (_fighter, state, context) => `Taken to a sickbed. ${missesMissions(injury.outcome.battles, state, context)}.`,
    give: (fighter, _state, context) => injured(fighter, injury, context.ruleset.stats),
    takeAway: (fighter, _state, context) => uninjured(fighter, injury, context.ruleset.stats),
  };
}

function markStatus(injury: InjuryOf<"lasting">): FighterStatus {
  const { statId, amount } = injury.outcome;
  return {
    id: injury.id,
    name: injury.name,
    isOn: ({ lastingInjuries }) => lastingInjuries.includes(injury.id),
    refusal: () => null,
    outcome: (_fighter, _state, { ruleset }) => `${amountOrRange(amount, amount)} ${ruleset.stats.find(({ id }) => id === statId)?.label ?? statId} for good. Stays up and fights.`,
    give: (fighter, _state, context) => injured(fighter, injury, context.ruleset.stats),
    // A mark may be had twice.
    takeAway: (fighter, _state, context) => fighter.lastingInjuries.filter((id) => id === injury.id).flatMap(() => uninjured(fighter, injury, context.ruleset.stats)),
  };
}

function deadStatus(injury: InjuryOf<"dead">): FighterStatus {
  return {
    id: injury.id,
    name: injury.name,
    isOn: ({ id }, { warband }) => findDead(warband, id) !== undefined,
    refusal: () => null,
    outcome: (fighter, { warband }, context) => `Dies and gets a grave in the camp's cemetery${leads(warbandTypeOf(context, warband.typeId), fighter) ? "; another then leads the band" : ""}. Can be brought back.`,
    give: (fighter, state, context) => {
      const events = injured(fighter, injury, context.ruleset.stats);
      return [...events, ...newLeader(applyEvents(state, events), context)];
    },
    takeAway: ({ id: fighterId }, state, context) => {
      const risen: StateEvent = { type: "fighterRaised", fighterId };
      const after = applyEvents(state, [risen]);
      const { typeId, fighters } = after.warband;
      return [risen, ...steppingDown(warbandTypeOf(context, typeId), fighters, fighterId), ...newLeader(after, context)];
    },
  };
}

/** One of the enemy was brought home in their place. */
function leftInHell({ foes }: MixUp): FighterStatus {
  return {
    id: "left-in-hell",
    name: "Left in Hell",
    isOn: ({ swappedFor }) => swappedFor !== undefined,
    refusal: () => null,
    outcome: ({ name }) => `A devil lies in the bed of ${name}, who is in one in Hell until a mission brings them home.`,
    give: ({ id: fighterId }, _state, { random }) => [{ type: "fighterSwapped", fighterId, foe: pickFrom(random, foes) }],
    takeAway: ({ id: fighterId }) => [{ type: "fighterFetched", fighterId }],
  };
}

/** Who leads the band from now on, where nobody does. */
function newLeader({ warband }: CampaignState, context: CampaignContext): readonly StateEvent[] {
  const succeeded = succession(context.ruleset.succession, warbandTypeOf(context, warband.typeId), warband.fighters);
  return succeeded ? [succeeded] : [];
}

/** The pay for one mission, as if the coffer had come up short. */
const OWED_WAGES: FighterStatus = {
  id: "owed-wages",
  name: "Owed wages",
  isOn: ({ owed = 0 }) => owed > 0,
  refusal: (fighter, state, context) => (fighter.owed || missionPay(fighter, state, context) > 0 ? null : { code: "takesNoWage", fighterId: fighter.id }),
  outcome: (fighter, state, context) => `Owed ${money(missionPay(fighter, state, context), context)}. Until it's paid, no hiring or building.`,
  give: (fighter, state, context) => [{ type: "wagesOwed", fighterId: fighter.id, amount: missionPay(fighter, state, context) }],
  takeAway: ({ id }) => [{ type: "wagesOwed", fighterId: id, amount: 0 }],
};

function missionPay(fighter: Fighter, { warband }: CampaignState, context: CampaignContext): number {
  return wagesOf(context, warband.typeId)(fighter).mission;
}
