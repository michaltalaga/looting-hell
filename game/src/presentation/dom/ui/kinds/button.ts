import type { PieceOf } from "../../../ui/piece";
import { buttonClass } from "../../button";
import { el } from "../../el";
import type { Drawer } from "../drawn";
import { Marked } from "../marked";
import { hearPointing } from "../pointing";
import { LEAVES } from "./tray";

export const drawButton: Drawer<"button"> = (piece, { holding }) => {
  let shown = piece;
  const press = ({ shiftKey: shift }: MouseEvent) => {
    if (shown.leaves) element.dispatchEvent(new CustomEvent(LEAVES, { bubbles: true }));
    shown.press({ shift });
  };
  const element = el("button", { attrs: { type: "button" }, onClick: press });
  hearMore(element, () => shown);
  const leavePointer = hearPointing(element, (isPointedAt, by) => shown.point?.(isPointedAt, by));
  const [marked, contents] = [new Marked(element), holding(element)];
  const show = (now: typeof piece) => {
    shown = now;
    marked.say(now, { classes: now.meaning ? buttonClass(now.meaning) : "", "data-focus": now.key, "aria-pressed": told(now.isOn), "aria-expanded": told(now.isOpen), "aria-disabled": told(now.isSpent) });
    element.disabled = now.enabled === false;
    contents.show(now.within);
  };
  show(piece);
  const leave = () => {
    leavePointer();
    contents.leave();
  };
  return { nodes: [element], show, leave };
};

const told = (holds: boolean | undefined): string | undefined => (holds === undefined ? undefined : String(holds));

/** Hears two clicks in a row and the other button. */
function hearMore(element: HTMLButtonElement, shown: () => PieceOf<"button">): void {
  element.addEventListener("dblclick", () => shown().pressTwice?.());
  element.addEventListener("contextmenu", (event) => {
    const { pressOther } = shown();
    if (!pressOther) return;
    event.preventDefault();
    pressOther();
  });
}
