import type { SoundLevels, SoundOptions, VolumeId } from "../../application/sound/soundOptions";
import { LOUDEST } from "../../application/sound/soundOptions";
import type { Unsubscribe } from "../../domain/ports/eventBus";
import { el } from "../dom/elements";
import { InkCheckbox } from "../dom/inkCheckbox";
import { TallySlider } from "../dom/tallySlider";
import "./soundPanel.css";

const VOLUMES: readonly { readonly id: VolumeId; readonly name: string }[] = [
  { id: "master", name: "Master volume" },
  { id: "music", name: "Music" },
  { id: "effects", name: "Sound effects" },
];

/** The sound options themselves: a tally for each volume and what happens in the background, wherever they are opened. They show what was changed elsewhere too. */
export class SoundPanel {
  readonly element: HTMLElement;
  private readonly rows = VOLUMES.map(({ id, name }) => ({ id, name, slider: new TallySlider(LOUDEST, { "data-volume": id }), value: el("output", { className: "sound-value" }) }));
  private readonly quiet: InkCheckbox;
  private readonly stopListening: Unsubscribe;

  constructor(options: SoundOptions) {
    for (const { id, slider: { input } } of this.rows) input.addEventListener("input", () => options.change({ [id]: Number(input.value) }));
    this.quiet = new InkCheckbox((quietInBackground) => options.change({ quietInBackground }));
    this.element = el(
      "div",
      { className: "sound-panel" },
      ...this.rows.map(({ id, name, slider, value }) => el("label", { className: `sound-row sound-${id}` }, el("span", { className: "sound-name" }, name), slider.element, value)),
      el("label", { className: "sound-quiet" }, this.quiet.element, el("span", {}, "Mute when the game is in the background")),
    );
    this.show(options.levels);
    this.stopListening = options.listen((levels) => this.show(levels));
  }

  dispose(): void {
    this.stopListening();
  }

  private show(levels: SoundLevels): void {
    for (const { id, slider, value } of this.rows) {
      slider.show(levels[id]);
      value.textContent = String(levels[id]);
    }
    this.quiet.input.checked = levels.quietInBackground;
  }
}
