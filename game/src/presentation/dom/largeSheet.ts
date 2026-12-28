import { closeButton } from "./closeButton";
import type { Child } from "./elements";
import { el } from "./elements";
import "./largeSheet.css";

export interface LargeSheetOptions {
  /** What it is called, for screen readers. */
  readonly label: string;
  readonly testId: string;
  /** `focus` is the key by which its cross gets the keyboard's focus (`focusKey`). */
  readonly close: { readonly label: string; readonly focus?: string; readonly onClose: () => void };
}

/** A sheet to read, laid over the middle of the screen: as large whatever is on it, which scrolls where it is longer. The cross, Escape or a click beside it closes it. */
export function largeSheet({ label, testId, close }: LargeSheetOptions, ...contents: Child[]): HTMLElement {
  const over = el(
    "div",
    // A click on its bare paper leaves the keys with it, not with whatever lies under it.
    { className: "large-sheet-over", attrs: { role: "dialog", "aria-modal": "true", "aria-label": label, "data-testid": testId, tabindex: "-1" } },
    el("div", { className: "card large-sheet" }, el("div", { className: "large-sheet-contents" }, ...contents), closeButton(close.onClose, close.label, close.focus)),
  );
  over.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    // One press closes one thing: nothing under the sheet hears it.
    event.stopPropagation();
    close.onClose();
  });
  over.addEventListener("pointerdown", (event) => {
    if (event.target === over) close.onClose();
  });
  return over;
}
