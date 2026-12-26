import type { OfferedOptions } from "../../application/options/playerOptions";
import { el } from "../dom/elements";
import { optionsIcon } from "../dom/paintedIcons";
import { Tray } from "../dom/tray";
import { OptionsPanel } from "./optionsPanel";
import "./optionsTray.css";

const HEADING = "Options";

/** Something else a page opens from its options, such as the campaign's statistics or the main menu. */
export interface OptionsLink {
  readonly label: string;
  readonly open: () => void;
}

/** The game's options behind an iron wheel, for a page with a corner or a bar to put it in. */
export class OptionsTray {
  private readonly tray = new Tray("options");
  private readonly panel: OptionsPanel;

  constructor(options: OfferedOptions, links: readonly OptionsLink[] = []) {
    this.panel = new OptionsPanel(options);
    this.tray.render(HEADING, [optionsIcon()], [this.panel.element, ...(links.length > 0 ? [el("div", { className: "options-links" }, ...links.map((link) => this.link(link)))] : [])]);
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
