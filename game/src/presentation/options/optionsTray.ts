import type { OfferedOptions } from "../../application/options/playerOptions";
import { el, icon } from "../dom/elements";
import { Tray } from "../dom/tray";
import { OptionsPanel } from "./optionsPanel";
import "./optionsTray.css";

const GEAR = [
  "M10.1 5.3L10.4 2.7L13.6 2.7L13.9 5.3L15.5 5.9L17.4 4.3L19.7 6.6L18.1 8.5L18.7 10.1L21.3 10.4L21.3 13.6L18.7 13.9L18.1 15.5L19.7 17.4L17.4 19.7L15.5 18.1L13.9 18.7L13.6 21.3L10.4 21.3L10.1 18.7L8.5 18.1L6.6 19.7L4.3 17.4L5.9 15.5L5.3 13.9L2.7 13.6L2.7 10.4L5.3 10.1L5.9 8.5L4.3 6.6L6.6 4.3L8.5 5.9z",
  "M12 8.8a3.2 3.2 0 1 1 0 6.4a3.2 3.2 0 1 1 0-6.4z",
];
const ICON_SIZE = 20;
const HEADING = "Options";

/** Something else a page opens from its options, such as the campaign's statistics or the main menu. */
export interface OptionsLink {
  readonly label: string;
  readonly open: () => void;
}

/** The game's options behind a gear, for a page with a corner or a bar to put it in. */
export class OptionsTray {
  private readonly tray = new Tray("options");
  private readonly panel: OptionsPanel;

  constructor(options: OfferedOptions, links: readonly OptionsLink[] = []) {
    this.panel = new OptionsPanel(options);
    this.tray.render(HEADING, [icon(GEAR, ICON_SIZE)], [this.panel.element, ...(links.length > 0 ? [el("div", { className: "options-links" }, ...links.map((link) => this.link(link)))] : [])]);
  }

  get element(): HTMLElement {
    return this.tray.element;
  }

  /** Closes the tray first, as what it opens is laid over it. */
  private link({ label, open }: OptionsLink): HTMLElement {
    const follow = () => {
      this.tray.close();
      open();
    };
    return el("button", { className: "button button-small", attrs: { type: "button" }, onClick: follow }, label);
  }

  dispose(): void {
    this.panel.dispose();
  }
}
