import type { Blow, BlowDrawings, DrawnBlow, HitSeen } from "../../../battle/blows/blowDrawings";
import { el } from "../../el";
import { fontReady, pageFont } from "../../fonts/pageFont";
import { OnPage } from "../../ui/kinds/drawing";
import { bloodSplash } from "./bloodSplash";
import { BlowCanvas } from "./blowCanvas";
import { DRAWN_FOR } from "./blowPicture";
import { WORDS_WEIGHT } from "./edgedWords";
import { missWord } from "./missWord";
import "./pageBlows.css";

/** How much smaller and larger a mark may be than it is drawn for: far off it must still be read, and from near it mustn't fill the picture. */
const SCALES = { least: 0.7, most: 1.2 } as const;
/** Letters of fewer of pixel art's squares than this can't be read. */
const FEWEST_SQUARES = 15;
/** What the game prints in. */
const FONT = "--print";

/** What blows came to, drawn by hand on a page: each on a small canvas of its own. */
export class PageBlows implements BlowDrawings {
  readonly element = el("div", { className: "blow-marks" });
  readonly sheet = new OnPage(this.element);
  private squares: number | undefined;

  constructor() {
    void fontReady(pageFont(FONT), WORDS_WEIGHT);
  }

  drawIn(squares: number | undefined): void {
    this.squares = squares;
  }

  begin(blow: Blow, { id, headToChest }: HitSeen): DrawnBlow {
    const picture = blow.wounds > 0 ? bloodSplash : missWord;
    const asLargeAsThey = Math.min(SCALES.most, Math.max(SCALES.least, headToChest / DRAWN_FOR));
    const scale = Math.max(asLargeAsThey, (FEWEST_SQUARES * (this.squares ?? 0)) / picture.letters(blow));
    const canvas = new BlowCanvas(picture, blow, { scale, squares: this.squares, font: pageFont(FONT) });
    canvas.element.dataset["fighter"] = id;
    this.element.append(canvas.element);
    const { left, top, right, bottom } = picture.reads(blow);
    return {
      lasts: picture.lasts,
      reads: { left: left * scale, top: top * scale, right: right * scale, bottom: bottom * scale },
      draw: (seconds, { x, y }) => canvas.draw(seconds, x, y),
      take: () => canvas.element.remove(),
    };
  }
}
