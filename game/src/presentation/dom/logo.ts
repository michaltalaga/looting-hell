import moltenLogo from "../title/art/molten-logo.webp";
import { el } from "./elements";
import "./logo.css";

/** The game's name in its molten lettering. It is a sign, not a link: clicking it does nothing. */
export function logo(): HTMLElement {
  return el("img", { className: "logo", attrs: { src: moltenLogo, alt: "Looting Hell", width: "360", height: "318" } });
}
