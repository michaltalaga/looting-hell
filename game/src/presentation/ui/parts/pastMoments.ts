import type { PastMomentModel } from "../../../application/view/viewModel";
import type { PieceOf } from "../piece";
import { actionButton, fold, item, line, list } from "../pieces";
import "./pastMoments.css";

/** When a moment was, in the player's own time. */
const HAPPENED_AT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** Earlier moments of the campaign or of a battle, each with what may be done with it, such as going back there, which leaves the tray they are in. */
export const pastMoments = <I>(models: readonly PastMomentModel<I>[], emit: (intent: I) => void, name: string): PieceOf<"part"> => list({ name: `history-moments ${name}` }, ...models.map((model) => pastMoment(model, emit)));

/** The same, folded away under this label. */
export const foldedMoments = <I>(label: string, models: readonly PastMomentModel<I>[], emit: (intent: I) => void, name: string): PieceOf<"fold"> => fold({ name: "history-folded", key: label, heading: label }, pastMoments(models, emit, name));

function pastMoment<I>({ label, at, outcome, actions }: PastMomentModel<I>, emit: (intent: I) => void): PieceOf<"part"> {
  const when = at !== undefined && line({ name: "muted small" }, line({ name: "history-time" }, HAPPENED_AT.format(at)), outcome && ` · ${outcome}`);
  const buttons = actions.map((action) => ({ ...actionButton(action, emit, "other", { label: `${action.label}: ${label}` }), leaves: true }));
  return item({ name: "spread" }, line({ name: "history-moment" }, line({}, label), when), line({ name: "history-actions" }, ...buttons));
}
