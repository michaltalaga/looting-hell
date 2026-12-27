import type { ChampionModel, DeedsRowModel, StatisticsChoiceModel, StatisticsModel, StatisticsPartModel, StatisticsSheetModel, SumRowModel, TallyModel } from "../../application/statistics/statisticsViewModel";
import type { CampSetting } from "../camp/campScene";
import { pictureSlot } from "../camp/picture";
import type { Emit } from "../dom/elements";
import { el, focusKey } from "../dom/elements";
import { withGold } from "../dom/goldText";
import { largeSheet } from "../dom/largeSheet";
import { figureSvg } from "../games/figure";
import "./statisticsSheet.css";

/** How tall the painted figure stands in for the champion's picture, in pixels. */
const STAND_IN_HEIGHT = 150;
/** Folds of one name: opening one closes the other. */
const FOLDS = "statistics";

/** The statistics laid over the screen: what the chosen battle, or the campaign, comes to, beside the battles to choose from, if there are any. */
export function statisticsSheet({ heading, choices, sheet, close }: StatisticsModel, emit: Emit, setting: CampSetting): HTMLElement {
  return largeSheet(
    { label: heading, testId: "statistics", close: { label: close.label, focus: focusKey(close.intent), onClose: () => emit(close.intent) } },
    el(
      "div",
      { className: "statistics" },
      choices.length > 0 && el("nav", { className: "statistics-choices", attrs: { "aria-label": "What to show" } }, el("h2", { className: "heading" }, heading), el("ul", {}, ...choices.map((choice) => choiceLine(choice, emit)))),
      sheet ? sheetOf(sheet, setting) : el("p", { className: "muted" }, "Counting…"),
    ),
  );
}

function choiceLine({ label, detail, outcome, isShown, intent }: StatisticsChoiceModel, emit: Emit): HTMLElement {
  return el(
    "li",
    {},
    el(
      "button",
      { className: "statistics-choice", attrs: { type: "button", "aria-pressed": String(isShown), "data-focus": focusKey(intent) }, onClick: () => emit(intent) },
      el("span", {}, label),
      el("span", { className: `small ${outcome ? `outcome-${outcome}` : "muted"}` }, detail),
    ),
  );
}

function sheetOf({ title, subtitle, tallies, champion, fightersLabel, fighters, parts, folds, note }: StatisticsSheetModel, setting: CampSetting): HTMLElement {
  const whoFought: LaidPart | null = fighters.length > 0 ? { label: fightersLabel, contents: el("div", { className: "statistics-fighters" }, champion && championCard(champion, setting), ranking(fighters)) } : null;
  const others = parts.map(({ label, rows }: StatisticsPartModel): LaidPart => ({ label, contents: sums(rows) }));
  return el(
    "section",
    { className: "statistics-sheet", attrs: { "aria-label": title } },
    el("header", {}, el("h2", { className: "heading big" }, title), el("p", { className: "muted" }, subtitle)),
    el("dl", { className: "tallies" }, ...tallies.map(tally)),
    note && el("p", { className: "muted small" }, note),
    ...(folds ? foldedAway([...(whoFought ? [whoFought] : []), ...others]) : [sideBySide(whoFought, others)]),
  );
}

/** A part of the sheet: what it is called, and what is in it. */
interface LaidPart {
  readonly label: string;
  readonly contents: HTMLElement;
}

/** Each part under its name, the first one open. */
function foldedAway(parts: readonly LaidPart[]): readonly HTMLElement[] {
  return parts.map(({ label, contents }, index) => el("details", { className: "statistics-fold", attrs: { name: FOLDS, ...(index === 0 ? { open: "" } : {}) } }, el("summary", { className: "heading" }, label), contents));
}

/** All parts open: who fought, and the others beside it. */
function sideBySide(whoFought: LaidPart | null, others: readonly LaidPart[]): HTMLElement {
  const open = ({ label, contents }: LaidPart) => el("section", { attrs: { "aria-label": label } }, el("h3", { className: "heading" }, label), contents);
  return el("div", { className: "statistics-parts" }, whoFought && open(whoFought), others.length > 0 && el("div", { className: "statistics-aside" }, ...others.map(open)));
}

function tally({ label, value, note }: TallyModel): HTMLElement {
  return el("div", { className: "tally" }, el("dt", { className: "eyebrow" }, label), el("dd", { className: "tally-value num" }, ...withGold(value)), note && el("dd", { className: "muted small" }, note));
}

function championCard(champion: ChampionModel, { look, pictures }: CampSetting): HTMLElement {
  const { title, name, figure, damage, detail } = champion;
  return el(
    "figure",
    { className: "champion", attrs: { "data-testid": "champion" } },
    pictureSlot("champion-figure", (room) => pictures.fighter(look, champion, false, room), () => figureSvg(figure, STAND_IN_HEIGHT)),
    el("figcaption", {}, el("span", { className: "eyebrow" }, title), el("strong", { className: "heading champion-name" }, name), el("span", {}, damage), detail && el("span", { className: "muted small" }, detail)),
  );
}

/** Everyone who fought, each with a bar as long as their share of the most damage anyone dealt, where that was noted. */
function ranking(fighters: readonly DeedsRowModel[]): HTMLElement {
  return el("ol", { className: "deeds" }, ...fighters.map(deedsLine));
}

function deedsLine({ fighterId, name, dealt, details, fell }: DeedsRowModel): HTMLElement {
  return el(
    "li",
    { attrs: { "data-fighter": fighterId } },
    el("span", { className: "spread baseline" }, el("span", {}, name), dealt && el("span", { className: "num" }, dealt.amount)),
    dealt && deedsBar(dealt.share),
    fell && el("span", { className: "small deeds-fell" }, fell),
    ...details.map((detail) => el("span", { className: "muted small" }, detail)),
  );
}

function deedsBar(share: number): HTMLElement {
  const bar = el("span", { className: "deeds-bar" }, el("span", {}));
  bar.style.setProperty("--share", String(share));
  return bar;
}

function sums(rows: readonly SumRowModel[]): HTMLElement {
  return el(
    "ul",
    { className: "sums" },
    ...rows.map(({ label, detail, amount }) => el("li", {}, el("span", {}, label), el("span", { className: "num" }, ...withGold(amount)), detail !== "" && el("span", { className: "muted small" }, detail))),
  );
}
