import { el } from "../../dom/elements";
import { PassingSign } from "../passingSign";
import "./walkingSign.css";

/** How long the sign is up, in milliseconds, from its coming until it is gone (`walkingSign.css`). */
const UP_FOR_MS = 4200;

/** The small note that comes up under the bar as a fight is over and the band walks about freely again. It leaves the field in sight, unlike the splash a fight begins with. */
export class WalkingSign extends PassingSign {
  constructor() {
    const words = [el("strong", {}, "You walk freely again"), el("span", {}, "Nobody who saw you is left standing.")];
    super(el("div", { className: "walking-sign", attrs: { "data-testid": "walking-sign", role: "status" } }, el("p", { className: "box" }, ...words)), UP_FOR_MS);
  }
}
