import type { IconId } from "../../../ui/piece";
import { el } from "../../el";
import { ARROW_ICON, HOURGLASS_ICON, icon, WRENCH_ICON } from "../../elements";
import { figureSvg } from "../../figureSvg";
import { goldIcon, optionsIcon, signIcon } from "../../paintedIcons";
import { svgDrawing } from "../../svgDrawing";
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
/** A horned beast's skull, seen from the front: long and bare, with holes for its eyes and its nose. */
const HORNED_SKULL = "M12 24c-1.300 0-2-1-2.300-2.500L8.900 16.500 7.200 13.800C6.500 12.700 6.600 11.300 7.300 10.200 3.700 9.900 1.200 7.600.8 4.300.6 2.700 1 1.200 1.900 0c.2 3.400 2.300 5.700 6 6.300C9 6.500 10.300 6 12 6s3 .5 4.100.3c3.700-.6 5.800-2.900 6-6.300.9 1.200 1.300 2.700 1.100 4.300-.4 3.300-2.900 5.600-6.500 5.900.7 1.100.8 2.500.1 3.600l-1.700 2.700-.8 5C14 23 13.300 24 12 24zM8.400 11.200l.9 2.600 2 .5-.4-2.100zM15.600 11.200l-2.500 1-.4 2.100 2-.5zM11.400 18.200l-.5 2.200 1.100.6 1.100-.6-.5-2.200-.6 1z";
const hornedSkull = () => svgDrawing(24, 24, [HORNED_SKULL], { fill: "currentColor", "fill-rule": "evenodd" });
/** One of the danger there might be. */
function noDanger(): Element {
  const skull = hornedSkull();
  skull.classList.add("danger-none");
  return skull;
}

const MOUSE_SIZE = 20;
/** A mouse, and on it the part that is used. */
const mouse = (part: string) => icon(["M6 10a6 6 0 0 1 12 0v4a6 6 0 0 1-12 0z", part], MOUSE_SIZE);

const ICONS: Readonly<Record<string, (label?: string) => Element>> = {
  gold: (label) => goldIcon("small", label),
  "gold-large": (label) => goldIcon("large", label),
  options: optionsIcon,
  admin: () => icon(WRENCH_ICON, ADMINS_SIZE),
  onward: () => icon(ARROW_ICON, OTHERS_SIZE),
  earlier: () => icon(HOURGLASS_ICON, OTHERS_SIZE),
  danger: hornedSkull,
  "no-danger": noDanger,
  "mouse-left": () => mouse("M6 10a6 6 0 0 1 4.5-5.8V11H6z"),
  "mouse-wheel": () => mouse("M12 6.5v4"),
  "mouse-right": () => mouse("M18 10a6 6 0 0 0-4.5-5.8V11H18z"),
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
