import { SOCKETS } from "../../../domain/model/look";
import type { HeldBody } from "../../figures/bodyRows";
import { mixInto } from "../../figures/bodyRows";
import type { ArmSwing } from "../onFoot/ownWalk";
import type { Limb } from "../road/poses";
import type { Move } from "./laidOver";

const ARMS: Readonly<Record<keyof ArmSwing, Limb>> = { left: { from: "clavicle_l", on: "spine_03" }, right: { from: "clavicle_r", on: "spine_03" } };
const HANDS = [SOCKETS.leftHand, SOCKETS.rightHand] as const;
/** Hands whose way from one to the other changes by less than this, in metres, all through a walk hold one thing between them. How far apart they are doesn't tell: arms that swing in turn are as far from each other at every moment, where thick clothes hold them out. */
const TOGETHER = 0.2;
/** Where a matrix has its place among its numbers, and how many it has. */
const PLACE = [12, 13, 14] as const;
const FLOATS = 16;

const bound = new WeakMap<Move["rows"], boolean>();

/** Whether both hands hold one thing in a move, such as a halberd: neither arm swings then. */
function areHandsBound({ body, rows }: Move): boolean {
  const known = bound.get(rows);
  if (known !== undefined) return known;
  const [left, right] = HANDS.map((hand) => body.sockets.get(hand));
  const ways = !left || !right ? [] : Array.from({ length: rows.end - rows.start + 1 }, (_, row) => PLACE.map((axis) => {
    const at = (rows.start + row) * FLOATS + axis;
    return (left[at] as number) - (right[at] as number);
  }));
  const are = ways.every((way) => Math.hypot(...way.map((far, axis) => far - (ways[0]![axis] as number))) < TOGETHER);
  bound.set(rows, are);
  return are;
}

/** Has each arm of a body held in a walk swing only as far as its own share of it, the rest being how it hung before, with what it holds. */
export function swingArms(held: HeldBody, hung: HeldBody, walk: Move, swing: ArmSwing): void {
  if (areHandsBound(walk)) return;
  for (const side of ["left", "right"] as const) {
    const still = held.slice();
    walk.body.rows.lendLimb(ARMS[side], hung, still);
    mixInto(held, still, 1 - swing[side]);
  }
}
