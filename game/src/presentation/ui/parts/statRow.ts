import type { StatModel } from "../../../application/view/fighterFactsModel";
import type { PieceOf } from "../piece";
import { icon, line, small, strong } from "../pieces";
import "./statRow.css";

/** A fighter's numbers side by side, each beside its sign, or over what it is where the warband has no signs; one that something adds to is green. */
export const statRow = (stats: readonly StatModel[]): PieceOf<"part"> => line({ name: "stat-row num" }, ...stats.map(({ id, label, text, boosted }) => line({ key: id, tip: label }, icon(`sign-${id}`), strong({ name: boosted ? "green" : "" }, text), small({}, label))));
