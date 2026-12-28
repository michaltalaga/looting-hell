import type { Intent } from "../../application/view/intent";
import type { ChampionModel, DeedsRowModel, StatisticsChoiceModel, StatisticsModel, StatisticsPartModel, StatisticsSheetModel, SumRowModel, TallyModel } from "../../application/view/statisticsViewModel";
import type { CampSetting } from "../camp/campScene";
import { pictureOfPerson } from "../camp/pictured";
import { largeSheet } from "../ui/parts/largeSheet";
import type { PieceOf } from "../ui/piece";
import { box, caption, doll, facts, figure as figureOf, fold, head, heading as headingOf, item, keyOf, line, list, menu, paragraph, pressable, ranking, section, strong, term, title as titleOf, value as valueOf } from "../ui/pieces";
import "./statisticsSheet.css";

/** How tall the painted figure stands in for the champion's picture, in pixels. */
const STAND_IN_HEIGHT = 150;
/** Folds of one name: opening one closes the other. */
const FOLDS = "statistics";

/** The statistics laid over the screen: what the chosen battle, or the campaign, comes to, beside the battles to choose from, if there are any. */
export const statisticsSheet = ({ heading, choices, sheet, close }: StatisticsModel, emit: (intent: Intent) => void, setting: CampSetting): PieceOf<"over"> =>
  largeSheet(
    { label: heading, testId: "statistics", close: { label: close.label, key: keyOf(close.intent), press: () => emit(close.intent) } },
    box(
      { name: "statistics" },
      choices.length > 0 && menu({ name: "statistics-choices", label: "What to show" }, titleOf({ name: "heading" }, heading), list({}, ...choices.map((choice) => item({}, choiceLine(choice, emit))))),
      sheet ? sheetOf(sheet, setting) : paragraph({ name: "muted" }, "Counting…"),
    ),
  );

const choiceLine = ({ label, detail, outcome, isShown, intent }: StatisticsChoiceModel, emit: (intent: Intent) => void): PieceOf<"button"> => pressable({ name: "statistics-choice", key: keyOf(intent), isOn: isShown, press: () => emit(intent) }, line({}, label), line({ name: `small ${outcome ? `outcome-${outcome}` : "muted"}` }, detail));

function sheetOf({ title, subtitle, tallies, champion, fightersLabel, fighters, parts, folds, note }: StatisticsSheetModel, setting: CampSetting): PieceOf<"part"> {
  const whoFought: LaidPart | null = fighters.length > 0 ? { label: fightersLabel, contents: box({ name: "statistics-fighters" }, champion && championCard(champion, setting), ranking({ name: "deeds" }, ...fighters.map(deedsLine))) } : null;
  const others = parts.map(({ label, rows }: StatisticsPartModel): LaidPart => ({ label, contents: sums(rows) }));
  return section(
    // Another battle's sheet begins at its top, and with its first part open.
    { name: "statistics-sheet", key: title, label: title },
    head({}, titleOf({ name: "heading big" }, title), paragraph({ name: "muted" }, subtitle)),
    facts({ name: "tallies" }, ...tallies.map(tally)),
    note && paragraph({ name: "muted small" }, note),
    ...(folds ? foldedAway([...(whoFought ? [whoFought] : []), ...others]) : [sideBySide(whoFought, others)]),
  );
}

/** A part of the sheet: what it is called, and what is in it. */
interface LaidPart {
  readonly label: string;
  readonly contents: PieceOf<"part">;
}

/** Each part under its name, the first one open. */
const foldedAway = (parts: readonly LaidPart[]): readonly PieceOf<"fold">[] => parts.map(({ label, contents }, index) => fold({ name: "statistics-fold", key: label, among: FOLDS, isOpen: index === 0, heading: label, headingName: "heading" }, contents));

/** All parts open: who fought, and the others beside it. */
function sideBySide(whoFought: LaidPart | null, others: readonly LaidPart[]): PieceOf<"part"> {
  const open = ({ label, contents }: LaidPart) => section({ label }, headingOf({ name: "heading" }, label), contents);
  return box({ name: "statistics-parts" }, whoFought && open(whoFought), others.length > 0 && box({ name: "statistics-aside" }, ...others.map(open)));
}

const tally = ({ label, value, note }: TallyModel): PieceOf<"part"> => box({ name: "tally" }, term({ name: "eyebrow" }, label), valueOf({ name: "tally-value num" }, value), note && valueOf({ name: "muted small" }, note));

function championCard(champion: ChampionModel, setting: CampSetting): PieceOf<"part"> {
  const { title, name, damage, detail } = champion;
  return figureOf(
    { name: "champion", marks: { testid: "champion" } },
    pictureOfPerson(setting, champion, false, { name: "champion-figure", standIn: doll(champion.figure, STAND_IN_HEIGHT) }),
    caption({}, line({ name: "eyebrow" }, title), strong({ name: "heading champion-name" }, name), line({}, damage), detail && line({ name: "muted small" }, detail)),
  );
}

/** One of everyone who fought, with a bar as long as their share of the most damage anyone dealt, where that was noted. */
const deedsLine = ({ fighterId, name, dealt, details, fell }: DeedsRowModel): PieceOf<"part"> =>
  item(
    { marks: { fighter: fighterId } },
    line({ name: "spread baseline" }, line({}, name), dealt && line({ name: "num" }, dealt.amount)),
    dealt && line({ name: "deeds-bar", amounts: { share: dealt.share } }, line()),
    fell && line({ name: "small deeds-fell" }, fell),
    ...details.map((detail) => line({ name: "muted small" }, detail)),
  );

const sums = (rows: readonly SumRowModel[]): PieceOf<"part"> => list({ name: "sums" }, ...rows.map(({ label, detail, amount }) => item({}, line({}, label), line({ name: "num" }, amount), detail !== "" && line({ name: "muted small" }, detail))));
