import type { SheetDrawing } from "../../board/sheetDrawing";
import type { Spot } from "../../../space/spot";
import brushUrl from "./brush.webp";
import quillUrl from "./quill.webp";
import type { WaySpot } from "./wayOver";

/** What a map is drawn or painted with: its picture, whose lower left corner is its tip, and the class that says how large it is. */
export interface ToolLook {
  readonly url: string;
  readonly className: string;
  /** Its few colours as pixel art. */
  readonly colours: readonly string[];
}

export const QUILL: ToolLook = { url: quillUrl, className: "hell-map-quill", colours: ["#130a07", "#281c13", "#4e3d2a", "#6f5a3e", "#8d8378", "#b0a898", "#cfc6b2", "#e8dfca"] };
export const PAINTBRUSH: ToolLook = { url: brushUrl, className: "hell-map-brush", colours: ["#130a07", "#281c13", "#3c2a1a", "#543118", "#752f10", "#91602f", "#b89057", "#d5ba91"] };

/** How much of the way to where its tip is to be it makes up in a second, as a power: it goes along with the hand, but not with each hatch. */
const FOLLOWS = 14;
/** How far it leans for each point that its top trails behind, in degrees, and the most it does. */
const LEANS = { each: 0.11, most: 13 } as const;
/** How much more slowly its top comes along. */
const TRAILS = 0.35;
/** How far above the parchment it is held where it does nothing, in the picture's points. */
const LIFT = 16;

/** A tool that works on a map, held by nobody. It isn't seen until it is led somewhere. */
export class HeldTool {
  readonly element: HTMLElement;
  private at: Spot | null = null;
  private top: Spot = { x: 0, y: 0 };

  constructor(drawing: SheetDrawing, { url, className, colours }: ToolLook) {
    ({ element: this.element } = drawing.map(url, colours));
    this.element.classList.add("hell-map-tool", className);
    this.element.style.opacity = "0";
  }

  /** Goes for this spot of the picture, for so many seconds; `there`: how much it is there to be seen, from 0 to 1. */
  follow(spot: WaySpot, seconds: number, there = 1): void {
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
