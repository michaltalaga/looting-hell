import type { RosterRowModel } from "../../application/view/viewModel";
import type { CampSetting } from "../camp/campScene";
import { cardSlot } from "../camp/cardSlot";
import { fighterCard } from "../camp/fighterCard";
import { el } from "../dom/elements";
import { PageSurface } from "../dom/ui/pageSurface";

/** What the card needs of the screen it lies over. */
export interface PickedCardHost {
  /** What fighters are drawn in now. */
  readonly setting: () => CampSetting;
  /** Shows who is picked, or that nobody is. */
  readonly mark: (fighterId: string | null) => void;
}

/** The card of whoever the player picked among those who fought, as in camp: all that is told of them. */
export class PickedCard {
  readonly element = el("div", { className: "camp-hud" });
  private readonly place = new PageSurface(this.element);
  private readonly rows: readonly RosterRowModel[];
  private readonly host: PickedCardHost;
  private picked: string | null = null;

  constructor(rows: readonly RosterRowModel[], host: PickedCardHost) {
    this.rows = rows;
    this.host = host;
  }

  /** Opens somebody's card; picked again, they are let go of. */
  pick(fighterId: string): void {
    this.turnTo(fighterId === this.picked ? null : fighterId);
  }

  /** Puts the card away. */
  close(): void {
    this.turnTo(null);
  }

  /** A click beside everybody puts it away, as Escape does anywhere on the screen. */
  closesOn(stage: HTMLElement, screen: HTMLElement): void {
    stage.addEventListener("click", ({ target }) => {
      if (!(target instanceof Element && target.closest(".covering, [data-fighter]"))) this.close();
    });
    screen.addEventListener("keydown", ({ key }) => {
      if (key === "Escape") this.close();
    });
  }

  /** Draws the open card anew, as what fighters are drawn in has changed. */
  redraw(): void {
    const row = this.rows.find(({ fighterId }) => fighterId === this.picked);
    this.place.show(row && cardSlot(fighterCard(row, this.host.setting(), { actions: [] }), () => this.close()));
  }

  private turnTo(fighterId: string | null): void {
    if (fighterId === this.picked) return;
    this.picked = fighterId;
    this.host.mark(fighterId);
    this.redraw();
  }
}
