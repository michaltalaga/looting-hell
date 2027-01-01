import type { Emit } from "../../application/view/intent";
import type { AftermathScreenModel, FallenModel, VeteranModel } from "../../application/view/viewModel";
import { largeSheet } from "../ui/parts/largeSheet";
import type { Child, PieceOf } from "../ui/piece";
import { actionButton, box, head, heading as headingOf, keyOf, line, paragraph, section, title } from "../ui/pieces";
import "./detailsSheet.css";

/** All there is to know of the battle, on a sheet laid over the screen: who got what, where each piece of loot went, what the battle was like, and the way to its statistics. */
export function detailsSheet(model: AftermathScreenModel, emit: Emit): PieceOf<"over"> {
  const { close } = model.details;
  return largeSheet(
    { label: "Battle report", testId: "battle-details", close: { label: close.label, key: keyOf(close.intent), press: () => emit(close.intent) } },
    box(
      { name: "battle-details" },
      head({}, title({ name: "heading big" }, model.mission?.name ?? model.title), paragraph({ name: "muted" }, model.summary)),
      box(
        { name: "details-columns" },
        column(part("The band", ...[...model.fallen, ...model.standing].map((fighter) => told(fighter.name, whatBefell(fighter))))),
        column(
          model.loot.length > 0 && part("Loot", ...model.loot.map(({ name, detail, amount }) => told(name, `${detail} · ${amount}`))),
          model.underdog && part("Underdog bonus", paragraph({}, model.underdog)),
          model.abilities.length > 0 && part("Abilities that took effect", ...model.abilities.map(({ name, when }) => told(name, when))),
          model.battlefield !== null && told("Battlefield", model.battlefield),
        ),
      ),
      box({ name: "details-foot" }, model.upkeepNote !== null && paragraph({ name: "muted" }, model.upkeepNote), actionButton(model.statistics, emit, "other")),
    ),
  );
}

function whatBefell(fighter: VeteranModel | FallenModel): string {
  const fate = "verdict" in fighter ? [`${fighter.verdict} (${fighter.consequence})`] : [];
  const { growth } = fighter;
  return [...fate, ...(growth ? [`${growth.learnt} ${growth.of}`] : []), ...(growth?.levels ?? []).map((level) => `${level.label}: ${level.gain}`)].join(" · ") || "Learnt nothing";
}

const column = (...parts: readonly Child[]): PieceOf<"part"> => box({ name: "details-column" }, ...parts);
const part = (heading: string, ...rows: readonly Child[]): PieceOf<"part"> => section({ name: "details-part" }, headingOf({ name: "heading" }, heading), ...rows);
const told = (name: string, text: string): PieceOf<"part"> => box({ name: "details-row" }, line({ name: "name" }, name), line({ name: "muted" }, text));
