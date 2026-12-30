import type { AwaitingModel, ClientModel } from "../../application/view/awaitingModel";
import { Changes } from "../ui/changes";
import { plate } from "../ui/parts/plate";
import type { PieceOf } from "../ui/piece";
import { group, line, live } from "../ui/pieces";

/** What is laid over somebody who waits there for the band: who they are, what they wait for, and once they have heard, what comes of that. */
export class AwaitingTag {
  readonly piece: PieceOf<"live">;
  private readonly changes = new Changes();
  private hasHeard = false;

  /** `testid`: what they are there as. `heard`: the name of how it is drawn once they have heard. */
  constructor({ name, trade, waits, verdict }: AwaitingModel, { testid, heard }: { readonly testid: string; readonly heard: string }) {
    this.piece = live(this.changes.listen, () =>
      group(
        { name: `awaiting-tag ${this.hasHeard ? heard : ""}`, label: `${name}, ${trade.toLowerCase()}`, marks: { testid } },
        plate(line({ name: "plate-name" }, name), line({ name: "awaiting-says", isTold: true }, this.hasHeard ? verdict : waits)),
      ));
  }

  /** They have heard what they waited for. */
  answer(): void {
    this.hasHeard = true;
    this.changes.tell();
  }
}

/** Of whoever had the mission done, who hears how it went. */
export const clientTag = (client: ClientModel): AwaitingTag => new AwaitingTag(client, { testid: "client", heard: client.isServed ? "served" : "refuses" });

/** Of whoever asks at the gate whether there is anything to declare. */
export const customsTag = (officer: AwaitingModel): AwaitingTag => new AwaitingTag(officer, { testid: "customs", heard: "stamped" });
