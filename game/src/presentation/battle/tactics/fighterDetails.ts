import type { TacticalFighterCard } from "../../../application/view/battle/tacticalViewModel";
import type { BattleFighterId } from "../../../domain/battle/battleState";
import { cardSlot } from "../../camp/cardSlot";
import { button, el } from "../../dom/elements";
import "./fighterDetails.css";

/** Makes the card that tells all there is of one of the player's fighters, as the camp does; null for one it knows nothing of. */
export type CardOf = (fighterId: BattleFighterId) => HTMLElement | null;

/**
 * The card of one of the player's fighters, laid over the board at its right. Its button opens and closes it, and while it
 * is open it shows whoever was clicked or picked last. The battle goes on meanwhile. Without cards to show, there is no button.
 */
export class FighterDetails {
  /** Lies over the board, under the panels. */
  readonly element = el("div", { className: "tactics-details" });
  readonly button = button("other", { attrs: { "aria-pressed": "false" }, onClick: () => this.toggle() }, "Details");
  /** Told whether the card is open, once that changes. */
  private readonly changed: (isOpen: boolean) => void;
  private cardOf: CardOf | null = null;
  private fighterIds: readonly BattleFighterId[] = [];
  /** Who was picked alone when last told, or who is acting. */
  private chosen: BattleFighterId | null = null;
  /** Whose card is open, and who is shown when it is next opened with nobody chosen. */
  private open: BattleFighterId | null = null;
  private last: BattleFighterId | null = null;

  constructor(changed: (isOpen: boolean) => void) {
    this.changed = changed;
    this.button.hidden = true;
    // A click leaves the keys with the board, as on the other panels.
    this.element.addEventListener("mousedown", (event) => event.preventDefault());
  }

  /** Lets the player look at these cards from now on. */
  offer(cardOf: CardOf): void {
    this.cardOf = cardOf;
    this.button.hidden = false;
  }

  /** Who there is, and who of them is chosen: whoever has just been chosen alone is shown, if anybody is. */
  show(fighters: readonly Pick<TacticalFighterCard, "id" | "chosen">[]): void {
    this.fighterIds = fighters.map(({ id }) => id);
    const chosen = fighters.filter((fighter) => fighter.chosen);
    const alone = chosen.length === 1 ? (chosen[0]?.id ?? null) : null;
    if (alone === this.chosen) return;
    this.chosen = alone;
    if (alone !== null) this.turnTo(alone);
  }

  /** Shows this fighter in place of whoever is shown; nobody while the card is closed. */
  turnTo(fighterId: BattleFighterId): void {
    if (this.open !== null && this.open !== fighterId) this.openOn(fighterId);
  }

  /** Opens the card of this fighter. */
  openOn(fighterId: BattleFighterId): void {
    const card = this.cardOf?.(fighterId);
    if (!card) return;
    this.last = fighterId;
    this.element.replaceChildren(cardSlot(card, () => this.close()));
    this.setOpen(fighterId);
  }

  /** Closes the card; false if none was open. */
  close(): boolean {
    if (this.open === null) return false;
    this.element.replaceChildren();
    this.setOpen(null);
    return true;
  }

  /** Has the open card made again, once the battle is drawn another way. */
  redraw(): void {
    if (this.open !== null) this.openOn(this.open);
  }

  private toggle(): void {
    const shown = this.chosen ?? this.last ?? this.fighterIds[0];
    if (!this.close() && shown !== undefined) this.openOn(shown);
  }

  private setOpen(fighterId: BattleFighterId | null): void {
    this.open = fighterId;
    this.button.setAttribute("aria-pressed", String(fighterId !== null));
    this.changed(fighterId !== null);
  }
}
