import type { Spot } from "../../../space/spot";
import type { WaySpot } from "./wayOver";
import type { Work } from "./work";

/** Seconds the pen takes to get to some words, and to write them. */
const TAKES = { getting: 0.35, writing: 1.1 } as const;

/** One line of what is written, from its box's corner. */
interface Line {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly foot: number;
}

/** How high in a line the pen goes up and down as it writes, as shares of it, and how many times across it does. */
const HAND = { middle: 0.58, sway: 0.2, across: 9 } as const;

/** Words on the page being written: they come out letter by letter, line after line, as the pen gets there. */
export class Writing implements Work {
  readonly takes = TAKES.getting + TAKES.writing;
  private readonly words: HTMLElement;
  private readonly onPicture: (spot: Spot) => Spot;

  /** `onPicture`: where a spot of the page is on the picture that the pen draws. */
  constructor(words: HTMLElement, onPicture: (spot: Spot) => Spot) {
    this.words = words;
    this.onPicture = onPicture;
  }

  spotAt(seconds: number): WaySpot | null {
    this.words.classList.remove("undrawn");
    const writing = seconds - TAKES.getting;
    const spot = this.show(Math.min(0.999, writing / TAKES.writing));
    return spot && { ...this.onPicture(spot), lifted: writing < 0 };
  }

  /** Has all of it there. */
  finish(): void {
    this.words.classList.remove("undrawn");
    this.show(1);
  }

  /** Shows this share of it, and says where the pen is then, on the page; null where nothing is laid out, or nothing is left to write. */
  private show(share: number): Spot | null {
    const { words } = this;
    if (share >= 1) {
      words.style.clipPath = "";
      return null;
    }
    const box = words.getBoundingClientRect();
    const lines = this.lines(box);
    let left = lines.reduce((sum, line) => sum + line.right - line.left, 0) * Math.max(0, share);
    let shown = "";
    let pen: Spot | null = null;
    for (const line of lines) {
      const wide = Math.min(left, line.right - line.left);
      left -= wide;
      shown += `M${line.left} ${line.top}H${line.left + wide}V${line.foot}H${line.left}Z`;
      const high = line.foot - line.top;
      if (wide > 0 || !pen) pen = { x: box.left + line.left + wide, y: box.top + line.top + high * (HAND.middle + HAND.sway * Math.sin((wide / high) * HAND.across)) };
    }
    words.style.clipPath = `path("${shown || "M0 0Z"}")`;
    return pen;
  }

  private lines(box: DOMRect): readonly Line[] {
    const range = this.words.ownerDocument.createRange();
    range.selectNodeContents(this.words);
    return [...range.getClientRects()].map((line) => ({ left: line.left - box.left, right: line.right - box.left, top: line.top - box.top, foot: line.bottom - box.top }));
  }
}
