import type { OfferedOptions } from "../../application/view/offeredOptions";
import type { PieceOf } from "../ui/piece";
import { box, button, icon, tray } from "../ui/pieces";
import { optionsPanel } from "./optionsPanel";
import "./optionsTray.css";

const HEADING = "Options";

/** Something else a page opens from its options, such as the campaign's statistics or the main menu. */
export interface OptionsLink {
  readonly label: string;
  readonly open: () => void;
}

/** The game's options behind an iron wheel, for a page with a corner or a bar to put it in. */
export const optionsTray = (options: OfferedOptions, links: readonly OptionsLink[] = []): PieceOf<"tray"> =>
  tray(
    { name: "options", heading: HEADING, face: [icon("options")] },
    optionsPanel(options),
    links.length > 0 && box({ name: "options-links" }, ...links.map(({ label, open }) => button("other", { key: label, leaves: true, press: open }, label))),
  );
