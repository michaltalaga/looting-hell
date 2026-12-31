import type { BattleMoment } from "../../../application/view/battle/battleToShow";
import type { Point } from "../../../domain/battle/point";
import { heightOf as heightOver } from "../../../domain/battle/point";
import type { StageFrame } from "../boardStage";
import type { FighterFigure, Spillage } from "../fighterFigure";
import { spillageOf } from "../fighterFigure";

/** How far up a body a blow lands, as a share of its height. */
const STRUCK_AT = 0.62;

/** What a blow knocks out of the fighter it wounds: where from, the way the blow went (a step of 1), how much and of what. */
export interface Spill {
  readonly from: { readonly x: number; readonly y: number; readonly z: number };
  readonly away: Point;
  readonly wounds: number;
  readonly of: Spillage;
}

/** What an event spills, going by the board as last drawn: only what wounds spills anything, and only from a fighter the player sees. */
export function spillOf(event: BattleMoment, { field: { fighters }, figureOf }: StageFrame, heightOf: (figure: FighterFigure) => number | null): Spill | null {
  const wound = woundBy(event);
  if (!wound) return null;
  const hurt = fighters.find(({ id }) => id === wound.at);
  const figure = hurt ? figureOf(hurt) : null;
  const height = figure ? heightOf(figure) : null;
  if (!hurt || !figure || height === null) return null;
  const striker = fighters.find(({ id }) => id === wound.by);
  // From a striker out of sight, it goes the way of a blow to the face.
  const away = striker ? stepOf(hurt.at.x - striker.at.x, hurt.at.z - striker.at.z) : stepOf(-hurt.facing.x, -hurt.facing.z);
  return { from: { x: hurt.at.x, y: heightOver(hurt.at) + height * STRUCK_AT, z: hurt.at.z }, away, wounds: wound.wounds, of: spillageOf(figure) };
}

/** Whom an event wounds, by whose hand and how badly. */
function woundBy(event: BattleMoment): { readonly at: string; readonly by: string; readonly wounds: number } | null {
  if (event.type === "hurt") return { at: event.fighterId, by: event.byId, wounds: event.wounds };
  return event.type === "blowLanded" && event.wounds > 0 ? { at: event.defenderId, by: event.attackerId, wounds: event.wounds } : null;
}

/** A step of 1 this way. */
function stepOf(x: number, z: number): Point {
  const length = Math.hypot(x, z) || 1;
  return { x: x / length, z: z / length };
}
