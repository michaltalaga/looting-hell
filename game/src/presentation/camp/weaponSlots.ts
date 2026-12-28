import type { WeaponModel } from "../../application/view/fighterFactsModel";
import { el } from "../dom/elements";
import { scrap } from "../dom/scrap";
import { statRow } from "../dom/statRow";
import type { CampSetting } from "./campScene";
import { pictureSlot } from "./picture";
import "./weaponSlots.css";

/** The weapons somebody carries, one under another: its picture and what it does, its name only for whoever points at it. */
export function weaponSlots(weapons: readonly WeaponModel[], { look, pictures }: CampSetting): HTMLElement {
  return el(
    "ul",
    { className: "weapon-slots", attrs: { "aria-label": "Weapons" } },
    ...weapons.map(({ equipmentId, name, stats }) =>
      scrap(
        "li",
        { className: "weapon-slot", attrs: { "data-weapon": equipmentId, title: name, "aria-label": name } },
        pictureSlot("weapon-picture", (room) => pictures.weapon(look, equipmentId, room), () => el("span", {})),
        statRow(stats),
      )
    ),
  );
}
