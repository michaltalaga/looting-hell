import { findBattleFighter } from "../../../../domain/battle/battleState";
import type { Point } from "../../../../domain/battle/point";
import { heightOf as heightOver } from "../../../../domain/battle/point";
import type { TacticalSessionEvent } from "../../../../domain/battle/tacticalEvents";
import type { StageFrame } from "../../boardStage";
import type { FighterFigure, Spillage } from "../../fighterFigure";

/** What most fighters spill. */
export const BLOOD: Spillage = { colour: "#a3161c", wet: true };
/** How far up a body a blow lands, as a share of its height. */
const STRUCK_AT = 0.62;

/** What a blow knocks out of the fighter it wounds: where from, the way the blow went (a step of 1), how much and of what. */
export interface Spill {
  readonly from: { readonly x: number; readonly y: number; readonly z: number };
  readonly away: Point;
  readonly wounds: number;
  readonly of: Spillage;
}

/** What an event spills, going by the board as last drawn: only a blow that wounds spills anything, and only from a fighter the player sees. */
export function spillOf(event: TacticalSessionEvent, { state, figureOf }: StageFrame, heightOf: (figure: FighterFigure) => number | null): Spill | null {
  if (event.type !== "struck" || event.wounds <= 0) return null;
  const hurt = findBattleFighter(state, event.defenderId);
  const figure = hurt ? figureOf(hurt) : null;
  const height = figure ? heightOf(figure) : null;
  if (!hurt || !figure || height === null) return null;
  const striker = findBattleFighter(state, event.attackerId);
  // From a striker out of sight, it goes the way of a blow to the face.
  const away = striker ? stepOf(hurt.at.x - striker.at.x, hurt.at.z - striker.at.z) : stepOf(-hurt.facing.x, -hurt.facing.z);
  return { from: { x: hurt.at.x, y: heightOver(hurt.at) + height * STRUCK_AT, z: hurt.at.z }, away, wounds: event.wounds, of: figure.spills ?? BLOOD };
}

/** A step of 1 this way. */
function stepOf(x: number, z: number): Point {
  const length = Math.hypot(x, z) || 1;
  return { x: x / length, z: z / length };
}
