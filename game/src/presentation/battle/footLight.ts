import type { BattleFighter, BattleFighterId } from "../../domain/battle/battleState";
import { isStanding } from "../../domain/battle/battleState";
import type { Point } from "../../domain/battle/point";
import type { StageFrame } from "./boardStage";
import { GROUND_IN_VIEW } from "./storeysInView";

/** The light of each side's fighters, in the order of sides: the player's a soft yellow, the enemy's red. */
const SIDE_LIGHTS: readonly string[] = ["#ffdc80", "#ff4a34"];
/** The colour of the light that fighters of this side stand in, and light up in. */
export const sideLight = (sideIndex: number): string => SIDE_LIGHTS[sideIndex % SIDE_LIGHTS.length] as string;
/** How strong the light is of one of whom nothing more is asked now, next to one who may still act. */
const AT_REST = 0.5;
/** How strong the light is that marks where somebody is bound. */
const BOUND = 0.4;
/** How many seconds a light takes from its full strength to none, or back. */
const FADES_FOR = 0.9;

/** The light somebody stands in: where, on what slope, in what colour, and how strong it is, from 0 (none) to 1. */
export interface FootLight {
  readonly at: Point;
  /** How much higher what it falls on gets with each metre over the board, as on stairs. */
  readonly rise: Point;
  /** How far it may reach at most, in metres, so that on stairs it doesn't fall past them. */
  readonly room: number;
  readonly colour: string;
  readonly strength: number;
}

/** How far a light reaches from the middle of whoever stands in it, in metres, where it reaches this far at its full strength and as it goes out. */
export function reachOf({ strength, room }: FootLight, { full, out }: { readonly full: number; readonly out: number }): number {
  return Math.min(room, out + (full - out) * strength);
}

/**
 * The light at each fighter's feet, whatever draws it: by its colour the player tells their own from the enemy, and by
 * how strong it is who may still act this round, or goes where the player points next. It sinks as somebody has acted, rises
 * again with the next round, and goes out as they fall. A weak one waits for whoever walks about freely where they are bound.
 */
export class FootLights {
  private readonly strengths = new Map<BattleFighterId, number>();

  /** The lights in view as they are this many seconds after the last frame. Somebody not seen until now has theirs at once. */
  follow({ state: { fighters }, atRest, bound, sideIndex, storeys = GROUND_IN_VIEW }: Pick<StageFrame, "state" | "atRest" | "bound" | "sideIndex" | "storeys">, seconds: number): readonly FootLight[] {
    const present = new Set(fighters.map(({ id }) => id));
    for (const id of this.strengths.keys()) if (!present.has(id)) this.strengths.delete(id);
    const waiting = bound.map((at) => ({ at, rise: storeys.riseAt(at), room: storeys.sidesAt(at), colour: sideLight(0), strength: BOUND }));
    const own = fighters.flatMap((fighter) => {
      const strength = this.strengthen(fighter, atRest.has(fighter.id), seconds);
      return strength > 0 ? [{ at: fighter.at, rise: storeys.riseAt(fighter.at), room: storeys.sidesAt(fighter.at), colour: sideLight(sideIndex(fighter.sideId)), strength }] : [];
    });
    return [...waiting, ...own].filter(({ at }) => storeys.shows(at));
  }

  private strengthen(fighter: BattleFighter, isAtRest: boolean, seconds: number): number {
    const wanted = !isStanding(fighter) ? 0 : isAtRest ? AT_REST : 1;
    const now = this.strengths.get(fighter.id) ?? wanted;
    const step = seconds / FADES_FOR;
    const next = Math.min(now + step, Math.max(now - step, wanted));
    this.strengths.set(fighter.id, next);
    return next;
  }
}
