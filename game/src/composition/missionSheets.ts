import type { GameLook } from "../application/view/offeredOptions";
import { PixelSheets } from "../presentation/dom/board/pixelSheets";
import type { PaintTools, SheetDrawing } from "../presentation/dom/board/sheetDrawing";
import { SmoothSheets } from "../presentation/dom/board/sheetDrawing";
import { GAME_LOOKS } from "./gameLooks";

/** How the missions' sheets are drawn in the look the player has chosen for the game: in the same pixels where that is pixel art, or else as they were painted. */
export function missionSheets(look: GameLook, tools: PaintTools): () => SheetDrawing {
  const smooth = new SmoothSheets(tools);
  const inPixels = new Map(GAME_LOOKS.flatMap((each) => (each.manner === "3d" ? [] : [[each.id, new PixelSheets(tools, each.squares)] as const])));
  return () => inPixels.get(look.chosen.id) ?? smooth;
}
