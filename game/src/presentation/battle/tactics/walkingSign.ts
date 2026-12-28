import { el } from "../../dom/elements";
import { PassingSign } from "../passingSign";
import "./walkingSign.css";

/** How long the sign is up, in milliseconds, from its coming until it is gone (`walkingSign.css`). */
const UP_FOR_MS = 4200;

/** The small note that comes up under the bar as a fight is over and the band walks about freely again. It leaves the field in sight, unlike the splash a fight begins with. */
export class WalkingSign extends PassingSign {
  private readonly note: HTMLElement;

  constructor() {
    const note = el("p", { className: "box" });
    super(el("div", { className: "walking-sign", attrs: { "data-testid": "walking-sign", role: "status" } }, note), UP_FOR_MS);
    this.note = note;
  }

  /** Says that the fight is over, and whether anybody of the enemy is left who knows nothing of it. */
  tell(isFieldTaken: boolean): void {
    const [heading, line] = isFieldTaken ? ["The field is yours", "Nobody of the enemy is left standing."] : ["You walk freely again", "Nobody who saw you is left standing."];
    this.note.replaceChildren(el("strong", {}, heading), el("span", {}, line));
    this.show();
  }
}
