import type { PieceOf } from "../piece";
import { icon, line, mark } from "../pieces";
import "./pointsMeter.css";

/** Action points as their sign, how many are left and a pip for each of a whole turn: full for those left, lit for those of them a click where the player points takes, and hollow for those gone. */
export function pointsMeter({ left, whole }: { readonly left: number; readonly whole: number }, spends: number): PieceOf<"part"> {
  const pip = (index: number) => (index >= left ? "gone" : index >= left - spends ? "spent-next" : "");
  return mark({ name: "points-meter", label: `${left} of ${whole} action points`, marks: { testid: "points-left", spends: String(spends) } }, icon("sign-points"), line({ name: "num" }, String(left)), ...Array.from({ length: whole }, (_, index) => line({ name: `point-pip ${pip(index)}` })));
}
