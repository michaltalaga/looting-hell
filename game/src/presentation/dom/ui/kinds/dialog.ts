import { el } from "../../el";
import type { Drawer } from "../drawn";
import { Marked } from "../marked";

export const drawDialog: Drawer<"dialog"> = (piece, { holding }) => {
  let shown = piece;
  const element = el("dialog");
  const page = element.ownerDocument;
  const [marked, contents] = [new Marked(element), holding(element)];
  const keepKeys = (event: Event) => event.stopPropagation();
  element.addEventListener("click", (event) => {
    if (event.target === element) shown.close();
  });
  // The browser closes it by itself at Escape.
  element.addEventListener("cancel", (event) => {
    event.preventDefault();
    shown.close();
  });
  const show = (now: typeof piece) => {
    shown = now;
    marked.say(now);
    contents.show(now.within);
  };
  show(piece);
  const arrived = () => {
    page.addEventListener("keydown", keepKeys, { capture: true });
    element.showModal();
  };
  const leave = () => {
    page.removeEventListener("keydown", keepKeys, { capture: true });
    // The keyboard goes back to what had it.
    element.close();
    contents.leave();
  };
  return { nodes: [element], show, arrived, leave };
};
