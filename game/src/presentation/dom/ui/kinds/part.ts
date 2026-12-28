import type { PartIs, PieceOf } from "../../../ui/piece";
import { el } from "../../el";
import { sheetInPixels } from "../../pixelPiece";
import "../../onBoard.css";
import type { Drawer } from "../drawn";
import { Marked } from "../marked";
import { Placed } from "../placed";
import { hearPointing } from "../pointing";
import { AnyInput } from "./anyInput";
import { Grounded } from "./ground";

/** What each part of a screen is on a page, by which a browser reads it to somebody. */
const TAGS: Readonly<Record<PartIs, keyof HTMLElementTagNameMap>> = {
  box: "div",
  line: "span",
  main: "main",
  card: "article",
  scrap: "div",
  "scrap-item": "li",
  section: "section",
  head: "header",
  foot: "footer",
  menu: "nav",
  aside: "aside",
  group: "div",
  list: "ul",
  ranking: "ol",
  item: "li",
  headline: "h1",
  title: "h2",
  heading: "h3",
  paragraph: "p",
  strong: "strong",
  small: "small",
  status: "p",
  log: "p",
  alert: "div",
  asked: "div",
  mark: "span",
  tooltip: "span",
  ground: "span",
  facts: "dl",
  term: "dt",
  value: "dd",
  figure: "figure",
  caption: "figcaption",
  field: "label",
  table: "table",
  columns: "thead",
  column: "th",
  rows: "tbody",
  sum: "tfoot",
  row: "tr",
  "row-name": "th",
  cell: "td",
};
/** What a browser is told besides of those that no tag says enough of. */
const ALSO: Partial<Record<PartIs, Readonly<Record<string, string>>>> = {
  group: { role: "group" },
  status: { role: "status" },
  log: { role: "log" },
  alert: { role: "alert" },
  asked: { role: "dialog" },
  mark: { role: "img" },
  tooltip: { role: "tooltip" },
  scrap: { classes: "scrap" },
  "scrap-item": { classes: "scrap" },
  column: { scope: "col" },
  "row-name": { scope: "row" },
};
/** What a click on is its own. */
const CLICKABLE = "a, button, input, summary";
/** The clicks that a part has done something with: the parts round it leave them alone. */
const taken = new WeakSet<Event>();
/** Those that wear a sheet of the warband's kit wherever they stand, which is drawn in the game's own pixels where that is pixel art. */
const SHEETS: ReadonlySet<PartIs> = new Set(["scrap", "scrap-item", "ground"]);

export const drawPart: Drawer<"part"> = (piece, { holding, draw }) => {
  const element = el(TAGS[piece.is]);
  const [marked, contents, placed, grounded, anyInput] = [new Marked(element), holding(element), new Placed(element, draw), new Grounded(element), new AnyInput(element)];
  let shown = piece;
  const show = (now: PieceOf<"part">) => {
    shown = now;
    marked.say(now, ALSO[now.is]);
    contents.show(now.within);
    grounded.show(now.ground);
    placed.show(now.place);
    anyInput.show(now.anything);
  };
  show(piece);
  if (piece.leavesKeys) element.addEventListener("mousedown", (event) => event.preventDefault());
  element.onclick = (event) => press(event, shown.press);
  element.onkeydown = ({ key }) => {
    if (key === "Escape") shown.escape?.();
  };
  const leaveSheet = SHEETS.has(piece.is) ? sheetInPixels(element) : undefined;
  const leavePointer = piece.point && hearPointing(element, (isPointedAt, by) => shown.point?.(isPointedAt, by));
  const leave = () => {
    leavePointer?.();
    leaveSheet?.();
    anyInput.leave();
    placed.leave();
    grounded.leave();
    contents.leave();
  };
  return { nodes: [element], show, leave };
};

function press(click: MouseEvent, pressed: (() => void) | undefined): void {
  if (!pressed || taken.has(click) || (click.target instanceof Element && click.target.closest(CLICKABLE))) return;
  taken.add(click);
  pressed();
}
