import type { BattleFighter } from "../../../domain/battle/battleState";
import type { BattleRules, StrikeOutcome } from "../../../domain/battle/ports/battleRules";
import type { GridSpace } from "../../../domain/battle/ports/gridSpace";
import type { TacticalRules } from "../../../domain/battle/ports/tacticalRules";
import type { RandomSource } from "../../../domain/ports/randomSource";
import { FIGHT, MOVE } from "../../standard/stats";

/** Cells a fighter walks in an activation for each point of Move. */
const STEPS_PER_MOVE = 1;
/** How many cells away a fighter sees at night, where nothing blocks its view. */
const SIGHT_RANGE = 8;
/** Fighters strike only the cells next to theirs. */
const MELEE_REACH = 1;

/** Placeholder numbers for a turn-based fight: Move in cells, sight at night, and the plain fight's strike with the edge added to Fight. */
export class StandardTacticalRules implements TacticalRules {
  private readonly fight: BattleRules;

  constructor(fight: BattleRules) {
    this.fight = fight;
  }

  steps(fighter: BattleFighter): number {
    return Math.max(1, (fighter.stats[MOVE.id] ?? 0) * STEPS_PER_MOVE);
  }

  sees(viewer: BattleFighter, target: BattleFighter, space: GridSpace): boolean {
    return space.distance(viewer.at, target.at) <= SIGHT_RANGE && space.canSee(viewer.at, target.at);
  }

  reach(_fighter: BattleFighter): number {
    return MELEE_REACH;
  }

  strike(attacker: BattleFighter, defender: BattleFighter, edge: number, random: RandomSource): StrikeOutcome {
    const sharpened = { ...attacker, stats: { ...attacker.stats, [FIGHT.id]: (attacker.stats[FIGHT.id] ?? 0) + edge } };
    return this.fight.strike(sharpened, defender, random);
  }
}
