import type { BattleFighter } from "../../../../domain/battle/battleState";
import { hasPrize } from "../../../../domain/battle/prize";
import type { Point } from "../../../../domain/battle/point";
import type { Walk } from "../../../../domain/battle/ports/gridSpace";
import type { TacticalKnowledge } from "../../../../domain/battle/ports/tacticalRules";
import { bestStrike } from "../../../../domain/battle/strikes";
import type { Activation, TacticalState } from "../../../../domain/battle/tacticalState";
import { having } from "../../../../domain/battle/tacticalState";
import type { Effort } from "../../../../domain/battle/ports/turnAllowance";
import { turnLeft } from "../../../../domain/battle/turnLeft";
import { walksOf } from "../../../../domain/battle/walks";
import { goalsAhead } from "../goalSign";
import { dangerFrom } from "./danger";
import { shareOfWounds } from "./shareOfWounds";

/** What a share of a fighter's own wounds lost weighs against the same share of an enemy's. With this and the worth of a step nearer, of those tried, the fewest fell and as many battles were won as with any. */
const CAUTION = 1;
/** Rounds after which nobody holds back any more, so that no two sides wait for each other for good. */
const PATIENCE = 25;
/** What felling an enemy is worth on top of their wounds: they strike no more. */
const FELLED = 0.5;
/** What a step nearer to the enemy is worth to whoever can't strike, and one nearer to the way out to whoever has the prize. */
const NEARER = 0.05;
const NEARER_HOME = 0.08;

/** What somebody may do now: walk first, or stay, and then strike somebody with all they have left, or nobody. */
export interface Move {
  readonly walk: Walk | null;
  readonly target: BattleFighter | null;
}

/** The move that does the most to the enemy for what they may do back, of all places the one acting can walk to, or, once they have walked, from where they are. */
export function bestMove(state: TacticalState, activation: Activation, acting: BattleFighter, enemies: readonly BattleFighter[], knowledge: TacticalKnowledge, { mayWalk }: { readonly mayWalk: boolean }): Move {
  const { battle, round } = state;
  const { space } = knowledge;
  const danger = dangerFrom(state, acting, enemies, knowledge);
  const caution = CAUTION * Math.max(0, 1 - round / PATIENCE);
  const wayTo = hasPrize(battle, acting) ? goalsAhead(state, acting.sideId, new Set(), knowledge.goals)[0]?.at : undefined;
  const gapAt = (at: Point) => Math.min(...enemies.map((enemy) => space.distance(at, enemy.at)));
  const cost = (at: Point) => caution * danger(at) + (wayTo ? NEARER_HOME * space.distance(at, wayTo) : NEARER * gapAt(at));
  const walks = mayWalk ? walksOf(battle, acting, turnLeft(battle, acting, activation, knowledge).steps, knowledge) : [];
  const places = [null, ...walks].map((walk) => ({ walk, cost: cost(walk?.to ?? acting.at) })).toSorted((one, other) => one.cost - other.cost);
  let best: Move & { readonly worth: number } = { walk: null, target: null, worth: -Infinity };
  for (const { walk, cost: costs } of places) {
    // Places come cheapest first, so none after this one can be worth more.
    if (1 + FELLED - costs <= best.worth) break;
    const there = walk ? { ...acting, at: walk.to } : acting;
    const by = walk ? having(activation, { type: "walk", steps: walk.steps }) : activation;
    const { target, gain } = bestTarget(state, there, turnLeft(battle, acting, by, knowledge).effort, enemies, knowledge);
    if (gain - costs > best.worth) best = { walk, target, worth: gain - costs };
  }
  return best;
}

/** Whom to strike from there with what is left, and what comes of it on average. */
function bestTarget(state: TacticalState, there: BattleFighter, effort: Effort, enemies: readonly BattleFighter[], knowledge: TacticalKnowledge): { readonly target: BattleFighter | null; readonly gain: number } {
  let best: { readonly target: BattleFighter | null; readonly gain: number } = { target: null, gain: 0 };
  for (const enemy of enemies) {
    const plan = bestStrike(state, there, enemy, effort, knowledge);
    if (!plan) continue;
    const share = shareOfWounds(plan.wounds, enemy);
    const gain = share + (share === 1 ? FELLED : 0);
    if (gain > best.gain) best = { target: enemy, gain };
  }
  return best;
}
