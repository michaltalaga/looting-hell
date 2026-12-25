import type { SoundLevels, SoundOptions } from "../../application/sound/soundOptions";
import type { Unsubscribe } from "../../domain/ports/eventBus";
import { icon } from "../dom/elements";
import { Tray } from "../dom/tray";
import { SoundPanel } from "./soundPanel";
import "./soundTray.css";

const LOUDSPEAKER = "M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z";
const SOUNDING = [LOUDSPEAKER, "M15.5 9.5a3.5 3.5 0 0 1 0 5", "M18 7a7 7 0 0 1 0 10"];
const SILENT = [LOUDSPEAKER, "M16 9.5l5 5", "M21 9.5l-5 5"];
const ICON_SIZE = 20;
const HEADING = "Sound";

/** The sound options behind a loudspeaker's button, crossed out while the master volume is at nothing. */
export class SoundTray {
  private readonly tray = new Tray("sound");
  private readonly panel: SoundPanel;
  private readonly stopListening: Unsubscribe;

  constructor(options: SoundOptions) {
    this.panel = new SoundPanel(options);
    this.tray.render(HEADING, faceOf(options.levels), [this.panel.element]);
    this.stopListening = options.listen((levels) => this.tray.face(HEADING, faceOf(levels)));
  }

  get element(): HTMLElement {
    return this.tray.element;
  }

  dispose(): void {
    this.stopListening();
    this.panel.dispose();
  }
}

const faceOf = ({ master }: SoundLevels) => [icon(master > 0 ? SOUNDING : SILENT, ICON_SIZE)];
