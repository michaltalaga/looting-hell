import type { Tray as TrayPiece } from "../../../ui/piece";
import { buttonClass } from "../../button";
import { Tray } from "../../tray";
import type { Drawer } from "../drawn";

/** Told by something in a tray that leads away from it, so that it closes first. */
export const LEAVES = "leaves-tray";

export const drawTray: Drawer<"tray"> = (piece, { holding }) => {
  let shown = piece;
  const tray = new Tray(piece.name, { toggleClass: toggleClass(piece), opened: (isOpen) => shown.opened?.(isOpen) });
  tray.element.addEventListener(LEAVES, () => tray.close());
  const [face, contents] = [holding(tray.toggle), holding(tray.tray)];
  const show = (now: typeof piece) => {
    shown = now;
    face.show(now.face);
    tray.call(now.heading, now.tip);
    contents.show(now.within);
    tray.offer(now.within.some(Boolean));
  };
  show(piece);
  const leave = () => {
    tray.close();
    face.leave();
    contents.leave();
  };
  return { nodes: [tray.element], show, leave };
};

function toggleClass({ button }: TrayPiece): string | undefined {
  if (button === undefined) return undefined;
  return button === "admin" ? "admin-tool" : buttonClass(button);
}
