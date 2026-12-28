import type { TacticalIntent } from "../../../application/view/battle/tacticalIntent";
import type { BattleHistoryModel } from "../../../application/view/battle/tacticalViewModel";
import { foldedMoments, pastMoments } from "../../ui/parts/pastMoments";
import type { PieceOf } from "../../ui/piece";
import { heading, icon, tray } from "../../ui/pieces";

/** The way back to earlier moments of a battle: before each of the player's turns, the rounds before the last one folded away. Going anywhere closes it. */
export function battleHistoryTray({ heading: called, undo, rounds, beginning }: BattleHistoryModel, emit: (intent: TacticalIntent) => void, opened: (isOpen: boolean) => void): PieceOf<"tray"> {
  const [latest, ...earlier] = rounds;
  return tray(
    { name: "history", heading: called, button: "admin", face: [icon("admin"), icon("earlier")], opened },
    undo && pastMoments([undo], emit, "history-undo"),
    latest && heading({ name: "heading" }, latest.label),
    latest && pastMoments(latest.moments, emit, "history-turns"),
    ...earlier.map(({ label, moments }) => foldedMoments(label, moments, emit, "history-turns")),
    beginning && pastMoments([beginning], emit, "history-beginning"),
  );
}
