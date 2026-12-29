import type { SettingStore } from "../../domain/ports/settingStore";
import { el, icon } from "../dom/elements";
import type { CampListener, Steered } from "./campMoments";
import "./steeringHint.css";

/** The setting that keeps which ways to look about the player has used already. */
const KNOWN = "camp-ways-known";

/** A mouse, and on it what is used: its left button, its wheel or its right button. */
const MOUSE = ["M6 10a6 6 0 0 1 12 0v4a6 6 0 0 1-12 0z"];
const LEFT = "M6 10a6 6 0 0 1 4.5-5.8V11H6z";
const WHEEL = "M12 6.5v4";
const RIGHT = "M18 10a6 6 0 0 0-4.5-5.8V11H18z";

/** A way to look about the camp: what the mouse does for it, and what fingers do, if they can. */
interface WayToLook {
  readonly how: Steered;
  readonly part: string;
  readonly mouse: string;
  readonly touch?: string;
}

const WAYS: readonly WayToLook[] = [
  { how: "moves", part: LEFT, mouse: "Drag to move", touch: "Drag to move" },
  { how: "nears", part: WHEEL, mouse: "Wheel to go closer", touch: "Pinch to go closer" },
  { how: "rises", part: WHEEL, mouse: "Ctrl and wheel to go up or down" },
  { how: "looksRound", part: RIGHT, mouse: "Right button to look round", touch: "Turn two fingers to look round" },
];

/** Says how to look about the camp. Each way goes once the player has used it, and is never told again in this browser. */
export class SteeringHint {
  readonly element = el("ul", { className: "steering-hint", attrs: { "aria-hidden": "true" } });
  private readonly settings: SettingStore;
  private readonly known: Set<string>;

  constructor(settings: SettingStore) {
    this.settings = settings;
    this.known = new Set((settings.read(KNOWN) ?? "").split(" ").filter(Boolean));
    this.draw();
  }

  readonly hear: CampListener = (moment) => {
    if (moment.type !== "steered" || this.known.has(moment.how)) return;
    this.known.add(moment.how);
    this.settings.write(KNOWN, [...this.known].join(" "));
    this.draw();
  };

  private draw(): void {
    const untold = WAYS.filter(({ how }) => !this.known.has(how));
    this.element.hidden = untold.length === 0;
    this.element.replaceChildren(...untold.map(({ how, part, mouse, touch }) => {
      const byTouch = touch === undefined ? [] : [el("span", { className: "by-touch" }, touch)];
      return el("li", { attrs: { "data-way": how } }, el("span", { className: "by-mouse" }, icon([...MOUSE, part], 20), mouse), ...byTouch);
    }));
  }
}
