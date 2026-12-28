import { withGold } from "../goldText";
import { tipSheet } from "./tipSheet";
import type { TipSheets } from "./tooltip";

/** The game's tooltips, dressed as the screen they are over. */
export const gameTips: TipSheets = {
  sheet: (words) => tipSheet("", ...withGold(words)),
  layIn: (told) => told.closest(".in-kit") ?? told.ownerDocument.body,
};
