import { TITLE_ART } from "../title/styles/kit";
import { el } from "./elements";
import "./logo.css";

/** The game's name in its molten lettering. It is a sign, not a link: clicking it does nothing. */
export function logo(): HTMLElement {
  return el("img", { className: "logo", attrs: { src: `${TITLE_ART}molten-logo.webp`, alt: "Looting Hell", width: "360", height: "318", draggable: "false" } });
}
