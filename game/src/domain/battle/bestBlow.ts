import { askingsOf } from "./askings";
import type { BattleFighter } from "./battleState";
import { dreadOf } from "./dread";
import type { StrikeOdds, StrikePlan, TacticalKnowledge } from "./ports/tacticalRules";
import { bestStrike, expectedWounds, isStandingAfter } from "./strikes";
import type { Activation, TacticalState } from "./tacticalState";
import { hasAskedFor } from "./tacticalState";
import type { Trait } from "./trait";
import { traitsInBlow } from "./traits";
import { turnLeft } from "./turnLeft";

/** Turns of theirs that somebody struck down would have had yet, as far as it is worth counting. */
const TURNS_SPARED = 2;

/**
 * How whoever acts best strikes this enemy now, for a side that nobody leads by hand: the trait to ask for, or undefined for a
 * plain blow. Each way is weighed by the wounds of all they have left to give, and by what the first blow does besides, in wounds as well.
 */
export function traitToAskFor(state: TacticalState, activation: Activation, fighter: BattleFighter, target: BattleFighter, knowledge: TacticalKnowledge): Trait | undefined {
  const asked = askingsOf(state, fighter, knowledge).filter(({ trait, kind }) => kind.asked === "blow" && !hasAskedFor(activation, trait.id));
  if (asked.length === 0) return undefined;
  const { effort } = turnLeft(state.battle, fighter, activation, knowledge);
  const dread = dreadOf(target, fighter, state, knowledge);

  const besides = ({ first }: StrikePlan) => {
    const blow = { state, battle: state.battle, attacker: fighter, defender: target, weapon: first.weapon, space: knowledge.space };
    const others = traitsInBlow(fighter, first.weapon, knowledge, first.trait).reduce((sum, { trait, kind }) => sum + (kind.worth?.(trait, first, blow, knowledge) ?? 0), 0);
    return others + chanceToFell(first, target) * TURNS_SPARED * dread;
  };
  /** What is taken by plain blows after one that isn't. */
  const since = ({ first, points }: StrikePlan) => {
    const hurt = { ...target, woundsLeft: Math.max(1, target.woundsLeft - expectedWounds(first)) };
    return bestStrike(state, fighter, hurt, { points: effort.points - points, blows: effort.blows - 1 }, knowledge)?.wounds ?? 0;
  };

  const plain = bestStrike(state, fighter, target, effort, knowledge);
  let best = { trait: undefined as Trait | undefined, worth: plain ? plain.wounds + besides(plain) : 0 };
  for (const { trait } of asked) {
    const plan = bestStrike(state, fighter, target, effort, knowledge, trait);
    const worth = plan ? plan.wounds + besides(plan) + since(plan) : 0;
    if (worth > best.worth) best = { trait, worth };
  }
  return best.trait;
}

function chanceToFell(odds: StrikeOdds, target: BattleFighter): number {
  return odds.hitChance * (1 - isStandingAfter(odds, target));
}
