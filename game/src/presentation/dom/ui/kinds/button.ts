import type { PieceOf } from "../../../ui/piece";
import { buttonClass } from "../../button";
import { el } from "../../el";
import type { Drawer } from "../drawn";
import { Marked } from "../marked";
import { LEAVES } from "./tray";

export const drawButton: Drawer<"button"> = (piece, { holding }) => {
  let shown = piece;
  const press = ({ shiftKey: shift }: MouseEvent) => {
    if (shown.leaves) element.dispatchEvent(new CustomEvent(LEAVES, { bubbles: true }));
    shown.press({ shift });
  };
  const element = el("button", { attrs: { type: "button" }, onClick: press });
  const leavePointer = hearMore(element, () => shown);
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

/** Hears two clicks in a row, the other button and what is pointed at. Gives what is to be called as the button goes, as a browser tells of no pointer leaving what is gone. */
function hearMore(element: HTMLButtonElement, shown: () => PieceOf<"button">): () => void {
  let isPointedAt = false;
  const point = (now: boolean) => {
    isPointedAt = now;
    shown().point?.(now);
  };
  element.addEventListener("dblclick", () => shown().pressTwice?.());
  element.addEventListener("contextmenu", (event) => {
    const { pressOther } = shown();
    if (!pressOther) return;
    event.preventDefault();
    pressOther();
  });
  for (const [come, go] of [["pointerenter", "pointerleave"], ["focus", "blur"]] as const) {
    element.addEventListener(come, () => point(true));
    element.addEventListener(go, () => point(false));
  }
  return () => {
    if (isPointedAt) point(false);
  };
}
