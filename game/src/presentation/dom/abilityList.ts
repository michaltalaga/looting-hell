import type { AbilityModel } from "../../application/view/viewModel";
import { el } from "./el";
import { withGold } from "./goldText";
import "./abilityList.css";

/** What a warband or a fighter can do, a line each: the ability's name, then its rule. */
export function abilityList(abilities: readonly AbilityModel[]): HTMLElement {
  return el("ul", { className: "ability-list small" }, ...abilities.map(({ name, rule }) => el("li", {}, el("span", { className: "ability-list-name" }, name), ...withGold(` ${rule}`))));
}
