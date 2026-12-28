import { tipOf, tippedAt } from "./tip";
import type { Spot } from "./tipPlace";
import { besideWhat, isLarge, tipPlace } from "./tipPlace";
import "./tooltip.css";

/** What a page's tooltips look like. */
export interface TipSheets {
  /** A new sheet with these words on it. */
  sheet(words: string): HTMLElement;
  /** Which part of the page the sheet for an element is laid in, so that it wears what is worn there. */
  layIn(told: Element): Element;
}

/** How long the mouse rests on something before it is told of. */
const REST_MS = 350;
/** Whoever goes on to the next thing this soon, as along a row of signs, reads of it at once. */
const READING_ON_MS = 300;

/** What is told of now. */
interface Told {
  readonly of: Element;
  readonly words: string;
  readonly sheet: HTMLElement;
  /** Where the mouse was as it was shown; null for whoever came by the keyboard. */
  readonly mouse: Spot | null;
}

/**
 * Shows what elements say of themselves (`setTip`) on one sheet over the page, for as long as the mouse is on them or the keyboard
 * has come to them. A page makes one. Whoever presses something has read enough of it: it stays silent until they come back to it.
 */
export class Tooltip {
  private readonly page: Document;
  private readonly sheets: TipSheets;
  private told: Told | null = null;
  /** Whether the player goes from one element to the next by Tab. */
  private tabbing = false;
  /** What isn't told of until the mouse has left it. */
  private silent: Element | null = null;
  private waiting: ReturnType<typeof setTimeout> | undefined;
  private lastTold = -Infinity;
  private nextLook = 0;

  constructor(page: Document, sheets: TipSheets) {
    this.page = page;
    this.sheets = sheets;
    // Heard before anything on the page, which may keep the mouse or a key to itself.
    const early = { capture: true, passive: true };
    page.addEventListener("pointermove", (event) => this.follow(event), early);
    page.addEventListener("pointerdown", ({ target }) => this.press(target), early);
    page.addEventListener("wheel", () => this.silence(this.told?.of ?? null), early);
    page.documentElement.addEventListener("pointerleave", () => this.hide());
    page.addEventListener("focusin", ({ target }) => this.comeTo(target));
    page.addEventListener("focusout", () => this.hide());
    page.addEventListener("keydown", ({ key }) => this.hearKey(key), early);
  }

  private follow({ target, clientX: x, clientY: y, pointerType, buttons }: PointerEvent): void {
    if (pointerType === "touch") return;
    const over = tippedAt(target);
    if (over !== this.silent) this.silent = null;
    if (this.told && this.told.of === over) {
      // On something large it lies in the way of whoever goes on looking.
      if (isLarge(over.getBoundingClientRect())) this.silence(over);
      return;
    }
    this.hide();
    if (over && over !== this.silent && buttons === 0) this.awaitRest(over, { x, y });
  }

  private press(target: EventTarget | null): void {
    this.tabbing = false;
    this.silence(tippedAt(target));
  }

  private hearKey(key: string): void {
    this.tabbing = key === "Tab";
    if (key === "Escape") this.silence(this.told?.of ?? null);
  }

  /** Only where Tab led: what closes, as the options do at Escape, hands the keyboard back to the button that opened it, of which nobody asked. */
  private comeTo(target: EventTarget | null): void {
    const to = tippedAt(target);
    if (this.tabbing && to?.matches(":focus-visible")) this.awaitRest(to, null);
  }

  private awaitRest(of: Element, mouse: Spot | null): void {
    clearTimeout(this.waiting);
    this.waiting = setTimeout(() => this.show(of, mouse), performance.now() - this.lastTold < READING_ON_MS ? 0 : REST_MS);
  }

  private silence(element: Element | null): void {
    this.silent = element;
    this.hide();
  }

  private show(of: Element, mouse: Spot | null): void {
    const words = tipOf(of);
    if (words === null || !of.isConnected) return;
    const sheet = this.sheets.sheet(words);
    sheet.classList.add("tooltip");
    // It is read out with the element itself (`setTip`).
    for (const [name, value] of [["aria-hidden", "true"], ["popover", "manual"]] as const) sheet.setAttribute(name, value);
    this.sheets.layIn(of).append(sheet);
    // Over whatever else lies over the page, a dialog too.
    sheet.showPopover();
    this.told = { of, words, sheet, mouse };
    this.look();
  }

  /** Keeps the sheet beside what it tells of, frame by frame: that may move, say something else or be gone, with nobody telling of it. */
  private look(): void {
    if (!this.told) return;
    const { of, words, sheet, mouse } = this.told;
    const { width, height, left, top } = of.getBoundingClientRect();
    if (!of.isConnected || width === 0) return this.hide();
    if (tipOf(of) !== words) {
      this.hide();
      return this.show(of, mouse);
    }
    const { clientWidth, clientHeight } = this.page.documentElement;
    const { x, y } = tipPlace(besideWhat({ width, height, left, top }, mouse), { width: sheet.offsetWidth, height: sheet.offsetHeight }, { width: clientWidth, height: clientHeight });
    sheet.style.translate = `${x}px ${y}px`;
    this.nextLook = requestAnimationFrame(() => this.look());
  }

  private hide(): void {
    clearTimeout(this.waiting);
    if (!this.told) return;
    cancelAnimationFrame(this.nextLook);
    this.told.sheet.remove();
    this.told = null;
    this.lastTold = performance.now();
  }
}
