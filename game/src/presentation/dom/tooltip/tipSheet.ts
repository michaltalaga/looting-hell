import type { Child } from "../el";
import { el } from "../el";
import { sheetInPixels } from "../pixelPiece";
import "./tipSheet.css";

/** The small sheet that something pointed at is told of on: a scrap of the warband's own, charred, in pixel art where the game is. `className` is for its place. */
export function tipSheet(className: string, ...told: readonly Child[]): HTMLElement {
  return el("span", { className: `tip-sheet ${className}`.trim(), attrs: { role: "tooltip" } }, sheetInPixels(el("span", { className: "tip-ground" })), el("span", { className: "tip-words" }, ...told));
}
