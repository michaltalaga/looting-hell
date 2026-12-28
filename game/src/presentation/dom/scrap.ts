import type { Child } from "./elements";
import { el } from "./elements";
import "./onBoard.css";
import { sheetInPixels } from "./pixelPiece";

/** A sheet of its own on a card nailed together of several (`on-board`). */
export function scrap(...[tag, props, ...children]: [tag: "div" | "li", props: { readonly className?: string; readonly attrs?: Readonly<Record<string, string>> }, ...children: readonly Child[]]): HTMLElement {
  return sheetInPixels(el(tag, { ...props, className: `scrap ${props.className ?? ""}`.trim() }, ...children));
}
