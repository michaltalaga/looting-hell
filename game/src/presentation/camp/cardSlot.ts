import { closeButton } from "../dom/closeButton";
import { el } from "../dom/elements";
import "./camp.css";

/** A card laid over a scene, at the side of it, with a way to close it. */
export function cardSlot(card: HTMLElement, close: () => void): HTMLElement {
  return el("aside", { className: "camp-card-slot", attrs: { "aria-label": "Chosen" } }, card, closeButton(close));
}
