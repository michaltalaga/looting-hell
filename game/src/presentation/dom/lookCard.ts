import type { LookChoice } from "../../application/view/offeredOptions";
import { el } from "./elements";
import "./lookCard.css";

/** A card to choose a look by, marked when it is the one now. */
export function lookCard({ id, name, picture }: LookChoice, chosen: boolean, pick: (id: string) => void): HTMLButtonElement {
  const card = el("button", { className: "look-card", attrs: { type: "button", "data-look": id, "data-focus": `look:${id}` }, onClick: () => pick(id) }, ...lookCardFace(name, picture));
  markLookCard(card, chosen);
  return card;
}

/** Marks a look's card as the one now, or no longer. */
export function markLookCard(card: HTMLElement, chosen: boolean): void {
  card.classList.toggle("chosen", chosen);
  card.setAttribute("aria-pressed", String(chosen));
}

/** What any such card shows: a picture, or a plain ground where there is none, with a name under it. */
export function lookCardFace(name: string, picture: string | null): readonly HTMLElement[] {
  return [
    picture ? el("img", { className: "look-picture", attrs: { src: picture, alt: "" } }) : el("span", { className: "look-picture plain", attrs: { "aria-hidden": "true" } }),
    el("span", { className: "look-card-name" }, name),
  ];
}
