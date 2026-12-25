import gold from "./gold.webp";
import { el } from "./elements";
import "./goldIcon.css";

/** The sign of gold, beside every sum of it. `name` says what it is where no word beside it does. */
export function goldIcon(size: number, name = ""): HTMLImageElement {
  const sign = el("img", { className: "gold-icon", attrs: { src: gold, alt: name } });
  sign.style.setProperty("--size", `${size}px`);
  return sign;
}
