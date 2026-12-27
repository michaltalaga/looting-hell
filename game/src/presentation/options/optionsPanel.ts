import type { OfferedOptions } from "../../application/options/playerOptions";
import { el } from "../dom/elements";
import { SoundPanel } from "../sound/soundPanel";
import "./optionsPanel.css";
import { ChoicePanel } from "./choicePanel";
import { LookPanel } from "./lookPanel";

/** All of the game's options, wherever they are opened. They show what was changed elsewhere too. */
export class OptionsPanel {
  readonly element: HTMLElement;
  private readonly parts: readonly { readonly element: HTMLElement; dispose(): void }[];

  constructor({ look, pace, cursorSize, sound }: OfferedOptions) {
    this.parts = [...(look ? [new LookPanel(look)] : []), new ChoicePanel("Movement speed in battle", pace), new ChoicePanel("Cursor size", cursorSize), new SoundPanel(sound)];
    this.element = el("div", { className: "options-panel" }, ...this.parts.map(({ element }) => element));
  }

  dispose(): void {
    for (const part of this.parts) part.dispose();
  }
}
