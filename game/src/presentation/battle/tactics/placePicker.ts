import { choiceTray } from "../../ui/parts/choiceTray";
import { lookCardFace } from "../../ui/parts/lookCard";
import type { PieceOf } from "../../ui/piece";
import { link } from "../../ui/pieces";

/** A place the battle can be fought in: its name, and a picture of it. */
export interface PlaceChoice {
  readonly id: string;
  readonly name: string;
  readonly picture: string;
}

/** A button that names the place fought in and opens a tray of the others: cards that each lead to a new battle there. */
export const placePicker = (places: readonly PlaceChoice[], chosen: string, addressOf: (id: string) => string): PieceOf<"tray"> =>
  choiceTray(
    { name: "place-picker", label: "Place", heading: "Places", tip: "Fight somewhere else", chosen: places.find(({ id }) => id === chosen)?.name ?? "" },
    ...places.map(({ id, name, picture }) => link({ name: `look-card${id === chosen ? " chosen" : ""}`, key: id, to: addressOf(id), isHere: id === chosen }, ...lookCardFace(name, picture))),
  );
