import type { Spot } from "../../../space/spot";

/** One line of what is written, from its box's corner. */
interface Line {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly foot: number;
}

/** How high in a line the pen goes up and down as it writes, as shares of it, and how many times across it does. */
const HAND = { middle: 0.58, sway: 0.2, across: 9 } as const;

/** Words on the page as they are being written: they come out letter by letter, line after line. */
export class Writing {
  private readonly words: HTMLElement;

  constructor(words: HTMLElement) {
    this.words = words;
  }

  /** Shows this share of it, and says where the pen is then, on the page; null where nothing is laid out. */
  at(share: number): Spot | null {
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
