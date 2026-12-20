import type { BattleFighter, SideId } from "../../../domain/battle/battleState";
import { findBattleFighter, isStanding } from "../../../domain/battle/battleState";
import type { TacticalController } from "../../../domain/battle/ports/tacticalController";
import type { TacticalKnowledge } from "../../../domain/battle/ports/tacticalRules";
import type { Point } from "../../../domain/battle/point";
import { seenBy } from "../../../domain/battle/sight";
import type { TacticalCommand } from "../../../domain/battle/tacticalCommand";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import { zoneOf } from "../../../domain/battle/tacticalState";
import { walksOf } from "../../../domain/battle/walks";

/**
 * The simplest computer player for a turn-based battle: it acts first with the fighter nearest an enemy
 * it can see, walks it as close as it can and strikes the weakest enemy within reach. Seeing no enemy,
 * it heads for where the other side set up, or else the middle of the board. It sees only what its
 * fighters see.
 */
export class TacticalAi implements TacticalController {
  decide(state: TacticalState, sideId: SideId, knowledge: TacticalKnowledge): TacticalCommand | null {
    if (state.phase !== "fighting" || state.sideToAct !== sideId) return null;
    const seen = seenBy(state.battle, sideId, knowledge.space, knowledge.tactics);
    const enemies = state.battle.fighters.filter((fighter) => seen.has(fighter.id));
    const acting = state.activation ? findBattleFighter(state.battle, state.activation.fighterId) : undefined;
    if (!state.activation || !acting) return this.activate(state, sideId, enemies, knowledge);
    const { space, tactics } = knowledge;
    const within = enemies.filter((enemy) => space.distance(acting.at, enemy.at) <= tactics.reach(acting));
    const weakest = [...within].sort((a, b) => a.woundsLeft - b.woundsLeft)[0];
    if (weakest && !state.activation.struck) return { type: "strike", sideId, fighterId: acting.id, targetId: weakest.id };
    if (state.activation.walked === 0) {
      const goal = nearest(acting.at, enemies.map((enemy) => enemy.at), knowledge) ?? centreOf(zoneOf(state, otherSide(state, sideId))) ?? middleOf(state);
      const to = this.closestWalk(state, acting, goal, knowledge);
      if (to) return { type: "walk", sideId, fighterId: acting.id, to };
    }
    return { type: "endActivation", sideId };
  }

  /** The fighter yet to act that stands nearest an enemy in sight, or the first yet to act. */
  private activate(state: TacticalState, sideId: SideId, enemies: readonly BattleFighter[], { space }: TacticalKnowledge): TacticalCommand | null {
    const ready = state.battle.fighters.filter((fighter) => fighter.sideId === sideId && isStanding(fighter) && !state.spent.includes(fighter.id));
    const gap = (fighter: BattleFighter) => Math.min(Infinity, ...enemies.map((enemy) => space.distance(fighter.at, enemy.at)));
    const chosen = [...ready].sort((a, b) => gap(a) - gap(b))[0];
    return chosen ? { type: "activate", sideId, fighterId: chosen.id } : null;
  }

  /** The cell the fighter can walk to that comes nearest the goal, if it comes nearer than where it stands. */
  private closestWalk(state: TacticalState, fighter: BattleFighter, goal: Point, knowledge: TacticalKnowledge): Point | null {
    const { space, tactics } = knowledge;
    let best: { to: Point; gap: number } | null = null;
    for (const walk of walksOf(state.battle, fighter, tactics.steps(fighter), knowledge)) {
      const gap = space.distance(walk.to, goal);
      if (!best || gap < best.gap) best = { to: walk.to, gap };
    }
    return best && best.gap < space.distance(fighter.at, goal) ? best.to : null;
  }
}

function nearest(from: Point, spots: readonly Point[], { space }: TacticalKnowledge): Point | null {
  let found: Point | null = null;
  for (const spot of spots) if (!found || space.distance(from, spot) < space.distance(from, found)) found = spot;
  return found;
}

function otherSide(state: TacticalState, sideId: SideId): SideId {
  return state.battle.sides.find((side) => side.id !== sideId)?.id ?? sideId;
}

function middleOf(state: TacticalState): Point {
  return { x: state.battle.board.width / 2, z: state.battle.board.depth / 2 };
}

function centreOf(cells: readonly Point[]): Point | null {
  if (cells.length === 0) return null;
  return { x: cells.reduce((sum, cell) => sum + cell.x, 0) / cells.length, z: cells.reduce((sum, cell) => sum + cell.z, 0) / cells.length };
}
