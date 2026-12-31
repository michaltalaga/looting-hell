import type { FindModel } from "../../application/view/findModel";
import type { RelicModel } from "../../application/view/relicModel";
import type { MissionBoardView } from "../board/missionBoardView";
import { opens, tale } from "../board/missionLines";
import type { PieceOf } from "../ui/piece";
import type { CampSetting } from "./campScene";
import { pictureOfRelic } from "./pictured";
import "./relicSheet.css";

/** What anything can be written on. */
export type Sheets = Pick<MissionBoardView, "page">;

/** A relic the band keeps, as in a church's book of its relics: its likeness, its story and what it is good for, written on a sheet of their own. */
export function relicSheet(relic: RelicModel, sheets: Sheets, setting: CampSetting): PieceOf<"part"> {
  const { lootId, name, story } = relic;
  const sheet = sheets.page(name, pictureOfRelic(setting, lootId, { name: "quest-relic" }), story && tale(story), opens(relic));
  return { ...sheet, key: `relic ${lootId}`, marks: { ...sheet.marks, "relic-sheet": lootId } };
}

/** Something the camp's stray has brought, on such a sheet too. */
export function findSheet({ id, kind, name, story }: FindModel, sheets: Sheets, setting: CampSetting): PieceOf<"part"> {
  const sheet = sheets.page(name, pictureOfRelic(setting, kind, { name: "quest-relic" }), tale(story));
  return { ...sheet, key: `find ${id}`, marks: { ...sheet.marks, "find-sheet": id } };
}
