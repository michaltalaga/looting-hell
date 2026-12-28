import type { TacticalFighterCard } from "../../../application/view/battle/tacticalViewModel";
import { cardSlot } from "../../camp/cardSlot";
import type { Child, PieceOf } from "../../ui/piece";
import { box, button, leavingKeys } from "../../ui/pieces";
import { Place } from "../../ui/place";
import "./fighterDetails.css";

/** Makes the card that tells all there is of one of the player's fighters, as the camp does; null for one it knows nothing of. */
export type CardOf = (fighterId: string) => PieceOf<"part"> | null;

/**
 * The card of one of the player's fighters, laid over the board at its right. Its button opens and closes it, and while it
 * is open it shows whoever was clicked or picked last. The battle goes on meanwhile. Without cards to show, there is no button.
 */
export class FighterDetails {
  /** Where the open card is. */
  readonly place = new Place();
  /** Has all of it shown again. */
  private readonly changed: () => void;
  private cardOf: CardOf | null = null;
  private fighterIds: readonly string[] = [];
  /** Who was picked alone when last told, or who is acting. */
  private chosen: string | null = null;
  /** Whose card is open, the card as it was made, and who is shown when it is next opened with nobody chosen. */
  private open: string | null = null;
  private card: PieceOf<"part"> | null = null;
  private last: string | null = null;

  constructor(changed: () => void) {
    this.changed = changed;
  }

  get isOpen(): boolean {
    return this.open !== null;
  }

  /** The open card, which lies over the board, under the panels. A click leaves the keys with the board, as on those. */
  get piece(): PieceOf<"part"> {
    return leavingKeys(box({ name: "tactics-details" }, this.card && cardSlot(this.card, () => this.close(), this.place)));
  }

  get button(): Child {
    return this.cardOf && button("other", { key: "details", isOn: this.isOpen, press: () => this.toggle() }, "Details");
  }

  /** Lets the player look at these cards from now on. */
  offer(cardOf: CardOf): void {
    this.cardOf = cardOf;
    this.changed();
  }

  /** Who there is, and who of them is chosen: whoever has just been chosen alone is shown, if anybody is. */
  hear(fighters: readonly Pick<TacticalFighterCard, "id" | "chosen">[]): void {
    this.fighterIds = fighters.map(({ id }) => id);
    const chosen = fighters.filter((fighter) => fighter.chosen);
    const alone = chosen.length === 1 ? (chosen[0]?.id ?? null) : null;
    if (alone === this.chosen) return;
    this.chosen = alone;
    if (alone !== null) this.turnTo(alone);
  }

  /** Shows this fighter in place of whoever is shown; nobody while the card is closed. */
  turnTo(fighterId: string): void {
    if (this.open !== null && this.open !== fighterId) this.openOn(fighterId);
  }

  /** Opens the card of this fighter. */
  openOn(fighterId: string): void {
    const card = this.cardOf?.(fighterId);
    if (!card) return;
    this.card = card;
    this.last = fighterId;
    this.open = fighterId;
    this.changed();
  }

  /** Makes the open card anew, as the look of things on it has changed. */
  redraw(): void {
    if (this.open !== null) this.openOn(this.open);
  }

  /** Closes the card; false if none was open. */
  close(): boolean {
    if (this.open === null) return false;
    this.open = null;
    this.card = null;
    this.changed();
    return true;
  }

  private toggle(): void {
    const shown = this.chosen ?? this.last ?? this.fighterIds[0];
    if (!this.close() && shown !== undefined) this.openOn(shown);
  }
}
