import { el } from "../../el";
import type { Drawer } from "../drawn";
import { Marked } from "../marked";

export const drawLink: Drawer<"link"> = (piece, { holding }) => {
  const element = el("a");
  const [marked, contents] = [new Marked(element), holding(element)];
  const show = (now: typeof piece) => {
    marked.say(now, { href: now.to, "aria-current": now.isHere ? "page" : undefined });
    contents.show(now.within);
  };
  show(piece);
  return { nodes: [element], show, leave: () => contents.leave() };
};
