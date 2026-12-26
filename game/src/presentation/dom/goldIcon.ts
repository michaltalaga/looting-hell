import { el } from "./elements";
import "./goldIcon.css";

/** The sign of gold, a small stack of coins, beside every sum of it, drawn in the game's look (`goldIcon.css`). `name` says what it is where no word beside it does. */
export function goldIcon(size: "large" | "small", name = ""): HTMLElement {
  return el("span", { className: `gold-icon ${size}`, attrs: name ? { role: "img", "aria-label": name } : { "aria-hidden": "true" } });
}
