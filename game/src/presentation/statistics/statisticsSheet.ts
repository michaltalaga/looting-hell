import type { ChampionModel, DeedsRowModel, StatisticsChoiceModel, StatisticsModel, StatisticsSheetModel, SumRowModel, TallyModel } from "../../application/view/viewModel";
import type { CampSetting } from "../camp/campScene";
import { pictureSlot } from "../camp/picture";
import type { Emit } from "../dom/elements";
import { el, focusKey } from "../dom/elements";
import { withGold } from "../dom/goldText";
import { figureSvg } from "../games/figure";
import "./statisticsSheet.css";

/** How tall the painted figure stands in for the champion's picture, in pixels. */
const STAND_IN_HEIGHT = 150;
/** More fighters than this stand in two columns. */
const ONE_COLUMN = 5;
/** Folds of one name: opening one closes the other. */
const FOLDS = "statistics";

/** The statistics laid over the screen: the battles to choose from beside what the chosen one, or the campaign, comes to. Escape or a click beside it closes it. */
export function statisticsSheet(model: StatisticsModel, emit: Emit, setting: CampSetting): HTMLElement {
  const { heading, choices, sheet, close } = model;
  const leave = () => emit(close.intent);
  const overlay = el(
    "div",
    { className: "statistics-over", attrs: { role: "dialog", "aria-modal": "true", "aria-label": heading, "data-testid": "statistics" } },
    el(
      "div",
      { className: "card statistics" },
      el("nav", { className: "statistics-choices", attrs: { "aria-label": "What to show" } }, el("h2", { className: "heading" }, heading), el("ul", {}, ...choices.map((choice) => choiceLine(choice, emit)))),
      sheet ? sheetOf(sheet, setting) : el("p", { className: "muted" }, "Counting…"),
      el("button", { className: "camp-card-close", attrs: { type: "button", "aria-label": close.label, "data-focus": focusKey(close.intent) }, onClick: leave }, "×"),
    ),
  );
  overlay.addEventListener("keydown", (event) => {
    if (event.key === "Escape") leave();
  });
  overlay.addEventListener("pointerdown", (event) => {
    if (event.target === overlay) leave();
  });
  return overlay;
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

function sheetOf({ title, subtitle, tallies, champion, fighters, purchases, funds, note }: StatisticsSheetModel, setting: CampSetting): HTMLElement {
  return el(
    "section",
    { className: "statistics-sheet", attrs: { "aria-label": title } },
    el("header", {}, el("h2", { className: "heading big" }, title), el("p", { className: "muted" }, subtitle)),
    el("dl", { className: "tallies" }, ...tallies.map(tally)),
    fighters.length > 0 && fold("Who did what", el("div", { className: "statistics-fighters" }, champion && championCard(champion, setting), ranking(fighters)), true),
    purchases.length > 0 && fold("What was bought", sums(purchases), fighters.length === 0),
    funds.length > 0 && fold("Gold in and out", sums(funds)),
    note && el("p", { className: "muted small" }, note),
  );
}

function tally({ label, value, note }: TallyModel): HTMLElement {
  return el("div", { className: "tally" }, el("dt", { className: "eyebrow" }, label), el("dd", { className: "tally-value num" }, value), note && el("dd", { className: "muted small" }, note));
}

function fold(label: string, contents: HTMLElement, open = false): HTMLElement {
  return el("details", { className: "statistics-fold", attrs: { name: FOLDS, ...(open ? { open: "" } : {}) } }, el("summary", { className: "heading" }, label), contents);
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

/** Everyone who fought, each with a bar as long as their share of the most damage anyone dealt. */
function ranking(fighters: readonly DeedsRowModel[]): HTMLElement {
  const columns = fighters.length > ONE_COLUMN ? 2 : 1;
  const list = el("ol", { className: "deeds" }, ...fighters.map(deedsLine));
  list.style.setProperty("--rows", String(Math.ceil(fighters.length / columns)));
  return list;
}

function deedsLine({ fighterId, name, damage, share, detail }: DeedsRowModel): HTMLElement {
  const bar = el("span", { className: "deeds-bar" }, el("span", {}));
  bar.style.setProperty("--share", String(share));
  return el(
    "li",
    { attrs: { "data-fighter": fighterId, title: detail } },
    el("span", { className: "spread baseline" }, el("span", {}, name), el("span", { className: "num" }, `${damage} damage`)),
    bar,
    el("span", { className: "muted small deeds-detail" }, detail),
  );
}

function sums(rows: readonly SumRowModel[]): HTMLElement {
  return el(
    "ul",
    { className: "sums" },
    ...rows.map(({ label, detail, amount }) => el("li", {}, el("span", {}, label), el("span", { className: "muted small" }, detail), el("span", { className: "num" }, ...withGold(amount)))),
  );
}
