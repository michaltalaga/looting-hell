import { el } from "../../el";
import { focusOn } from "../../elements";
import type { Drawer } from "../drawn";
import { Marked } from "../marked";

export const drawOver: Drawer<"over"> = (piece, { holding }) => {
  let shown = piece;
  const element = el("div");
  const [marked, contents] = [new Marked(element), holding(element)];
  const close = () => shown.close();
  element.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    // One press closes one thing: nothing under it hears it.
    event.stopPropagation();
    close();
  });
  element.addEventListener("pointerdown", (event) => {
    if (event.target === element) close();
  });
  const show = (now: typeof piece) => {
    shown = now;
    // A click on its bare paper leaves the keys with it, not with whatever lies under it.
    marked.say(now, { role: "dialog", "aria-modal": "true", tabindex: "-1" });
    contents.show(now.within);
  };
  show(piece);
  /** What had the keyboard's focus before. */
  let before: Element | null = null;
  const arrived = () => {
    before = element.ownerDocument.activeElement;
    if (shown.first !== undefined) focusOn(element, shown.first);
  };
  const leave = () => {
    contents.leave();
    giveBack(before, element);
  };
  return { nodes: [element], liesOver: true, show, arrived, leave };
};

/** Gives the keyboard's focus back to what had it, or to what stands on the page in its place now, by its key. */
function giveBack(before: Element | null, over: HTMLElement): void {
  if (!over.contains(over.ownerDocument.activeElement)) return;
  const key = before?.getAttribute("data-focus") ?? null;
  if (before instanceof HTMLElement && before.isConnected) before.focus();
  else if (key !== null && over.parentElement) focusOn(over.parentElement, key);
}
