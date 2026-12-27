import type { StatModel } from "../../application/view/viewModel";
import { el } from "./el";
import "./statRow.css";

/** A fighter's numbers side by side, each over what it is; one that something adds to is green. */
export function statRow(stats: readonly StatModel[]): HTMLElement {
  return el("span", { className: "stat-row num" }, ...stats.map(({ label, text, boosted }) => el("span", {}, el("b", { className: boosted ? "green" : "" }, text), el("small", {}, label))));
}
