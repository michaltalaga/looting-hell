import { Changes } from "../../ui/changes";
import type { PieceOf } from "../../ui/piece";
import { line, live } from "../../ui/pieces";

/** What a thing fetches, read over it while it is sold; the sum it goes into is read out instead. */
export class PriceTag {
  readonly piece: PieceOf<"live">;
  private readonly changes = new Changes();
  private isTold = false;

  constructor(price: string) {
    this.piece = live(this.changes.listen, () => line({ name: `find-price ${this.isTold ? "told" : ""}`, unread: true }, price));
  }

  /** Whether it is to be read now. */
  tell(isTold: boolean): void {
    if (isTold === this.isTold) return;
    this.isTold = isTold;
    this.changes.tell();
  }
}
