import type { PieceOf } from "../../ui/piece";
import { line, status, strong } from "../../ui/pieces";
import { PassingSign } from "../passingSign";
import "./walkingSign.css";

/** How long the sign is up, in milliseconds, from its coming until it is gone (`walkingSign.css`). */
const UP_FOR_MS = 4200;

/** The small note that comes up under the bar as a fight is over and the band walks about freely again. It leaves the field in sight, unlike the splash a fight begins with. */
export class WalkingSign extends PassingSign {
  private words: readonly [heading: string, line: string] | null = null;

  constructor(changed: () => void) {
    super(UP_FOR_MS, changed);
  }

  /** Read out as its words come, so it is there before them. */
  get piece(): PieceOf<"part"> {
    const { words } = this;
    return status({ name: `walking-sign ${this.state}`, marks: { testid: "walking-sign" } }, words && line({ name: "box", key: this.key }, strong({}, words[0]), line({}, words[1])));
  }

  /** Says that the fight is over, and whether anybody of the enemy is left who knows nothing of it. */
  tell(isFieldTaken: boolean): void {
    this.words = isFieldTaken ? ["The field is yours", "Nobody of the enemy is left standing."] : ["You walk freely again", "Nobody who saw you is left standing."];
    this.show();
  }
}
