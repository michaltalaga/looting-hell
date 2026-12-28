import type { AbilityModel } from "../../../application/view/viewModel";
import type { PieceOf } from "../piece";
import { item, line, list } from "../pieces";
import "./abilityList.css";

/** What a warband or a fighter can do, a line each: the ability's name, then its rule. */
export const abilityList = (abilities: readonly AbilityModel[]): PieceOf<"part"> => list({ name: "ability-list small" }, ...abilities.map(({ name, rule }) => item({}, line({ name: "ability-list-name" }, name), ` ${rule}`)));
