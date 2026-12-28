import type { AbilityCardModel, MusterScreenModel, RosterTableRowModel } from "../../application/view/viewModel";
import type { Child, PieceOf } from "../ui/piece";
import { box, cell, column, columns, line, paragraph, row, rowName, rows, table, title, tray } from "../ui/pieces";

const HEADING = "Stats and abilities";

/** The roster exactly as the battle gets it, folded away for a player who wants the numbers. */
export const musterNumbers = (model: MusterScreenModel): PieceOf<"tray"> => tray({ name: "muster-numbers", heading: HEADING, button: "other", face: [line({}, HEADING)] }, box({ name: "muster-roster" }, rosterTable(model), applied(model.applied), abilityCards(model.abilities)));

const applied = (words: readonly string[]): Child => words.length > 0 && box({ name: "stack" }, title({ name: "heading" }, "Applied from home"), ...words.map((each) => paragraph({ name: "small" }, each)));

const abilityCards = (abilities: readonly AbilityCardModel[]): PieceOf<"part"> =>
  box(
    { name: "abilities" },
    ...abilities.map(({ name, source, rule }) => box({ name: "ability" }, box({ name: "spread baseline" }, line({ name: "ability-name" }, name), line({ name: "muted small" }, source)), line({ name: "small" }, rule))),
  );

const rosterTable = ({ statHeaders, rows: fighters }: MusterScreenModel): PieceOf<"part"> =>
  table(
    { name: "ready num", marks: { testid: "battle-roster" } },
    columns({}, row({}, column({}, "Fighter"), ...statHeaders.map((header) => column({ name: "right" }, header)), column({}, "Gear"))),
    rows({}, ...fighters.map(tableRow)),
  );

const tableRow = ({ fighterId, name, values, gear }: RosterTableRowModel): PieceOf<"part"> =>
  row(
    { key: fighterId, marks: { fighter: fighterId } },
    rowName({}, name),
    ...values.map(({ boosted, text }) => cell({ name: boosted ? "right green" : "right" }, text)),
    cell({}, line({ name: "gear" }, ...gear.map((item) => (item.fromHome ? line({ name: "badge tone-green" }, `${item.name} · ${item.fromHome}`) : line({}, item.name))))),
  );
