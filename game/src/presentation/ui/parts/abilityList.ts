import type { AbilityModel } from "../../../application/view/viewModel";
import type { PieceOf } from "../piece";
import { item, line, list } from "../pieces";
import "./abilityList.css";

/** What a warband or a fighter can do, a line each: the ability's name, then its rule; what they have yet to learn is fainter, and says when. */
export const abilityList = (abilities: readonly AbilityModel[]): PieceOf<"part"> => list({ name: "ability-list small" }, ...abilities.map(({ name, rule, from }) => item({ name: from === null ? "" : "yet-to-come" }, line({ name: "ability-list-name" }, name), " ", from !== null && line({ name: "ability-list-from" }, `${from}: `), rule)));
