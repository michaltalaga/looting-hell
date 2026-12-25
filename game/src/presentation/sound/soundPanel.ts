import type { SoundLevels, SoundOptions, VolumeId } from "../../application/sound/soundOptions";
import { LOUDEST } from "../../application/sound/soundOptions";
import type { Unsubscribe } from "../../domain/ports/eventBus";
import { el } from "../dom/elements";
import "./soundPanel.css";

const STEP = 5;
const VOLUMES: readonly { readonly id: VolumeId; readonly name: string }[] = [
  { id: "master", name: "Master volume" },
  { id: "music", name: "Music" },
  { id: "effects", name: "Sound effects" },
];

/** The sound options themselves: a slider for each volume and what happens in the background, wherever they are opened. They show what was changed elsewhere too. */
export class SoundPanel {
  readonly element: HTMLElement;
  private readonly rows = VOLUMES.map(({ id, name }) => ({ id, name, slider: slider(id), value: el("output", { className: "sound-value" }) }));
  private readonly quiet = el("input", { attrs: { type: "checkbox", role: "switch" } });
  private readonly stopListening: Unsubscribe;

  constructor(options: SoundOptions) {
    for (const { id, slider: input } of this.rows) input.addEventListener("input", () => options.change({ [id]: Number(input.value) }));
    this.quiet.addEventListener("change", () => options.change({ quietInBackground: this.quiet.checked }));
    this.element = el(
      "div",
      { className: "sound-panel" },
      ...this.rows.map(({ id, name, slider: input, value }) => el("label", { className: `sound-row sound-${id}` }, el("span", { className: "sound-name" }, name), input, value)),
      el("label", { className: "sound-quiet" }, this.quiet, el("span", {}, "Mute when the game is in the background")),
    );
    this.show(options.levels);
    this.stopListening = options.listen((levels) => this.show(levels));
  }

  dispose(): void {
    this.stopListening();
  }

  private show(levels: SoundLevels): void {
    for (const { id, slider: input, value } of this.rows) {
      input.value = String(levels[id]);
      input.style.setProperty("--level", `${(levels[id] / LOUDEST) * 100}%`);
      value.textContent = String(levels[id]);
    }
    this.quiet.checked = levels.quietInBackground;
  }
}

function slider(id: VolumeId): HTMLInputElement {
  return el("input", { className: "sound-slider", attrs: { type: "range", min: "0", max: String(LOUDEST), step: String(STEP), "data-volume": id } });
}
