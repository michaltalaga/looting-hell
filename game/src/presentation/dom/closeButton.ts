import { el } from "./el";
import "./closeButton.css";

/** The cross in the upper right corner of a card laid over the screen, which puts it away. `focus` names it where the card is drawn anew under it. */
export function closeButton(onClick: () => void, label = "Close", focus?: string): HTMLButtonElement {
  return el("button", { className: "card-close", attrs: { type: "button", "aria-label": label, ...(focus === undefined ? {} : { "data-focus": focus }) }, onClick }, "×");
}
