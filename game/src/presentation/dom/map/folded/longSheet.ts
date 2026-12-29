import type { Frames } from "../frames";
import { everyFrame } from "../frames";
import type { Hurry } from "../hurry";

/** A sheet as it lies open: its length, and how far down on it begins what the player is there for, in the page's pixels. */
export interface Lie {
  readonly foot: number;
  readonly begins: number;
}

/** What a sheet lies on, and what of the page hears the hand that moves it. */
export interface OnTable {
  /** As high as there is room for the sheet. */
  readonly table: HTMLElement;
  readonly sheet: HTMLElement;
  readonly hears: HTMLElement;
}

/** How much of the way to where it is moved it makes up in a second, as a power. */
const GLIDES = 14;
/** So many pixels a mouse that is held down may move and still click. */
const CLICKS = 6;
/** A wheel that turns by lines, and how many pixels one is. */
const LINE = 32;
/** So much of a spot's surroundings comes in sight with it, in pixels. */
const ROUND = 60;

/**
 * A sheet that may be longer than there is room for: it lies with its foot in sight, but never so far up that what is new on it is
 * out of sight, and the wheel or a drag moves it. Where the page itself scrolls, as on a phone, there is room for all of it and nothing to move.
 */
export class LongSheet {
  private readonly on: OnTable;
  private readonly frames: Frames;
  /** It lies on whole points of the look, so wide in pixels. */
  private readonly point: number;
  private lie: Lie = { foot: 0, begins: 0 };
  /** How far the player has moved it from where it comes to lie by itself, in pixels, and how far that is to be. */
  private away: number;
  private wanted: number;
  private isGliding = false;

  constructor(on: OnTable, point: number, frames: Frames, moved = 0) {
    [this.on, this.point, this.frames] = [on, point, frames];
    [this.away, this.wanted] = [moved, moved];
    on.hears.addEventListener("wheel", (event) => {
      if (this.beyond() > 0) event.preventDefault();
      this.moveBy(event.deltaY * (event.deltaMode === WheelEvent.DOM_DELTA_LINE ? LINE : 1));
    }, { passive: false });
    this.hearDrags(on.hears);
    on.sheet.addEventListener("focusin", ({ target }) => target instanceof HTMLElement && target.matches(":focus-visible") && this.show(target));
  }

  /** So far the player has it moved. */
  get moved(): number {
    return this.wanted;
  }

  /** Has it lie so, moved as far as the player had it. */
  lies(lie: Lie): void {
    this.lie = lie;
    this.lay();
  }

  /** Shows it so far on the way from lying like this to lying like that. */
  goesOver(from: Lie, to: Lie, share: number): void {
    const [begins, ends] = [from, to].map((lie) => this.rest(lie)) as [number, number];
    this.shift(begins + (ends - begins) * share);
  }

  /** Has it go back to where it comes to lie by itself; kept once it is there. */
  back(hurry: Hurry): Promise<void> {
    this.wanted = 0;
    if (this.away === 0) return Promise.resolve();
    return new Promise((resolve) => {
      const there = () => ((this.away = 0), this.lay(), resolve());
      hurry.whenAsked(there);
      this.glide(there);
    });
  }

  private moveBy(far: number): void {
    this.wanted = this.within(this.rest(this.lie) + this.wanted + far) - this.rest(this.lie);
    this.glide();
  }

  /** Brings something on it in sight. */
  private show(what: HTMLElement): void {
    const [spot, room] = [what, this.on.table].map((each) => each.getBoundingClientRect()) as [DOMRect, DOMRect];
    const [over, under] = [spot.top - ROUND - room.top, spot.bottom + ROUND - room.bottom];
    if (over < 0) this.moveBy(over);
    else if (under > 0) this.moveBy(under);
  }

  /** So much of it has no room. */
  private beyond({ foot } = this.lie): number {
    return foot - this.on.table.clientHeight;
  }

  /** How far up it lies by itself; less than none where it has more room than it needs, and lies in the middle of that. */
  private rest(lie: Lie): number {
    const beyond = this.beyond(lie);
    return beyond <= 0 ? beyond / 2 : Math.min(beyond, lie.begins);
  }

  private within(up: number): number {
    const beyond = this.beyond();
    return beyond <= 0 ? beyond / 2 : Math.min(beyond, Math.max(0, up));
  }

  private lay(): void {
    this.shift(this.within(this.rest(this.lie) + this.away));
  }

  private shift(up: number): void {
    this.on.sheet.style.translate = `0 ${-Math.round(up / this.point) * this.point}px`;
  }

  private glide(isThere: () => void = () => undefined): void {
    if (this.frames.isStill()) {
      this.away = this.wanted;
      this.lay();
      isThere();
      return;
    }
    if (this.isGliding && this.wanted !== 0) return;
    this.isGliding = true;
    everyFrame(this.frames, (passed) => {
      const left = (this.wanted - this.away) * Math.exp(-GLIDES * passed);
      this.isGliding = Math.abs(left) > 0.5 && this.on.sheet.isConnected;
      this.away = this.isGliding ? this.wanted - left : this.wanted;
      this.lay();
      if (!this.isGliding) isThere();
      return this.isGliding;
    });
  }

  private hearDrags(hears: HTMLElement): void {
    let from: number | null = null;
    let isDrag = false;
    hears.addEventListener("pointerdown", ({ clientY, button }) => ([from, isDrag] = [button === 0 ? clientY : null, false]));
    hears.addEventListener("pointermove", ({ clientY, buttons }) => {
      if (from === null || buttons === 0 || this.beyond() <= 0) return;
      if (!isDrag && Math.abs(clientY - from) < CLICKS) return;
      isDrag = true;
      this.moveBy(from - clientY);
      from = clientY;
    });
    // What a drag ends on wasn't clicked.
    hears.addEventListener("click", (event) => {
      if (isDrag) event.stopPropagation();
      isDrag = false;
    }, { capture: true });
    hears.addEventListener("pointerup", () => (from = null));
  }
}
