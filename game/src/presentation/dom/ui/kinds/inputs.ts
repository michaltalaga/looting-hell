import { InkCheckbox } from "../../inkCheckbox";
import { TallySlider } from "../../tallySlider";
import type { Drawer } from "../drawn";
import { Marked } from "../marked";

/** What is said of a slider or a checkbox is said of the browser's own, which lies over it unseen and does the work. */
export const drawSlider: Drawer<"slider"> = (piece) => {
  let shown = piece;
  const tally = new TallySlider(piece.most);
  const marked = new Marked(tally.input);
  tally.input.addEventListener("input", () => shown.change(Number(tally.input.value)));
  const show = (now: typeof piece) => {
    shown = now;
    marked.say(now);
    tally.show(now.value);
  };
  show(piece);
  return { nodes: [tally.element], show, leave: () => undefined };
};

export const drawCheckbox: Drawer<"checkbox"> = (piece) => {
  let shown = piece;
  const { element, input } = new InkCheckbox((on) => shown.turn(on));
  const marked = new Marked(input);
  const show = (now: typeof piece) => {
    shown = now;
    marked.say(now);
    input.checked = now.isOn;
  };
  show(piece);
  return { nodes: [element], show, leave: () => undefined };
};
