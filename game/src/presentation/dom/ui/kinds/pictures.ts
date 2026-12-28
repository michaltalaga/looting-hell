import type { IconId } from "../../../ui/piece";
import { el } from "../../el";
import { ARROW_ICON, HOURGLASS_ICON, icon, WRENCH_ICON } from "../../elements";
import { figureSvg } from "../../figureSvg";
import { goldIcon, optionsIcon, signIcon } from "../../paintedIcons";
import type { Drawer } from "../drawn";
import { Marked } from "../marked";
import { PictureSlot } from "../pictureSlot";

export const drawImage: Drawer<"image"> = (piece) => {
  const element = el("img", { attrs: { alt: "" } });
  const marked = new Marked(element);
  const show = (now: typeof piece) => marked.say(now, { src: now.from });
  show(piece);
  return { nodes: [element], show, leave: () => undefined };
};

const [ADMINS_SIZE, OTHERS_SIZE] = [15, 18];
const ICONS: Readonly<Record<string, (label?: string) => Element>> = {
  gold: (label) => goldIcon("small", label),
  "gold-large": (label) => goldIcon("large", label),
  options: optionsIcon,
  admin: () => icon(WRENCH_ICON, ADMINS_SIZE),
  onward: () => icon(ARROW_ICON, OTHERS_SIZE),
  earlier: () => icon(HOURGLASS_ICON, OTHERS_SIZE),
};
const iconFor = (shows: IconId, label?: string): Element => ICONS[shows]?.(label) ?? signIcon(shows.replace(/^sign-/, ""), label);

/** What is always the same once it is made: another one takes its place whole. */
function whole<Piece>(piece: Piece, make: (piece: Piece) => Element) {
  let [shown, element] = [JSON.stringify(piece), make(piece)];
  return {
    get nodes() {
      return [element];
    },
    show(now: Piece) {
      const next = JSON.stringify(now);
      if (next === shown) return;
      const before = element;
      [shown, element] = [next, make(now)];
      before.replaceWith(element);
    },
    leave: () => undefined,
  };
}

export const drawIcon: Drawer<"icon"> = (piece) => whole(piece, ({ shows, label }) => iconFor(shows, label));
export const drawDoll: Drawer<"doll"> = (piece) => whole(piece, ({ figure, height }) => figureSvg(figure, height));

export const drawPicture: Drawer<"picture"> = (piece, { holding }) => {
  const slot = new PictureSlot(holding);
  const marked = new Marked(slot.element);
  const show = (now: typeof piece) => {
    marked.say(now);
    slot.show(now);
  };
  show(piece);
  return { nodes: [slot.element], show, leave: () => slot.leave() };
};
