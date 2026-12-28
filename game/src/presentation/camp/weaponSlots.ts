import type { WeaponModel } from "../../application/view/fighterFactsModel";
import { statRow } from "../ui/parts/statRow";
import type { PieceOf } from "../ui/piece";
import { list, scrapItem } from "../ui/pieces";
import type { CampSetting } from "./campScene";
import { pictureOfWeapon } from "./pictured";
import "./weaponSlots.css";

/** The weapons somebody carries, one under another: its picture and what it does, its name only for whoever points at it. */
export const weaponSlots = (weapons: readonly WeaponModel[], setting: CampSetting): PieceOf<"part"> =>
  list(
    { name: "weapon-slots", label: "Weapons" },
    ...weapons.map(({ equipmentId, name, stats }) => scrapItem({ name: "weapon-slot", marks: { weapon: equipmentId }, tip: name, label: name }, pictureOfWeapon(setting, equipmentId, { name: "weapon-picture" }), statRow(stats))),
  );
