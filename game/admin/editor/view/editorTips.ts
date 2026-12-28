import type { TipSheets } from "../../../src/presentation/dom/tooltip/tooltip.ts";
import { h } from "./dom.ts";

/** The tooltips of the editor and of the pages beside it, in their own plain look. */
export const editorTips: TipSheets = {
  sheet: (words) => h("div", { className: "editor-tip", attrs: { role: "tooltip" } }, words),
  layIn: (told) => told.ownerDocument.body,
};
