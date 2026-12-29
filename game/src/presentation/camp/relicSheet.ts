import type { RelicModel } from "../../application/view/relicModel";
import type { MissionBoardView } from "../dom/board/missionBoardView";
import { opens, tale } from "../dom/board/missionLines";
import { el } from "../dom/elements";
import type { RelicSlot } from "../dom/map/hellMapView";
import type { CampSetting } from "./campScene";
import { pictureSlot } from "./picture";
import "./relicSheet.css";

/** What anything can be written on. */
export type Sheets = Pick<MissionBoardView, "page">;

/** Places for the pictures of relics, as the camp is drawn now. */
export const relicSlots = ({ look, pictures }: CampSetting): RelicSlot => (className, lootId) => pictureSlot(className, (room) => pictures.relic(look, lootId, room), () => el("span", {}));

/** A relic the band keeps, as in a church's book of its relics: its likeness, its story and what it is good for, written on a sheet of their own. */
export function relicSheet(relic: RelicModel, sheets: Sheets, setting: CampSetting): HTMLElement {
  const { lootId, name, story } = relic;
  const sheet = sheets.page(name, relicSlots(setting)("quest-relic", lootId), story === null ? null : tale(story), opens(relic));
  sheet.dataset["relicSheet"] = lootId;
  return sheet;
}
