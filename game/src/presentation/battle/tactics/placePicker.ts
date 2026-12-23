import { el } from "../../dom/elements";
import { ChoiceTray } from "../choiceTray";

/** A place the battle can be fought in: its name, and a picture of it. */
export interface PlaceChoice {
  readonly id: string;
  readonly name: string;
  readonly picture: string;
}

/** A button that names the place fought in and opens a tray of the others: cards that each lead to a new battle there. */
export function placePicker(places: readonly PlaceChoice[], chosen: string, addressOf: (id: string) => string): HTMLElement {
  const tray = new ChoiceTray({ label: "Place", title: "Fight somewhere else", trayLabel: "Places" }, "place-picker");
  const cards = places.map(({ id, name, picture }) =>
    el(
      "a",
      { className: `look-card${id === chosen ? " chosen" : ""}`, attrs: { href: addressOf(id), ...(id === chosen ? { "aria-current": "page" } : {}) } },
      el("img", { className: "look-picture", attrs: { src: picture, alt: "" } }),
      el("span", { className: "look-card-name" }, name),
    )
  );
  tray.show(places.find(({ id }) => id === chosen)?.name ?? "", cards);
  return tray.element;
}
