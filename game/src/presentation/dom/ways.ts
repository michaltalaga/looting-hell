import type { Child } from "./el";
import { el } from "./el";
import "./ways.css";

/** What stands in each corner. */
export interface Ways {
  /** The way back first, then whatever else there is. */
  readonly left: readonly Child[];
  /** The way on last, right in its corner, and before it whatever else leads on. */
  readonly right: readonly Child[];
}

/**
 * The buttons at the foot of a screen, alike on every one (Michal, 2026-12-27; `docs/design/ui-kits.md`, "Where buttons
 * stand"): the way back in the left corner of the window, the way on in the right one. They lie over the screen; one that has
 * something of its own down there leaves them `--ways-room`.
 */
export function ways({ left, right }: Ways, className = ""): HTMLElement {
  return el("footer", { className: `ways${className ? ` ${className}` : ""}` }, el("div", { className: "ways-left" }, ...left), el("div", { className: "ways-right" }, ...right));
}
