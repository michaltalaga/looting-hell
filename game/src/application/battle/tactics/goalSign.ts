import type { SideId } from "../../../domain/battle/battleState";
import { lastSideStanding } from "../../../domain/battle/battleState";
import type { Point } from "../../../domain/battle/point";
import { metresBetween } from "../../../domain/battle/point";
import type { Prize } from "../../../domain/battle/prize";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import { capitalised } from "../../view/words";

/** A word over the spot of the board where the player is to go next for what their side has come for. */
export interface GoalSign {
  readonly id: string;
  readonly at: Point;
  readonly name: string;
}

/** The prize that a side is still to get away with: none once the battle is over, or with nobody left to keep it from them, as all of the field is theirs then. */
export function prizeToWin({ phase, battle }: TacticalState, sideId: SideId): Prize | null {
  const { prize } = battle;
  return prize?.sideId === sideId && phase !== "over" && lastSideStanding(battle) !== sideId ? prize : null;
}

/** What is said over where a side's prize lies, or once somebody has it, over the middle of the way out; null where there is none to win. */
export function goalSign(state: TacticalState, sideId: SideId): GoalSign | null {
  const prize = prizeToWin(state, sideId);
  if (!prize) return null;
  if (prize.carrierId === null) return { id: prize.propId, at: prize.at, name: capitalised(prize.name) };
  const middle = middleOf(prize.wayOut);
  return middle && { id: "way-out", at: middle, name: "Way out" };
}

/** The cells over which a side gets away with what they came for; none while nobody has it, or there is none to win. */
export function wayOutFor(state: TacticalState, sideId: SideId): readonly Point[] {
  const prize = prizeToWin(state, sideId);
  return prize && prize.carrierId !== null ? prize.wayOut : [];
}

/** Whichever of these cells is nearest to the middle of them all. */
function middleOf(cells: readonly Point[]): Point | null {
  const mean = (along: "x" | "z") => cells.reduce((sum, cell) => sum + cell[along], 0) / cells.length;
  const middle = { x: mean("x"), z: mean("z") };
  return cells.toSorted((one, other) => metresBetween(one, middle) - metresBetween(other, middle))[0] ?? null;
}
