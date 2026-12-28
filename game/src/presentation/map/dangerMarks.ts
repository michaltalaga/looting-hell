import type { DistrictModel } from "../../application/view/mapScreenModel";
import type { PieceOf } from "../ui/piece";
import { icon, mark } from "../ui/pieces";

/** How dangerous a place is, as so many horned skulls; `all`: with those it hasn't, faint, so that it is seen of how many. */
export function dangerMarks({ marks, of, label }: DistrictModel["danger"], all = false): PieceOf<"part"> {
  return mark({ name: "danger-marks", label, tip: label }, ...Array.from({ length: all ? of : marks }, (_, index) => icon(index < marks ? "danger" : "no-danger")));
}
