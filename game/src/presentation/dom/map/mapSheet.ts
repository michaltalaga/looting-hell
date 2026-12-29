import type { Painting, SheetDrawing } from "../board/sheetDrawing";
import { coverSpots } from "../coverings";
import { el } from "../elements";
import type { MapShown } from "./hellMapView";
import type { MapPicture } from "./mapPicture";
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

/** A map as it is laid on the page. */
export interface MapSheet {
  readonly sheet: HTMLElement;
  /** What of its picture is unrolled. */
  readonly spread: HTMLElement;
  /** Kept once its pictures are there. */
  readonly isPainted: Promise<void>;
}

/** A map on one long parchment, unrolled as far down as the band gets, with the rest still rolled up: so nothing tells what is there, not even how much. */
export function mapSheet(picture: MapPicture, drawing: SheetDrawing, { sights, below, deepest, before }: OnTheSheet): MapSheet {
  const lit = sights.flatMap(({ id, covering }) => (covering ? [{ covering, outline: picture.districts[id]?.outline ?? [] }] : []));
  const url = deepest === null ? null : picture.levels[deepest]?.url;
  const now = unrolledTo(deepest, picture);
  // One that has just been taken out is all rolled up, but lies there as large as it is to be.
  const until = before ? unrolledTo(before.deepest, picture) : { ...now, foot: 0 };
  const unrolls = deepest !== (before?.deepest ?? null);
  // At the bottom of hell the last of the roll is seen to run out.
  const roll = below?.button ?? (before && unrolls ? el("div", { className: "hell-map-roll running-out", attrs: { "aria-hidden": "true" } }) : null);
  const [map, rolledUp] = [url && painted(drawing, picture, url), roll && painted(drawing, picture, picture.rollUrl)];
  const spread = el("div", { className: "hell-map-spread" }, map && map.element, el("div", { className: "coverings" }, ...lit.map(({ covering }) => covering)), ...sights.map((sight) => inItsPlace(sight, picture)));
  if (rolledUp) roll?.prepend(rolledUp.element);
  const sheet = el("div", { className: "hell-map-sheet waits" }, el("div", { className: "hell-map-unrolled" }, spread), roll);
  drawing.mark(sheet);
  const lies = { "--across": picture.wide, "--down": picture.high, "--foot": now.foot, "--roll": now.roll, "--tall": now.tall, "--foot-before": until.foot, "--roll-before": until.roll, "--tall-before": until.tall };
  for (const [name, value] of Object.entries(lies)) sheet.style.setProperty(name, String(value));
  sheet.classList.toggle("unrolls", unrolls);
  new ResizeObserver(() => {
    const scale = sheet.clientWidth / picture.wide;
    for (const { covering, outline } of lit) coverSpots(covering, outline.map(({ x, y }) => ({ x: x * scale, y: y * scale })));
  }).observe(sheet);
  return { sheet, spread, isPainted: Promise.all([map, rolledUp].flatMap((each) => (each ? [each.isPainted] : []))).then(() => undefined) };
}

/** How far down it is unrolled for a band that gets no deeper than this level, how thick its roll is then, and how high that makes it. */
function unrolledTo(deepest: string | null, { levels, high }: MapPicture): { readonly foot: number; readonly roll: number; readonly tall: number } {
  const { foot = high, roll = 0 } = (deepest === null ? undefined : levels[deepest]) ?? {};
  return { foot, roll, tall: foot + roll };
}

function painted(drawing: SheetDrawing, { colours }: MapPicture, url: string): Painting {
  const painting = drawing.map(url, colours);
  painting.element.classList.add("hell-map-picture");
  return painting;
}

/** Puts a district's mark, or a level's name, where the picture has room for it: in its points, which the page's style makes as large as it shows them. */
function inItsPlace({ id, button }: Sight, { districts, levels }: MapPicture): HTMLElement {
  const place = districts[id]?.mark ?? levels[id]?.name;
  const lies = { ...(place && { "--x": place.x, "--y": place.y }), ...(place && "wide" in place && { "--at-most": place.wide }) };
  for (const [name, value] of Object.entries(lies)) button.style.setProperty(name, String(value));
  return button;
}
