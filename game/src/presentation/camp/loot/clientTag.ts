import type { ClientModel } from "../../../application/view/haulModel";
import { Changes } from "../../ui/changes";
import { plate } from "../../ui/parts/plate";
import type { PieceOf } from "../../ui/piece";
import { group, line, live } from "../../ui/pieces";

/** What is laid over whoever had the mission done: who they are, what they wait for, and once they have heard of it, what comes of that. */
export class ClientTag {
  readonly piece: PieceOf<"live">;
  private readonly changes = new Changes();
  private hasHeard = false;

  constructor({ name, trade, waits, verdict, isServed }: ClientModel) {
    const heard = isServed ? "served" : "refuses";
    this.piece = live(this.changes.listen, () =>
      group(
        { name: `client-tag ${this.hasHeard ? heard : ""}`, label: `${name}, ${trade.toLowerCase()}`, marks: { testid: "client" } },
        plate(line({ name: "plate-name" }, name), line({ name: "client-says", isTold: true }, this.hasHeard ? verdict : waits)),
      ));
  }

  /** They have heard how it went. */
  answer(): void {
    this.hasHeard = true;
    this.changes.tell();
  }
}
