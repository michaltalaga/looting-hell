import type { RosterRowModel } from "../../application/view/viewModel";
import type { CampSetting } from "../camp/campScene";
import { cardSlot } from "../camp/cardSlot";
import { fighterCard } from "../camp/fighterCard";
import type { PieceOf } from "../ui/piece";
import { box } from "../ui/pieces";

/** The card of whoever the player picked among those who fought, as in camp: all that is told of them. */
export class PickedCard {
  private rows: readonly RosterRowModel[];
  private readonly picks: (fighterId: string | null) => void;
  private picked: string | null = null;

  /** `picks`: told who is picked as somebody else is, or that nobody is any more. */
  constructor(rows: readonly RosterRowModel[], picks: (fighterId: string | null) => void) {
    this.rows = rows;
    this.picks = picks;
  }

  /** Takes over what the cards of the same people tell now. */
  renew(rows: readonly RosterRowModel[]): void {
    this.rows = rows;
  }

  /** The card as it is while fighters are drawn so; nothing on its place while nobody is picked. */
  pieceIn(setting: CampSetting): PieceOf<"part"> {
    const row = this.rows.find(({ fighterId }) => fighterId === this.picked);
    return box({ name: "camp-hud" }, row && cardSlot(fighterCard(row, setting, { actions: [] }), this.close));
  }

  /** Opens somebody's card; picked again, they are let go of. */
  pick(fighterId: string): void {
    this.turnTo(fighterId === this.picked ? null : fighterId);
  }

  readonly close = (): void => this.turnTo(null);

  private turnTo(fighterId: string | null): void {
    if (fighterId === this.picked) return;
    this.picked = fighterId;
    this.picks(fighterId);
  }
}
