import type { PartIs } from "../../../ui/piece";
import { el } from "../../el";
import { sheetInPixels } from "../../pixelPiece";
import "../../onBoard.css";
import type { Drawer } from "../drawn";
import { Marked } from "../marked";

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
  facts: "dl",
  term: "dt",
  value: "dd",
  figure: "figure",
  caption: "figcaption",
  field: "label",
  table: "table",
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
  scrap: { classes: "scrap" },
  "scrap-item": { classes: "scrap" },
  "row-name": { scope: "row" },
};
/** What a click on is its own. */
const CLICKABLE = "a, button, input, summary";
/** Those that wear a sheet of the warband's kit wherever they stand, which is drawn in the game's own pixels where that is pixel art. */
const SHEETS: ReadonlySet<PartIs> = new Set(["scrap", "scrap-item"]);

export const drawPart: Drawer<"part"> = (piece, { holding }) => {
  const element = el(TAGS[piece.is]);
  const [marked, contents] = [new Marked(element), holding(element)];
  let shown = piece;
  const show = (now: typeof piece) => {
    shown = now;
    marked.say(now, ALSO[now.is]);
    contents.show(now.within);
  };
  show(piece);
  if (piece.leavesKeys) element.addEventListener("mousedown", (event) => event.preventDefault());
  element.addEventListener("click", ({ target }) => {
    if (target instanceof Element && !target.closest(CLICKABLE)) shown.press?.();
  });
  if (SHEETS.has(piece.is)) sheetInPixels(element);
  return { nodes: [element], show, leave: () => contents.leave() };
};
