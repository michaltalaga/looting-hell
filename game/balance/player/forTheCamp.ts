import { errandsOf, raiseCheck } from "../../src/application/campGrowth.ts";
import type { MissionDefinition } from "../../src/domain/model/mission.ts";
import { sum } from "../numbers/ranges.ts";
import type { Seat } from "./seat.ts";

/** What it is worth in gold to win a raid, besides what it pays, where something lies there that somebody in the camp waits for: as much as the player would then give for what is built of it. */
export function helpsTheCamp({ id }: MissionDefinition, { context, state }: Pick<Seat, "context" | "state">): number {
  const wanting = errandsOf(context, state).filter(({ raid }) => raid.id === id);
  return sum(wanting.map(({ for: { improvementId } }) => raiseCheck(context, state, improvementId).nextLevel?.cost ?? 0));
}
