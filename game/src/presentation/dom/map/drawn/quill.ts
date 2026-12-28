import type { SheetDrawing } from "../../board/sheetDrawing";
import type { Spot } from "../../../space/spot";
import url from "./quill.webp";

/** Its few colours as pixel art. */
const COLOURS = ["#130a07", "#281c13", "#4e3d2a", "#6f5a3e", "#8d8378", "#b0a898", "#cfc6b2", "#e8dfca"];
/** How much of the way to the pen's tip the feather makes up in a second, as a power: it goes along with the hand, but not with each hatch. */
const FOLLOWS = 14;
/** How far it leans for each point that its top trails behind, in degrees, and the most it does. */
const LEANS = { each: 0.11, most: 13 } as const;
/** How much more slowly its top comes along. */
const TRAILS = 0.35;
/** How far above the parchment it is held where it draws nothing, in the picture's points. */
const LIFT = 16;

/** The quill that draws a map, held by nobody. */
export class Quill {
  readonly element: HTMLElement;
  private at: Spot | null = null;
  private top: Spot = { x: 0, y: 0 };

  constructor(drawing: SheetDrawing) {
    this.element = drawing.map(url, COLOURS);
    this.element.classList.add("hell-map-quill");
  }

  /** Goes for this spot of the picture, for so many seconds; `there`: how much it is there to be seen, from 0 to 1. */
  follow(spot: Spot & { readonly lifted: boolean }, seconds: number, there = 1): void {
    const aim = { x: spot.x, y: spot.y - (spot.lifted ? LIFT : 0) };
    const at = this.at ? nearer(this.at, aim, 1 - Math.exp(-FOLLOWS * seconds)) : aim;
    this.top = this.at ? nearer(this.top, at, 1 - Math.exp(-FOLLOWS * TRAILS * seconds)) : at;
    this.at = at;
    const leans = Math.max(-LEANS.most, Math.min(LEANS.most, (this.top.x - at.x) * LEANS.each));
    const { style } = this.element;
    style.setProperty("--x", at.x.toFixed(1));
    style.setProperty("--y", at.y.toFixed(1));
    style.setProperty("--leans", `${leans.toFixed(1)}deg`);
    style.opacity = there.toFixed(2);
  }
}

const nearer = (from: Spot, to: Spot, share: number): Spot => ({ x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share });
