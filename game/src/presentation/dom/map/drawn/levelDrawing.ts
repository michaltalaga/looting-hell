import type { Film } from "../../board/sheetDrawing";
import type { Spot } from "../../../space/spot";
import { everyFrame } from "../frames";
import type { Hurry } from "../hurry";
import type { Coming, NewOnMap } from "../mapHand";
import { HeldTool, PAINTBRUSH, QUILL } from "./heldTool";
import type { HandTools } from "./penAndBrush";
import { COMING, LEAVING, ToolAtWork } from "./toolAtWork";
import type { Unfinished } from "./unfinished";
import { lower, oneAfterAnother } from "./work";
import { Writing } from "./writing";

/** Seconds from when it is to be drawn until the pen is put to it, and from when that has done its work until the brush is. */
const PAUSES = { pen: COMING, brush: COMING + 0.2 } as const;
/** Seconds between two sounds of a tool. */
const HEARD_EVERY = { pen: 0.3, brush: 0.42 } as const;

/** One level being drawn and then painted on a map that lies on the screen. Until it is, none of it is to be seen. */
export class LevelDrawing implements Coming {
  readonly isHidden: Promise<void>;
  private readonly isThere: Promise<void>;
  private readonly tellThere: () => void;
  private readonly what: NewOnMap;
  private readonly tools: HandTools;
  private readonly quill: HeldTool;
  private readonly brush: HeldTool;
  private readonly writings: readonly Writing[];
  private film: Film | null = null;
  /** What shows it as it is now, so many seconds after it was shown last, and says whether that was the last of it; null where that can't be shown. */
  private show: ((passed: number) => boolean) | null = null;
  private seconds = -PAUSES.pen;
  private isOver = false;

  /** `unfinished`: kept once it is known how it is made, with null where that can't be shown, so that it is simply there. */
  constructor(what: NewOnMap, tools: HandTools, unfinished: Promise<Unfinished | null>) {
    this.what = what;
    this.tools = tools;
    this.quill = new HeldTool(what.drawing, QUILL);
    this.brush = new HeldTool(what.drawing, PAINTBRUSH);
    this.writings = what.names.map((name) => new Writing(name, (spot) => this.onPicture(spot)));
    what.sheet.classList.add("being-drawn");
    for (const each of [...what.names, ...what.marks]) each.classList.add("undrawn");
    this.isHidden = unfinished.then((known) => this.hide(known));
    ({ promise: this.isThere, resolve: this.tellThere } = Promise.withResolvers<void>());
  }

  begin(hurry: Hurry): Promise<void> {
    const { show } = this;
    hurry.whenAsked(() => this.finish());
    if (!show) this.finish();
    else if (!this.isOver)
      everyFrame(this.tools, (passed) => {
        if (this.isOver) return false;
        this.seconds += passed;
        const isLast = !this.what.sheet.isConnected || show(passed);
        if (isLast) this.finish();
        return !isLast;
      });
    return this.isThere;
  }

  /** Lays bare parchment over what is to be drawn. */
  private hide(unfinished: Unfinished | null): void {
    if (this.isOver) return;
    const { picture, change: { from, to }, drawing, sheet, spread } = this.what;
    this.film = unfinished && drawing.film({ from, to, high: picture.high }, picture.colours);
    if (!unfinished || !this.film) return;
    this.film.element.classList.add("hell-map-film");
    spread.querySelector(".hell-map-picture")?.after(this.film.element);
    sheet.append(this.quill.element, this.brush.element);
    this.show = this.showing(unfinished, this.film);
    this.show(0);
  }

  /** Has all of it there. */
  private finish(): void {
    this.isOver = true;
    for (const each of [this.film, this.quill, this.brush]) each?.element.remove();
    for (const writing of this.writings) writing.finish();
    const { sheet, marks } = this.what;
    for (const mark of marks) mark.classList.remove("undrawn");
    sheet.classList.remove("being-drawn");
    this.tellThere();
  }

  /** The pen draws and writes, then the brush paints, and what is dry is marked. */
  private showing(unfinished: Unfinished, film: Film): (passed: number) => boolean {
    const { change: { from }, marks } = this.what;
    const [drawing, painting] = [lower(unfinished.pen, from), lower(unfinished.brush, from)];
    const penWork = oneAfterAnother([drawing, ...this.writings]);
    const pen = new ToolAtWork(this.quill, penWork, { every: HEARD_EVERY.pen, play: this.tools.sounds.pen });
    const brush = new ToolAtWork(this.brush, painting, { every: HEARD_EVERY.brush, play: this.tools.sounds.brush });
    const brushBegins = penWork.takes + PAUSES.brush;
    return (passed) => {
      const since = this.seconds - brushBegins;
      film.show(unfinished.at(this.seconds, since));
      pen.lead(this.seconds, passed);
      brush.lead(since, passed);
      for (const mark of marks) {
        const { x, y } = this.spotOf(mark);
        if (since < unfinished.dryAt({ x, y: y - from }) || !mark.classList.contains("undrawn")) continue;
        mark.classList.replace("undrawn", "drawn-now");
      }
      return since >= Math.max(unfinished.isDryAt, painting.takes + LEAVING);
    };
  }

  /** Where the middle of something on the sheet is, on the picture. */
  private spotOf(element: HTMLElement): Spot {
    const { left, top, width, height } = element.getBoundingClientRect();
    return this.onPicture({ x: left + width / 2, y: top + height / 2 });
  }

  private onPicture({ x, y }: Spot): Spot {
    const { left, top, width } = this.what.spread.getBoundingClientRect();
    const point = width / this.what.picture.wide || 1;
    return { x: (x - left) / point, y: (y - top) / point };
  }
}
