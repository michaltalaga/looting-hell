import type { SheetDrawing } from "../board/sheetDrawing";
import { coverSpots } from "../coverings";
import { el } from "../elements";
import type { MapShown } from "../../map/hellMapView";
import type { MapPicture, NamePlace } from "./mapPicture";
import type { Sight } from "./mapSights";

/** What lies on a map's parchment. */
export interface OnTheSheet {
  /** The levels that are open and their districts. */
  readonly sights: readonly Sight[];
  /** What the roll at its foot hides; null at the bottom of hell. */
  readonly below: Sight | null;
  readonly deepest: string | null;
  /** What it showed until now: from there it goes on unrolling. */
  readonly before: MapShown | null;
}

/** A map on one long parchment, unrolled as far down as the band gets, with the rest still rolled up: so nothing tells what is there, not even how much. */
export function mapSheet(picture: MapPicture, drawing: SheetDrawing, { sights, below, deepest, before }: OnTheSheet): { readonly sheet: HTMLElement; readonly spread: HTMLElement } {
  const lit = sights.flatMap(({ id, covering }) => (covering ? [{ covering, outline: picture.districts[id]?.outline ?? [] }] : []));
  const url = deepest === null ? null : picture.levels[deepest]?.url;
  const spread = el("div", { className: "hell-map-spread" }, url && painted(drawing, picture, url), el("div", { className: "coverings" }, ...lit.map(({ covering }) => covering)), ...sights.map((sight) => named(sight, picture)));
  below?.button.prepend(painted(drawing, picture, picture.rollUrl));
  const sheet = el("div", { className: `hell-map-sheet ${drawing.className}` }, el("div", { className: "hell-map-unrolled" }, spread), below?.button);
  const now = unrolledTo(deepest, picture);
  // One that has just been taken out is all rolled up, but lies there as large as it is to be.
  const until = before ? unrolledTo(before.deepest, picture) : { foot: 0, tall: now.tall };
  const lies = { "--across": picture.wide, "--down": picture.high, "--foot": now.foot, "--roll": now.roll, "--tall": now.tall, "--foot-before": until.foot, "--tall-before": until.tall };
  for (const [name, value] of Object.entries(lies)) sheet.style.setProperty(name, String(value));
  sheet.classList.toggle("unrolls", deepest !== (before?.deepest ?? null));
  new ResizeObserver(() => {
    const scale = sheet.clientWidth / picture.wide;
    for (const { covering, outline } of lit) coverSpots(covering, outline.map(({ x, y }) => ({ x: x * scale, y: y * scale })));
  }).observe(sheet);
  return { sheet, spread };
}

/** How far down it is unrolled for a band that gets no deeper than this level, how thick its roll is then, and how high that makes it. */
function unrolledTo(deepest: string | null, { levels, high }: MapPicture): { readonly foot: number; readonly roll: number; readonly tall: number } {
  const { foot = high, roll = 0 } = (deepest === null ? undefined : levels[deepest]) ?? {};
  return { foot, roll, tall: foot + roll };
}

function painted(drawing: SheetDrawing, { colours }: MapPicture, url: string): HTMLElement {
  const picture = drawing.map(url, colours);
  picture.classList.add("hell-map-picture");
  return picture;
}

/** Puts a name where the picture has room for it. */
function named({ id, button }: Sight, picture: MapPicture): HTMLElement {
  const name = (picture.districts[id] ?? picture.levels[id])?.name;
  if (name) Object.assign(button.style, placed(name, picture));
  return button;
}

function placed({ x, y, wide }: NamePlace, picture: MapPicture): { readonly left: string; readonly top: string; readonly maxWidth: string } {
  const share = (part: number, whole: number) => `${((100 * part) / whole).toFixed(2)}%`;
  return { left: share(x, picture.wide), top: share(y, picture.high), maxWidth: share(wide, picture.wide) };
}
