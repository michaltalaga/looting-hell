import type { PlayerOptions } from "../../application/options/playerOptions";
import { el } from "../dom/elements";
import { SoundPanel } from "../sound/soundPanel";
import "./optionsPanel.css";
import { PacePanel } from "./pacePanel";

/** All of the game's options, wherever they are opened. They show what was changed elsewhere too. */
export class OptionsPanel {
  readonly element: HTMLElement;
  private readonly parts: readonly (PacePanel | SoundPanel)[];

  constructor({ pace, sound }: PlayerOptions) {
    this.parts = [new PacePanel(pace), new SoundPanel(sound)];
    this.element = el("div", { className: "options-panel" }, ...this.parts.map(({ element }) => element));
  }

  dispose(): void {
    for (const part of this.parts) part.dispose();
  }
}
