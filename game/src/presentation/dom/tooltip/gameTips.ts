import { tipSheet } from "../../ui/parts/tipSheet";
import { elementOf } from "../ui/pageSurface";
import type { TipSheets } from "./tooltip";

/** The game's tooltips, dressed as the screen they are over. */
export const gameTips: TipSheets = {
  sheet: (words) => elementOf(tipSheet({}, words)),
  layIn: (told) => told.closest(".in-kit") ?? told.ownerDocument.body,
};
