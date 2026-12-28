import type { WeaponModel } from "../../application/view/viewModel";
import { el } from "../dom/elements";
import { statRow } from "../dom/statRow";
import type { CampSetting } from "./campScene";
import { pictureSlot } from "./picture";
import "./weaponSlots.css";

/** The weapons somebody carries, each in a place of its own: its picture, its name and what it does. */
export function weaponSlots(weapons: readonly WeaponModel[], { look, pictures }: CampSetting): HTMLElement {
  return el(
    "ul",
    { className: "weapon-slots", attrs: { "aria-label": "Weapons" } },
    ...weapons.map(({ equipmentId, name, stats }) =>
      el(
        "li",
        { className: "weapon-slot", attrs: { "data-weapon": equipmentId } },
        pictureSlot("weapon-picture", (room) => pictures.weapon(look, equipmentId, room), () => el("span", {})),
        el("span", { className: "weapon-name" }, name),
        statRow(stats),
      )
    ),
  );
}
