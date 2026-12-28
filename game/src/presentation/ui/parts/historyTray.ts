import type { Intent } from "../../../application/view/intent";
import type { HistoryModel } from "../../../application/view/viewModel";
import type { PieceOf } from "../piece";
import { entry, icon, tray } from "../pieces";
import "./historyTray.css";
import { foldedMoments, pastMoments } from "./pastMoments";

/** The longest name a moment is saved under: what its line in the list holds. */
const LONGEST_NAME = 60;

/**
 * The way back to earlier moments of the campaign: this moment saved under a name, those saved before, how things
 * stood before each battle, and every step so far, folded away. Going anywhere closes it.
 */
export const historyTray = ({ heading, keep, kept, battles, earlierLabel, earlier }: HistoryModel, emit: (intent: Intent) => void): PieceOf<"tray"> =>
  tray(
    { name: "history", heading, button: "admin", face: [icon("admin"), icon("earlier")] },
    entry({ name: "history-save", key: "history-name", label: "Name of this moment", value: keep.name, longest: LONGEST_NAME, enters: keep.label, enter: (name) => emit({ type: "keepMoment", name }) }),
    kept.length > 0 && pastMoments(kept, emit, "history-kept"),
    battles.length > 0 && pastMoments(battles, emit, "history-battles"),
    earlier.length > 0 && foldedMoments(earlierLabel, earlier, emit, "history-steps"),
  );
