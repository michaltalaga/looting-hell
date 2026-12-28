import type { Film } from "../../board/sheetDrawing";
import type { Spot } from "../../../space/spot";
import type { NewOnMap } from "../mapHand";
import { Quill } from "./quill";
import type { HandTools } from "./quillHand";
import type { Unfinished } from "./unfinished";
import { Writing } from "./writing";

/** Seconds from the map's beginning to unroll until the pen is put to it, and how long the quill is on its way there. */
const BEGINS = { pen: 1.6, coming: 0.7 } as const;
/** Seconds the pen takes to get to a name, to write it, and to be gone. */
const NAME = { getting: 0.35, writing: 1.1 } as const;
const LEAVING = 0.6;
/** A strip of paper is laid on this many seconds after the colours have got there. */
const LAID = 0.35;
/** The quill comes from, and leaves for, this far off beside the spot it draws at, in the picture's points. */
const OFF: Spot = { x: 230, y: -330 };
/** Seconds between two scratches of the pen. */
const SCRATCH = 0.3;

/** One level being drawn on a map that lies on the screen. Until it is, none of it is to be seen. */
export class LevelDrawing {
  private readonly what: NewOnMap;
  private readonly tools: HandTools;
  private readonly quill: Quill;
  private readonly writings: readonly Writing[];
  private readonly skipping = new AbortController();
  private film: Film | null = null;
  private seconds = -BEGINS.pen;
  private scratchedAt = Number.NEGATIVE_INFINITY;
  private isOver = false;

  constructor(what: NewOnMap, tools: HandTools) {
    this.what = what;
    this.tools = tools;
    this.quill = new Quill(what.drawing);
    this.writings = what.names.map((name) => new Writing(name));
    // It unrolls only once nothing on it gives away what is to be drawn.
    what.sheet.classList.add("being-drawn", "waits");
    for (const each of [...what.names, ...what.strips]) each.classList.add("undrawn");
    for (const type of ["click", "keydown"]) what.screen.addEventListener(type, (event) => this.skip(event), { capture: true, signal: this.skipping.signal });
  }

  /** Draws it from the beginning; `unfinished`: null where that can't be shown, so that it is simply there. */
  begin(unfinished: Unfinished | null): void {
    if (this.isOver) return;
    const { picture, change: { from, to }, drawing, sheet, spread } = this.what;
    this.film = unfinished && drawing.film({ from, to, high: picture.high }, picture.colours);
    if (!unfinished || !this.film) {
      this.finish();
      return;
    }
    this.film.element.classList.add("hell-map-film");
    spread.querySelector(".hell-map-picture")?.after(this.film.element);
    sheet.append(this.quill.element);
    this.show(unfinished, 0);
    sheet.classList.remove("waits");
    let last: number | null = null;
    const goOn = (now: number) => {
      if (this.isOver) return;
      const apart = last === null ? 0 : (now - last) / 1000;
      last = now;
      const passed = this.tools.pace(apart).reduce((sum, step) => sum + step, 0);
      this.seconds += passed;
      if (!sheet.isConnected || this.show(unfinished, passed)) this.finish();
      else this.tools.nextFrame(goOn);
    };
    this.tools.nextFrame(goOn);
  }

  /** Has all of it there. */
  finish(): void {
    this.isOver = true;
    this.skipping.abort();
    this.film?.element.remove();
    this.quill.element.remove();
    for (const writing of this.writings) writing.at(1);
    const { sheet, names, strips } = this.what;
    for (const each of [...names, ...strips]) each.classList.remove("undrawn");
    sheet.classList.remove("being-drawn", "waits");
  }

  /** A click or a key that hurries the quill does nothing besides, unless it is one on a button: so nobody who is in a hurry is out of the map at once. */
  private skip(event: Event): void {
    if (event instanceof KeyboardEvent && event.repeat) return;
    if (!(event.target instanceof Element && event.target.closest("button"))) event.stopPropagation();
    this.finish();
  }

  /** Shows it as it is now, so many seconds after it was shown last; whether that was the last of it. */
  private show(unfinished: Unfinished, passed: number): boolean {
    const { seconds, what: { picture, change: { from }, strips } } = this;
    this.film?.show(unfinished.at(seconds));
    for (const strip of strips) {
      const { x, y } = this.spotOf(strip);
      const isThere = seconds >= Math.min(unfinished.takes, unfinished.washedAt({ x, y: y - from }) + LAID);
      if (isThere) strip.classList.remove("undrawn");
    }
    const penIsDone = unfinished.penTakes;
    const pen = unfinished.penAt(Math.max(0, seconds));
    if (pen && seconds < penIsDone) {
      const coming = Math.min(1, Math.max(0, 1 + seconds / BEGINS.coming));
      this.goTo({ x: pen.x + OFF.x * (1 - coming), y: pen.y + from + OFF.y * (1 - coming), lifted: pen.lifted || coming < 1 }, passed, coming);
      return false;
    }
    return this.write(seconds - penIsDone, passed, picture.wide) && seconds >= unfinished.takes;
  }

  /** Writes the names one after another and then leaves; whether the quill is gone. */
  private write(since: number, passed: number, wide: number): boolean {
    const each = NAME.getting + NAME.writing;
    const which = Math.min(this.writings.length - 1, Math.floor(since / each));
    for (const [index, writing] of this.writings.entries()) {
      const own = since - index * each - NAME.getting;
      if (index > which) continue;
      this.what.names[index]?.classList.remove("undrawn");
      const spot = writing.at(Math.max(0, own / NAME.writing));
      if (index === which && spot) this.goTo({ ...this.onPicture(spot, wide), lifted: own < 0 }, passed, 1);
    }
    const leaving = (since - this.writings.length * each) / LEAVING;
    if (leaving >= 0 && this.lastAt) this.quill.follow({ x: this.lastAt.x + OFF.x * leaving, y: this.lastAt.y + OFF.y * leaving, lifted: true }, passed, Math.max(0, 1 - leaving));
    return leaving >= 1;
  }

  private lastAt: Spot | null = null;

  private goTo(spot: Spot & { readonly lifted: boolean }, passed: number, there: number): void {
    this.lastAt = spot;
    this.quill.follow(spot, passed, there);
    if (spot.lifted || this.seconds - this.scratchedAt < SCRATCH) return;
    this.scratchedAt = this.seconds;
    this.tools.scratches();
  }

  /** Where the middle of something on the sheet is, on the picture. */
  private spotOf(element: HTMLElement): Spot {
    const { left, top, width, height } = element.getBoundingClientRect();
    return this.onPicture({ x: left + width / 2, y: top + height / 2 }, this.what.picture.wide);
  }

  private onPicture({ x, y }: Spot, wide: number): Spot {
    const { left, top, width } = this.what.spread.getBoundingClientRect();
    const point = width / wide || 1;
    return { x: (x - left) / point, y: (y - top) / point };
  }
}
