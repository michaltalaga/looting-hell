import type { SideId } from "../../../domain/battle/battleState";
import type { Point } from "../../../domain/battle/point";
import { metresBetween } from "../../../domain/battle/point";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import { capitalised } from "../../view/words";

/** A word over the spot of the board where the player is to go next for what their side has come for. */
export interface GoalSign {
  readonly id: string;
  readonly at: Point;
  readonly name: string;
}

/** What is said over where a side's prize lies, or once somebody has it, over the middle of the way out; null where there is no prize, or the battle is over. */
export function goalSign({ phase, battle: { prize } }: TacticalState, sideId: SideId): GoalSign | null {
  if (!prize || prize.sideId !== sideId || phase === "over") return null;
  if (prize.carrierId === null) return { id: prize.propId, at: prize.at, name: capitalised(prize.name) };
  const middle = middleOf(prize.wayOut);
  return middle && { id: "way-out", at: middle, name: "Way out" };
}

/** The cells over which a side gets away with what they came for; none while nobody has it, or once the battle is over. */
export function wayOutFor({ phase, battle: { prize } }: TacticalState, sideId: SideId): readonly Point[] {
  return prize?.sideId === sideId && prize.carrierId !== null && phase !== "over" ? prize.wayOut : [];
}

/** Whichever of these cells is nearest to the middle of them all. */
function middleOf(cells: readonly Point[]): Point | null {
  const mean = (along: "x" | "z") => cells.reduce((sum, cell) => sum + cell[along], 0) / cells.length;
  const middle = { x: mean("x"), z: mean("z") };
  return cells.toSorted((one, other) => metresBetween(one, middle) - metresBetween(other, middle))[0] ?? null;
}
