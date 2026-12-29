import type { FighterShown, SideShown } from "../../application/view/battle/battlePicture";
import { isStanding } from "../../application/view/battle/battlePicture";
import type { Point } from "../../domain/battle/point";
import type { StageFrame } from "./boardStage";
import { GROUND_IN_VIEW } from "./storeysInView";

/** The colour of the light that each side's fighters stand in, and light up in: the player's a soft yellow, the enemy's red. */
export const SIDE_LIGHTS: Readonly<Record<SideShown, string>> = { own: "#ffdc80", enemy: "#ff4a34" };
/** What marks the player's own on the ground, such as where they are bound or how far their weapons reach, and what marks the enemy, such as the ground they watch. */
export const OWN_LIGHT = SIDE_LIGHTS.own;
export const ENEMY_LIGHT = SIDE_LIGHTS.enemy;
/** What marks where to carry out what the band came for: gold, as whatever leads on is. */
export const WAY_OUT_LIGHT = "#ffc23c";
/** How strong the light is of one who may still act, and of one of whom nothing more is asked now, next to one whose move it is. */
const MAY_ACT = 0.55;
const AT_REST = 0.3;
/** How strong the light is that marks where somebody is bound. */
const BOUND = 0.3;
/** How strong the light is that an enemy leaves behind where they were last seen. */
const LAST_SEEN = 0.3;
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
 * how strong it is whose move it is, and who may still act this round. It sinks as somebody has acted, rises again with the
 * next round, and goes out as they fall. A weak one waits for whoever walks about freely where they are bound,
 * and another stays where an enemy was last seen.
 */
export class FootLights {
  private readonly strengths = new Map<string, number>();

  /** The lights in view as they are this many seconds after the last frame. Somebody not seen until now has theirs at once. */
  follow({ field: { fighters, active, atRest, bound, lastSeen }, storeys = GROUND_IN_VIEW }: Pick<StageFrame, "field" | "storeys">, seconds: number): readonly FootLight[] {
    const lying = (at: Point) => ({ at, rise: storeys.riseAt(at), room: storeys.sidesAt(at) });
    const present = new Set(fighters.map(({ id }) => id));
    for (const id of this.strengths.keys()) if (!present.has(id)) this.strengths.delete(id);
    const waiting = [...bound.map((at) => ({ ...lying(at), colour: OWN_LIGHT, strength: BOUND })), ...lastSeen.map((at) => ({ ...lying(at), colour: ENEMY_LIGHT, strength: LAST_SEEN }))];
    const own = fighters.flatMap((fighter) => {
      const strength = this.strengthen(fighter, active.has(fighter.id) ? 1 : atRest.has(fighter.id) ? AT_REST : MAY_ACT, seconds);
      return strength > 0 ? [{ ...lying(fighter.at), colour: SIDE_LIGHTS[fighter.side], strength }] : [];
    });
    return [...waiting, ...own].filter(({ at }) => storeys.shows(at));
  }

  /** How strong the light of somebody is by now, on its way to what it is to be while they stand. */
  private strengthen(fighter: FighterShown, standing: number, seconds: number): number {
    const wanted = isStanding(fighter) ? standing : 0;
    const now = this.strengths.get(fighter.id) ?? wanted;
    const step = seconds / FADES_FOR;
    const next = Math.min(now + step, Math.max(now - step, wanted));
    this.strengths.set(fighter.id, next);
    return next;
  }
}
