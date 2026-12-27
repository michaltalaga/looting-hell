import type { BattleFighterId, BattleState, SideId } from "../../../domain/battle/battleState";
import { isStanding } from "../../../domain/battle/battleState";
import type { TacticalKnowledge } from "../../../domain/battle/ports/tacticalRules";
import type { Point } from "../../../domain/battle/point";

/** Whoever of the player's comes this near to where an enemy was last seen, in cells, finds nobody there. */
const LOOKED_INTO = 3;

/** Where the enemies were as a side lost sight of them, until it sees them again, they fall, or somebody has come to look. */
export class LastSeen {
  private readonly spots = new Map<BattleFighterId, Point>();
  private readonly inSight = new Set<BattleFighterId>();

  /** Where those stood whom the side doesn't see now. */
  get places(): readonly Point[] {
    return [...this.spots].flatMap(([id, at]) => (this.inSight.has(id) ? [] : [at]));
  }

  /** Looks at the battle as it is now, with those the side sees. */
  look({ fighters }: BattleState, sideId: SideId, seen: ReadonlySet<BattleFighterId>, { space }: Pick<TacticalKnowledge, "space">): void {
    this.inSight.clear();
    const own = fighters.filter((fighter) => fighter.sideId === sideId && isStanding(fighter));
    for (const enemy of fighters) {
      if (enemy.sideId === sideId) continue;
      const spot = this.spots.get(enemy.id);
      if (seen.has(enemy.id)) {
        this.inSight.add(enemy.id);
        this.spots.set(enemy.id, enemy.at);
      } else if (spot && (!isStanding(enemy) || own.some(({ at }) => space.distance(at, spot) <= LOOKED_INTO && space.canSee(at, spot)))) {
        this.spots.delete(enemy.id);
      }
    }
  }

  /** Knows of nobody any more. */
  forget(): void {
    this.spots.clear();
    this.inSight.clear();
  }
}
