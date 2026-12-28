import { el } from "../../el";
import type { Drawer } from "../drawn";
import { Marked } from "../marked";

/** Opened and closed by the player alone, once it is there. */
export const drawFold: Drawer<"fold"> = (piece, { holding }) => {
  const summary = el("summary");
  const element = el("details", {}, summary);
  const [marked, heading, contents] = [new Marked(element), new Marked(summary), holding(element)];
  const show = (now: typeof piece) => {
    marked.say(now, { name: now.among });
    heading.say({ name: now.headingName });
    summary.textContent = now.heading;
    contents.show(now.within);
  };
  show(piece);
  element.open = piece.isOpen ?? false;
  return { nodes: [element], show, leave: () => contents.leave() };
};
