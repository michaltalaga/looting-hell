import type { BattleFighter, BattleFighterId } from "../../domain/battle/battleState";
import { isStanding } from "../../domain/battle/battleState";
import type { Point } from "../../domain/battle/point";
import type { StageFrame } from "./boardStage";

/** The light each side's fighters stand in, in the order of sides: the player's a soft yellow, the enemy's red. */
export const SIDE_LIGHTS: readonly string[] = ["#ffdc80", "#ff4a34"];
/** How strong the light is of one who has acted already, next to one who may still act. */
const ACTED = 0.5;
/** How many seconds a light takes from its full strength to none, or back. */
const FADES_FOR = 0.9;

/** The light somebody stands in: where, in what colour, and how strong it is, from 0 (none) to 1. */
export interface FootLight {
  readonly at: Point;
  readonly colour: string;
  readonly strength: number;
}

/**
 * The light at each fighter's feet, whatever draws it: by its colour the player tells their own from the enemy, and by
 * how strong it is who may still act this round. It sinks as somebody has acted, rises again with the next round, and goes out as they fall.
 */
export class FootLights {
  private readonly strengths = new Map<BattleFighterId, number>();

  /** The lights as they are this many seconds after the last frame. Somebody not seen until now has theirs at once. */
  follow({ state: { fighters }, acted, sideIndex }: Pick<StageFrame, "state" | "acted" | "sideIndex">, seconds: number): readonly FootLight[] {
    const present = new Set(fighters.map(({ id }) => id));
    for (const id of this.strengths.keys()) if (!present.has(id)) this.strengths.delete(id);
    return fighters.flatMap((fighter) => {
      const strength = this.strengthen(fighter, acted.has(fighter.id), seconds);
      return strength > 0 ? [{ at: fighter.at, colour: SIDE_LIGHTS[sideIndex(fighter.sideId) % SIDE_LIGHTS.length] as string, strength }] : [];
    });
  }

  private strengthen(fighter: BattleFighter, hasActed: boolean, seconds: number): number {
    const wanted = !isStanding(fighter) ? 0 : hasActed ? ACTED : 1;
    const now = this.strengths.get(fighter.id) ?? wanted;
    const step = seconds / FADES_FOR;
    const next = Math.min(now + step, Math.max(now - step, wanted));
    this.strengths.set(fighter.id, next);
    return next;
  }
}
