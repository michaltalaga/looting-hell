import type { StatModel } from "../../application/view/fighterFactsModel";
import { el } from "./el";
import { signIcon } from "./paintedIcons";
import "./statRow.css";

/** A fighter's numbers side by side, each beside its sign, or over what it is where the warband has no signs; one that something adds to is green. */
export function statRow(stats: readonly StatModel[]): HTMLElement {
  return el("span", { className: "stat-row num" }, ...stats.map(({ id, label, text, boosted }) => el("span", { attrs: { title: label } }, signIcon(id), el("b", { className: boosted ? "green" : "" }, text), el("small", {}, label))));
}
