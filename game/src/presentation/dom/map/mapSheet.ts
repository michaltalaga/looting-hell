import type { Painting, SheetDrawing } from "../board/sheetDrawing";
import { coverSpots } from "../coverings";
import { el } from "../elements";
import type { FoldingSheet } from "./folded/foldsOnPage";
import type { OnTable } from "./folded/longSheet";
import type { MapPicture } from "./mapPicture";
import type { Sight } from "./mapSights";

/** What lies on a map's parchment. */
export interface OnTheSheet {
  /** The levels that are open and their districts. */
  readonly sights: readonly Sight[];
  /** The seal on what is folded up at its foot; null at the bottom of hell. */
  readonly below: Sight | null;
  readonly deepest: string | null;
}

/** A map as it is laid on the page. */
export interface MapSheet extends FoldingSheet, Omit<OnTable, "hears"> {
  /** What its picture lies on, as large as all of it is, whatever of that is open. */
  readonly spread: HTMLElement;
  /** Kept once its picture is there. */
  readonly isPainted: Promise<void>;
}

/** A map on one long parchment, open as far down as the band gets, with the rest still folded up: so nothing tells what is there. */
export function mapSheet(picture: MapPicture, drawing: SheetDrawing, { sights, below, deepest }: OnTheSheet): MapSheet {
  const lit = sights.flatMap(({ id, covering }) => (covering ? [{ covering, outline: picture.districts[id]?.outline ?? [] }] : []));
  const url = deepest === null ? null : picture.levels[deepest]?.url;
  const map = url ? painted(drawing, picture, url) : null;
  const creases = el("div", { className: "hell-map-creases" });
  const spread = el("div", { className: "hell-map-spread" }, map && map.element, creases, el("div", { className: "coverings" }, ...lit.map(({ covering }) => covering)), ...sights.map((sight) => inItsPlace(sight, picture)));
  const open = el("div", { className: "hell-map-open" }, spread);
  const sheet = el("div", { className: "hell-map-sheet waits" }, open, below?.button);
  const table = el("div", { className: "hell-map-table" }, sheet);
  drawing.mark(sheet);
  for (const [name, value] of Object.entries({ "--across": picture.wide, "--down": picture.high })) table.style.setProperty(name, String(value));
  new ResizeObserver(() => {
    const scale = sheet.clientWidth / picture.wide;
    for (const { covering, outline } of lit) coverSpots(covering, outline.map(({ x, y }) => ({ x: x * scale, y: y * scale })));
  }).observe(sheet);
  return { table, sheet, open, spread, creases, seal: below?.button ?? null, isPainted: map?.isPainted ?? Promise.resolve() };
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
