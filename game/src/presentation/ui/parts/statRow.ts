import type { StatModel } from "../../../application/view/fighterFactsModel";
import type { PieceOf } from "../piece";
import { icon, line, small, strong } from "../pieces";
import "./statRow.css";

/** What needs no sign, as its number says what it is: a distance beside a weapon. */
const SAYS_ITSELF: ReadonlySet<string> = new Set(["range"]);

/** A fighter's numbers side by side, each beside its sign, or over what it is where the warband has no signs; one that something adds to is green. */
export const statRow = (stats: readonly StatModel[]): PieceOf<"part"> => line({ name: "stat-row num" }, ...stats.map(oneStat));

const oneStat = ({ id, label, about, text, boosted }: StatModel): PieceOf<"part"> => line({ key: id, tip: about ? `${label}: ${about}` : label }, !SAYS_ITSELF.has(id) && icon(`sign-${id}`), strong({ name: boosted ? "green" : "" }, text), small({}, label));
